import { callGeminiJSON } from '../services/integrations.js';

const SEVERITY_RANK = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

function computeSupplyRequirements(disaster) {
  const pop = Math.max(100, Number(disaster.estimatedAffectedPopulation || 1000));
  const sevMultiplier =
    disaster.severity === 'Critical' ? 1.3 : disaster.severity === 'High' ? 1.0 : disaster.severity === 'Medium' ? 0.7 : 0.45;
  const scale = (pop / 1000) * sevMultiplier;

  const isFlood = disaster.disasterType === 'Flood';
  const isLandslide = disaster.disasterType === 'Landslide';

  return {
    'INV-WATER': Math.max(20, Math.round(scale * (isFlood ? 16 : 12))),
    'INV-FOOD': Math.max(25, Math.round(scale * 20)),
    'INV-MEDKIT': Math.max(8, Math.round(scale * (isLandslide ? 6 : 4))),
    'INV-MEDS': Math.max(10, Math.round(scale * (isFlood ? 5 : 4))),
    'INV-BLANKET': Math.max(15, Math.round(scale * 11)),
    'INV-EQUIP': Math.max(3, Math.round(scale * (isFlood || isLandslide ? 1.2 : 0.8))),
  };
}

function determinePotentialRisks(disaster, weatherReport) {
  const risks = [];
  if (disaster.disasterType === 'Flood') {
    risks.push('Waterborne contamination', 'Submerged access roads', 'Power outage');
  } else if (disaster.disasterType === 'Landslide') {
    risks.push('Secondary slope collapse', 'Road blockage', 'Isolated medical clinics');
  } else if (disaster.disasterType === 'Cyclone' || disaster.disasterType === 'Storm') {
    risks.push('Debris-blocked corridors', 'High-wind transit hazards', 'Roof damage');
  } else {
    risks.push('Infrastructure disruption', 'Supply chain bottleneck');
  }

  if (weatherReport?.floodRisk === 'Severe') {
    risks.push(`Compounding severe weather: ${weatherReport.alert}`);
  }
  return risks;
}

/**
 * AGENT 1: DISASTER INTELLIGENCE AGENT
 * Analyses disaster reports, evaluates severity & urgency using weather context,
 * and outputs structured assessments and supply demand estimates.
 */
export async function runDisasterAgent({ disasters = [], weatherOutput = null } = {}) {
  const startedAt = new Date().toISOString();
  const activeDisasters = disasters.filter((d) => d.status !== 'Resolved');
  const weatherByLoc = new Map(
    (weatherOutput?.locationReports || []).map((r) => [r.location, r])
  );

  const warnings = [];
  const assessments = activeDisasters.map((disaster) => {
    const weatherReport = weatherByLoc.get(disaster.affectedArea);
    let effectiveSeverity = disaster.severity;
    let weatherEscalated = false;

    // Weather Intelligence directly influences disaster severity assessment
    if (
      weatherReport &&
      (weatherReport.floodRisk === 'Severe' || weatherReport.deliveryRisk === 'Critical') &&
      SEVERITY_RANK[disaster.severity] < SEVERITY_RANK.Critical
    ) {
      effectiveSeverity = disaster.severity === 'Medium' ? 'High' : 'Critical';
      weatherEscalated = true;
      warnings.push(
        `${disaster.title} (${disaster.affectedArea}) escalated from ${disaster.severity} to ${effectiveSeverity} due to ${weatherReport.floodRisk} flood weather conditions.`
      );
    }

    const urgency =
      effectiveSeverity === 'Critical'
        ? 'Immediate'
        : effectiveSeverity === 'High'
        ? 'Urgent'
        : effectiveSeverity === 'Medium'
        ? 'Elevated'
        : 'Standard';

    const recommendedAction =
      urgency === 'Immediate'
        ? 'Immediate emergency relief distribution & high-clearance dispatch'
        : urgency === 'Urgent'
        ? 'Priority relief convoy dispatch & shelter resupply'
        : 'Scheduled relief stabilization & monitoring';

    const supplyRequirements = computeSupplyRequirements({
      ...disaster,
      severity: effectiveSeverity,
    });

    return {
      disasterId: disaster.id,
      title: disaster.title,
      disasterType: disaster.disasterType,
      reportedSeverity: disaster.severity,
      severity: effectiveSeverity,
      weatherEscalated,
      affectedArea: disaster.affectedArea,
      estimatedAffectedPopulation: disaster.estimatedAffectedPopulation,
      urgency,
      recommendedAction,
      potentialRisks: determinePotentialRisks(disaster, weatherReport),
      weatherContext: weatherReport
        ? {
            floodRisk: weatherReport.floodRisk,
            rainfallMmHr: weatherReport.rainfallMmHr,
            deliveryRisk: weatherReport.deliveryRisk,
            source: weatherReport.source,
          }
        : null,
      supplyRequirements,
    };
  });

  assessments.sort((a, b) => (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0));

  let aiEngine = 'Deterministic Rule Engine';
  let intelligenceBrief = assessments.length
    ? `Analysed ${assessments.length} active incident(s). Top priority: ${assessments[0].title} (${assessments[0].severity} / ${assessments[0].urgency}).`
    : 'No active disasters require assessment.';

  if (assessments.length > 0) {
    const geminiResult = await callGeminiJSON({
      systemInstruction:
        'You are the Disaster Intelligence Agent for RescueNet AI. Return JSON with field "intelligenceBrief" (concise 1-2 sentence operational summary).',
      userPrompt: JSON.stringify(
        assessments.map((a) => ({
          title: a.title,
          type: a.disasterType,
          severity: a.severity,
          area: a.affectedArea,
          population: a.estimatedAffectedPopulation,
          urgency: a.urgency,
        }))
      ),
    });
    if (geminiResult?.intelligenceBrief) {
      aiEngine = 'Google Gemini API';
      intelligenceBrief = geminiResult.intelligenceBrief;
    }
  }

  const primary = assessments[0] || null;

  return {
    agentId: 'disaster',
    agentName: 'Disaster Intelligence Agent',
    status: 'Completed',
    executedAt: startedAt,
    aiEngine,
    activeIncidentsCount: assessments.length,
    criticalCount: assessments.filter((a) => a.severity === 'Critical').length,
    primaryIncident: primary
      ? {
          disasterType: primary.disasterType,
          severity: primary.severity,
          affectedArea: primary.affectedArea,
          urgency: primary.urgency,
          recommendedAction: primary.recommendedAction,
        }
      : null,
    assessments,
    intelligenceBrief,
    warnings,
  };
}
