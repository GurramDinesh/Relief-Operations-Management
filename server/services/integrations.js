/**
 * External Google Services & Integration Status Manager
 * Honestly reports active vs fallback modes without exposing any secrets.
 */

export function getIntegrationStatus() {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
  const firestoreConfigured = Boolean(
    (process.env.FIRESTORE_PROJECT_ID && process.env.FIRESTORE_PROJECT_ID.trim()) ||
      (process.env.GOOGLE_APPLICATION_CREDENTIALS && process.env.GOOGLE_APPLICATION_CREDENTIALS.trim())
  );
  const mapsConfigured = Boolean(
    process.env.GOOGLE_MAPS_API_KEY && process.env.GOOGLE_MAPS_API_KEY.trim().length > 10
  );
  const cloudRunActive = Boolean(process.env.K_SERVICE);

  return {
    gemini: {
      name: 'Google Gemini API',
      configured: geminiConfigured,
      mode: geminiConfigured ? 'LIVE' : 'SIMULATED',
      model: geminiConfigured ? process.env.GEMINI_MODEL || 'gemini-2.5-flash' : 'Deterministic Rule Engine',
      description: geminiConfigured
        ? 'Connected to Gemini API for structured agent reasoning.'
        : 'GEMINI_API_KEY not set. Using deterministic rule-based multi-agent logic.',
    },
    firestore: {
      name: 'Google Cloud Firestore',
      configured: firestoreConfigured,
      mode: firestoreConfigured ? 'LIVE' : 'LOCAL_DEMO',
      description: firestoreConfigured
        ? 'Firestore persistence enabled via service credentials.'
        : 'Using ephemeral in-memory LOCAL_DEMO store (temporary; resets on restart or serverless cold start).',
    },
    maps: {
      name: 'Google Maps Platform',
      configured: mapsConfigured,
      mode: mapsConfigured ? 'LIVE' : 'SIMULATED',
      description: mapsConfigured
        ? 'Live routing via Google Maps Directions API.'
        : 'GOOGLE_MAPS_API_KEY not set. Using simulated Riverdale road hazard graph.',
    },
    weather: {
      name: 'Weather Telemetry Feed',
      configured: false,
      mode: 'SIMULATED',
      description: 'Using realistic Riverdale emergency telemetry simulation.',
    },
    cloudRun: {
      name: 'Google Cloud Run',
      configured: true,
      mode: cloudRunActive ? 'DEPLOYED' : 'READY',
      description: cloudRunActive
        ? `Running on Cloud Run service (${process.env.K_SERVICE}).`
        : 'Configured with Dockerfile and process.env.PORT for Cloud Run deployment.',
    },
  };
}

/**
 * Optionally enhances reasoning using Google Gemini REST API when GEMINI_API_KEY is configured.
 * Returns parsed JSON or null if unavailable/failed so caller can cleanly use deterministic logic.
 */
export async function callGeminiJSON({ systemInstruction, userPrompt }) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    clearTimeout(timer);
    if (!response.ok) return null;

    const payload = await response.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    return JSON.parse(rawText);
  } catch {
    return null;
  }
}

/**
 * Optionally queries Google Maps Directions API when GOOGLE_MAPS_API_KEY is set.
 * Returns null if unconfigured or unreachable so simulated route engine runs.
 */
export async function callGoogleMapsDirections(origin, destination) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!apiKey) return null;

  const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&alternatives=true&key=${encodeURIComponent(apiKey)}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!response.ok) return null;

    const data = await response.json();
    if (data.status !== 'OK' || !Array.isArray(data.routes) || data.routes.length === 0) {
      return null;
    }

    return data.routes;
  } catch {
    return null;
  }
}
