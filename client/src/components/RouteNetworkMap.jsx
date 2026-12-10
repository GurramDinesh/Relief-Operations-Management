import React from 'react';

export function RouteNetworkMap({
  nodes = [],
  edges = [],
  recommendedPath = [],
  blockedPath = [],
  weather = [],
}) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const weatherMap = new Map(weather.map((w) => [w.location, w]));

  const isEdgeInPath = (edge, path) => {
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      if ((edge.from === a && edge.to === b) || (edge.from === b && edge.to === a)) {
        return true;
      }
    }
    return false;
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950 p-3 dark:border-slate-800">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-300">
        <span className="font-semibold uppercase tracking-wider text-cyan-400">
          Riverdale Tactical Corridor Graph (Simulated Topology)
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded bg-cyan-400" /> Recommended Safe Route
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-red-500" /> Flood Hazard / Avoided
          </span>
        </div>
      </div>

      <svg
        viewBox="0 0 650 385"
        className="h-auto w-full rounded-lg bg-navy-950"
        role="img"
        aria-labelledby="route-map-title route-map-desc"
      >
        <title id="route-map-title">Riverdale Emergency Delivery Corridor Graph</title>
        <desc id="route-map-desc">
          Simulated tactical road map connecting staging depots and disaster zones.
          {recommendedPath.length > 0
            ? ` Recommended safe route: ${recommendedPath.join(' to ')}.`
            : ''}
          {blockedPath.length > 0
            ? ` Avoided flooded corridor: ${blockedPath.join(' to ')}.`
            : ''}
        </desc>
        {/* Subtle tactical grid */}
        <defs>
          <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke="rgba(51,65,85,0.28)"
              strokeWidth="0.7"
            />
          </pattern>
        </defs>
        <rect width="650" height="385" fill="url(#grid)" />

        {/* Edges */}
        {edges.map((edge) => {
          const from = nodeMap.get(edge.from);
          const to = nodeMap.get(edge.to);
          if (!from || !to) return null;

          const activeSafe = isEdgeInPath(edge, recommendedPath);
          const activeBlocked = isEdgeInPath(edge, blockedPath);
          const zoneW = edge.floodZone ? weatherMap.get(edge.floodZone) : null;
          const isFloodBlocked =
            zoneW?.floodRisk === 'Severe' && zoneW?.deliveryRisk === 'Critical';

          let stroke = '#334155';
          let strokeWidth = 2.5;
          let dash = undefined;

          if (activeSafe) {
            stroke = '#22d3ee';
            strokeWidth = 5;
          } else if (activeBlocked || isFloodBlocked) {
            stroke = '#ef4444';
            strokeWidth = 3;
            dash = '6 5';
          }

          const midX = (from.x + to.x) / 2;
          const midY = (from.y + to.y) / 2;

          return (
            <g key={edge.id}>
              <line
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={dash}
                strokeLinecap="round"
              />
              <rect
                x={midX - 20}
                y={midY - 9}
                width="40"
                height="16"
                rx="4"
                fill="#0b1220"
                stroke={activeSafe ? '#06b6d4' : '#1e293b'}
                strokeWidth="1"
              />
              <text
                x={midX}
                y={midY + 2.5}
                textAnchor="middle"
                fontSize="9"
                fill={activeSafe ? '#67e8f9' : '#94a3b8'}
                fontFamily="monospace"
              >
                {edge.distanceKm}km
              </text>
            </g>
          );
        })}

        {/* Nodes */}
        {nodes.map((node) => {
          const w = weatherMap.get(node.id);
          const isSevere = w?.floodRisk === 'Severe';
          const isHigh = w?.floodRisk === 'High';
          const inSafePath = recommendedPath.includes(node.id);

          const fill =
            node.type === 'depot'
              ? '#10b981'
              : isSevere
              ? '#ef4444'
              : isHigh
              ? '#f59e0b'
              : '#38bdf8';

          return (
            <g key={node.id}>
              {isSevere && (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="17"
                  fill="rgba(239, 68, 68, 0.22)"
                  stroke="#ef4444"
                  strokeWidth="1"
                />
              )}
              <circle
                cx={node.x}
                cy={node.y}
                r={inSafePath ? 10 : 8}
                fill={fill}
                stroke={inSafePath ? '#ffffff' : '#0f172a'}
                strokeWidth={inSafePath ? 2.5 : 2}
              />
              <text
                x={node.x}
                y={node.y - 16}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fill="#e2e8f0"
              >
                {node.label}
              </text>
              {w && (
                <text
                  x={node.x}
                  y={node.y + 22}
                  textAnchor="middle"
                  fontSize="8.5"
                  fill={isSevere ? '#fca5a5' : isHigh ? '#fcd34d' : '#94a3b8'}
                >
                  {w.floodRisk} Flood
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Screen-reader accessible text summary of corridor topology */}
      <div className="sr-only">
        <h4>Corridor Flood Conditions Summary</h4>
        <ul>
          {nodes.map((node) => {
            const w = weatherMap.get(node.id);
            return (
              <li key={node.id}>
                {node.label}: {w ? `${w.floodRisk} flood risk, ${w.deliveryRisk} delivery risk` : node.type}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
