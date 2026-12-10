import { callGeminiJSON } from '../services/integrations.js';

const FLOOD_RISK_SCORE = {
  Low: 1,
  Moderate: 2,
  High: 3,
  Severe: 4,
};

const DELIVERY_RISK_SCORE = {
  Low: 1,
  Moderate: 2,
  High: 3,
  Critical: 4,
};

/**
 * Pure deterministic weather & flood risk evaluation (used by both Weather Agent and read-only endpoints).
 */
export function evaluateWeatherTelemetry({ weather = [], disasters = [] } = {}) {
  const affectedLocations = new Set(disasters.map((d) => d.affectedArea));

  const locationReports = weather.map((w) => {
    const floodScore = FLOOD_RISK_SCORE[w.floodRisk] || 1;
    const deliveryScore = DELIVERY_RISK_SCORE[w.deliveryRisk] || 1;
    const compositeRiskScore = Math.max(
      floodScore,
      deliveryScore,
      w.rainfallMmHr >= 100 ? 4 : w.rainfallMmHr >= 60 ? 3 : w.rainfallMmHr >= 30 ? 2 : 1,
      w.windSpeedKmHr >= 65 ? 3 : 1
    );

    const speedFactor =
      compositeRiskScore >= 4 ? 1.55 : compositeRiskScore === 3 ? 1.3 : compositeRiskScore === 2 ? 1.15 : 1.0;

    const isCorridorBlocked = w.floodRisk === 'Severe' && w.deliveryRisk === 'Critical';

    return {
      location: w.location,
      isAffectedZone: affectedLocations.has(w.location),
      rainfallMmHr: w.rainfallMmHr,
      windSpeedKmHr: w.windSpeedKmHr,
      windDirection: w.windDirection || 'N/A',
      floodRisk: w.floodRisk,
      deliveryRisk: w.deliveryRisk,
      alert: w.alert,
      compositeRiskScore,
      travelTimeMultiplier: speedFactor,
      corridorBlocked: isCorridorBlocked,
      source: w.source || 'SIMULATED',
    };
  });

  const severeAlerts = locationReports
    .filter((r) => r.floodRisk === 'Severe' || r.deliveryRisk === 'Critical' || r.floodRisk === 'High')
    .map((r) => ({
      location: r.location,
      floodRisk: r.floodRisk,
      deliveryRisk: r.deliveryRisk,
      alert: r.alert,
      rainfallMmHr: r.rainfallMmHr,
      windSpeedKmHr: r.windSpeedKmHr,
    }));

  const blockedCorridors = locationReports.filter((r) => r.corridorBlocked).map((r) => r.location);

  const maxScore = locationReports.reduce((max, r) => Math.max(max, r.compositeRiskScore), 1);
  const overallWeatherRisk =
    maxScore >= 4 ? 'Critical' : maxScore === 3 ? 'High' : maxScore === 2 ? 'Moderate' : 'Low';

  const warnings = [];
  if (blockedCorridors.length > 0) {
    warnings.push(
      `Severe flood alert at ${blockedCorridors.join(', ')}: road corridor unsafe for standard transit.`
    );
  }
  const highWindZones = locationReports.filter((r) => r.windSpeedKmHr >= 60).map((r) => r.location);
  if (highWindZones.length > 0) {
    warnings.push(`High wind speeds (>=60 km/h) in ${highWindZones.join(', ')} increase transit time.`);
  }

  const advisorySummary = `Weather risk is ${overallWeatherRisk}. ${severeAlerts.length} zone(s) have elevated flood or transit advisories.${
    blockedCorridors.length ? ` Avoid ${blockedCorridors.join(', ')}.` : ''
  }`;

  return {
    overallWeatherRisk,
    severeAlerts,
    blockedCorridors,
    locationReports,
    warnings,
    advisorySummary,
  };
}

/**
 * AGENT 2: WEATHER INTELLIGENCE AGENT
 * Monitors rainfall, wind, flood risk, and severe weather alerts.
 * Feeds weather risk intelligence to Disaster Intelligence and Route Optimization agents.
 */
export async function runWeatherAgent({ weather = [], disasters = [] } = {}) {
  const startedAt = new Date().toISOString();
  const telemetry = evaluateWeatherTelemetry({ weather, disasters });

  let aiEngine = 'Rule-Based Telemetry Engine';
  let advisorySummary = telemetry.advisorySummary;

  const geminiResult = await callGeminiJSON({
    systemInstruction:
      'You are the Weather Intelligence Agent for RescueNet AI. Summarize weather operational impact concisely in JSON with a single field "advisorySummary" (max 2 sentences).',
    userPrompt: JSON.stringify({
      overallWeatherRisk: telemetry.overallWeatherRisk,
      severeAlerts: telemetry.severeAlerts,
      blockedCorridors: telemetry.blockedCorridors,
    }),
  });

  if (geminiResult?.advisorySummary) {
    aiEngine = 'Google Gemini API';
    advisorySummary = geminiResult.advisorySummary;
  }

  return {
    agentId: 'weather',
    agentName: 'Weather Intelligence Agent',
    status: 'Completed',
    executedAt: startedAt,
    aiEngine,
    dataSource: 'SIMULATED',
    isSimulated: true,
    overallWeatherRisk: telemetry.overallWeatherRisk,
    severeAlertsCount: telemetry.severeAlerts.length,
    blockedCorridors: telemetry.blockedCorridors,
    severeAlerts: telemetry.severeAlerts,
    locationReports: telemetry.locationReports,
    advisorySummary,
    warnings: telemetry.warnings,
  };
}
