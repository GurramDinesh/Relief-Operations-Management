import { createRiverdaleScenario } from '../data/demoScenario.js';

let firestoreDb = null;
let firestoreReady = false;

async function tryInitFirestore() {
  const hasConfig = Boolean(
    process.env.FIRESTORE_PROJECT_ID?.trim() || process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()
  );
  if (!hasConfig) return false;

  try {
    const { Firestore } = await import('@google-cloud/firestore');
    const options = {};
    if (process.env.FIRESTORE_PROJECT_ID?.trim()) {
      options.projectId = process.env.FIRESTORE_PROJECT_ID.trim();
    }
    firestoreDb = new Firestore(options);
    // Quick connectivity check
    await firestoreDb.collection('rescuenet_meta').doc('health').set(
      { lastChecked: new Date().toISOString() },
      { merge: true }
    );
    firestoreReady = true;
    return true;
  } catch (err) {
    console.warn('[DataStore] Firestore unavailable, falling back to local demo store:', err.message);
    firestoreDb = null;
    firestoreReady = false;
    return false;
  }
}

function validateStateInvariants(state) {
  for (const item of state.inventory || []) {
    if (
      !Number.isFinite(item.totalStock) ||
      !Number.isFinite(item.reservedStock) ||
      !Number.isFinite(item.distributedStock)
    ) {
      throw new Error(`Invalid numeric stock values for inventory item ${item.id}.`);
    }
    if (item.totalStock < 0 || item.reservedStock < 0 || item.distributedStock < 0) {
      throw new Error(`Negative stock invariant violated for ${item.name} (${item.id}).`);
    }
    if (item.reservedStock > item.totalStock) {
      throw new Error(
        `Reserved stock (${item.reservedStock}) exceeds total stock (${item.totalStock}) for ${item.name}.`
      );
    }
  }

  const activeVehicleAssignments = new Map();
  for (const order of state.reliefOrders || []) {
    if (['Approved', 'Assigned', 'In Transit'].includes(order.status) && order.vehicleId) {
      if (activeVehicleAssignments.has(order.vehicleId)) {
        throw new Error(
          `Vehicle ${order.vehicleId} cannot be assigned to multiple active orders (${activeVehicleAssignments.get(
            order.vehicleId
          )} and ${order.id}).`
        );
      }
      activeVehicleAssignments.set(order.vehicleId, order.id);
    }
  }

  for (const v of state.vehicles || []) {
    if (v.status === 'Available' && v.assignedOrderId) {
      throw new Error(`Vehicle ${v.id} is Available but still references order ${v.assignedOrderId}.`);
    }
    if ((v.status === 'Assigned' || v.status === 'In Transit') && !v.assignedOrderId) {
      throw new Error(`Vehicle ${v.id} is ${v.status} without an assignedOrderId.`);
    }
  }
}

class DataStore {
  constructor() {
    this.state = createRiverdaleScenario();
    this.firestoreEnabled = false;
    this._persistenceHook = null;
    this._txQueue = Promise.resolve();
    this._initPromise = null;
  }

  async init() {
    this.firestoreEnabled = await tryInitFirestore();
    if (this.firestoreEnabled) {
      await this.hydrateFromFirestore();
    }
  }

  /**
   * Idempotent cold-start initializer safe for concurrent serverless requests.
   */
  ensureInitialized() {
    if (!this._initPromise) {
      this._initPromise = this.init().catch((err) => {
        this._initPromise = null;
        throw err;
      });
    }
    return this._initPromise;
  }

  /**
   * Optional hook used in tests to simulate persistence failures and verify rollback.
   */
  setPersistenceHook(hook) {
    this._persistenceHook = typeof hook === 'function' ? hook : null;
  }

