import dataStore from '../services/dataStore.js';
import { runWeatherAgent } from '../agents/weatherAgent.js';

export async function listWeather(_req, res) {
  const analysis = await runWeatherAgent({
    weather: dataStore.state.weather,
    disasters: dataStore.state.disasters,
  });

  res.json({
    success: true,
    source: 'SIMULATED',
    isSimulated: true,
    overallWeatherRisk: analysis.overallWeatherRisk,
    blockedCorridors: analysis.blockedCorridors,
    severeAlerts: analysis.severeAlerts,
    advisorySummary: analysis.advisorySummary,
    data: dataStore.state.weather,
  });
}

export function getWeatherByLocation(req, res) {
  const target = decodeURIComponent(req.params.location || '').toLowerCase();
  const match = dataStore.state.weather.find(
    (w) => w.location.toLowerCase() === target
  );

  if (!match) {
    return res.status(404).json({
      success: false,
      error: `No weather telemetry found for location: ${req.params.location}`,
    });
  }

  return res.json({
    success: true,
    source: match.source || 'SIMULATED',
    isSimulated: (match.source || 'SIMULATED') === 'SIMULATED',
    data: match,
  });
}