  async hydrateFromFirestore() {
    if (!firestoreReady || !firestoreDb) return;
    try {
      const collections = [
        ['rescuenet_disasters', 'disasters'],
        ['rescuenet_weather', 'weather'],
        ['rescuenet_inventory', 'inventory'],
        ['rescuenet_vehicles', 'vehicles'],
        ['rescuenet_relief_orders', 'reliefOrders'],
        ['rescuenet_relief_plans', 'reliefPlans'],
      ];
      for (const [colName, key] of collections) {
        const snap = await firestoreDb.collection(colName).get();
        if (!snap.empty) {
          this.state[key] = snap.docs.map((doc) => doc.data());
        }
      }
    } catch (err) {
      console.warn('[DataStore] Firestore hydration skipped:', err.message);
    }
  }

  async persistCollection(colName, items, idField = 'id') {
    if (!firestoreReady || !firestoreDb) return;
    const batch = firestoreDb.batch();
    const colRef = firestoreDb.collection(colName);
    for (const item of items) {
      const docId = String(item[idField]);
      batch.set(colRef.doc(docId), item);
    }
    await batch.commit();
  }

  async persistDoc(colName, docId, data) {
    if (!firestoreReady || !firestoreDb) return;
    try {
      await firestoreDb.collection(colName).doc(String(docId)).set(data);
    } catch (err) {
      console.warn(`[DataStore] Failed persisting ${colName}/${docId}:`, err.message);
    }
  }

  async deleteDoc(colName, docId) {
    if (!firestoreReady || !firestoreDb) return;
    try {
      await firestoreDb.collection(colName).doc(String(docId)).delete();
    } catch (err) {
      console.warn(`[DataStore] Failed deleting ${colName}/${docId}:`, err.message);
    }
  }

  getStorageMode() {
    return this.firestoreEnabled ? 'FIRESTORE_LIVE' : 'LOCAL_DEMO';
  }

  loadDemoScenario() {
    this.state = createRiverdaleScenario();
    this.persistAll().catch((err) => {
      console.warn('[DataStore] Demo scenario persist failed:', err.message);
    });
    return this.state;
  }

  resetState(newState = createRiverdaleScenario()) {
    this.state = newState;
    return this.state;
  }

  async persistAll() {
    if (this._persistenceHook) {
      await this._persistenceHook(this.state);
    }
    if (!firestoreReady || !firestoreDb) return;
    await Promise.all([
      this.persistCollection('rescuenet_disasters', this.state.disasters),
      this.persistCollection('rescuenet_weather', this.state.weather, 'location'),
      this.persistCollection('rescuenet_inventory', this.state.inventory),
      this.persistCollection('rescuenet_vehicles', this.state.vehicles),
      this.persistCollection('rescuenet_relief_orders', this.state.reliefOrders),
      this.persistCollection('rescuenet_relief_plans', this.state.reliefPlans),
    ]);
  }

  /**
   * Executes a state mutation atomically and serially with full snapshot rollback
   * on any validation or persistence error so partial reservations can never occur.
   */
  runTransaction(mutator) {
    const run = async () => {
      const snapshot = structuredClone(this.state);
      const working = structuredClone(this.state);

      try {
        const result = await mutator(working);
        validateStateInvariants(working);
        this.state = working;
        await this.persistAll();
        return result;
      } catch (err) {
        this.state = snapshot;
        throw err;
      }
    };

    const nextTx = this._txQueue.then(run, run);
    // Keep queue chain alive even if an individual transaction rejects
    this._txQueue = nextTx.catch(() => {});
    return nextTx;
  }

  addLog({ category = 'SYSTEM', actor = 'System', message, severity = 'info' }) {
    const entry = {
      id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      timestamp: new Date().toISOString(),
      category,
      actor,
      message,
      severity,
    };
    this.state.activityLogs.unshift(entry);
    if (this.state.activityLogs.length > 200) {
      this.state.activityLogs = this.state.activityLogs.slice(0, 200);
    }
    return entry;
  }

  getAvailableStock(item) {
    return Math.max(0, Number(item.totalStock || 0) - Number(item.reservedStock || 0));
  }
}

export const dataStore = new DataStore();
export default dataStore;
