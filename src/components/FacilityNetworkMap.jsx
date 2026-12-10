import React, { useMemo, useState } from 'react';
import { Building2, Truck, AlertTriangle, PackageCheck, ArrowRight } from 'lucide-react';
import StatusBadge from './StatusBadge';

export default function FacilityNetworkMap({
  facilityComparison = [],
  redistributionProposals = [],
  stockoutPredictions = [],
  medicines = [],
  transportMatrix = {},
  onNavigate,
}) {
  const [selectedFacilityId, setSelectedFacilityId] = useState(
    facilityComparison[0]?.facilityId || 'fac-a'
  );
  const [medicineFilter, setMedicineFilter] = useState('all');

  const filteredProposals = useMemo(() => {
    if (medicineFilter === 'all') return redistributionProposals;
    return redistributionProposals.filter((p) => p.medicineId === medicineFilter);
  }, [redistributionProposals, medicineFilter]);

  const width = 820;
  const height = 430;
  const toSvg = (pos) => ({
    cx: ((pos?.x ?? 50) / 100) * (width - 140) + 70,
    cy: ((pos?.y ?? 50) / 100) * (height - 110) + 55,
  });

  const nodeMap = useMemo(() => {
    const m = new Map();
    facilityComparison.forEach((fc) => {
      m.set(fc.facilityId, { ...fc, ...toSvg(fc.networkPos) });
    });
    return m;
  }, [facilityComparison]);

  // Unique undirected edges for road/logistics topology
  const roadEdges = useMemo(() => {
    const list = [];
    for (let i = 0; i < facilityComparison.length; i++) {
      for (let j = i + 1; j < facilityComparison.length; j++) {
        const a = facilityComparison[i];
        const b = facilityComparison[j];
        const hours = transportMatrix?.[a.facilityId]?.[b.facilityId] ?? 6;
        const na = nodeMap.get(a.facilityId);
        const nb = nodeMap.get(b.facilityId);
        if (na && nb) {
          list.push({ id: `${a.facilityId}-${b.facilityId}`, a: na, b: nb, hours });
        }
      }
    }
    return list;
  }, [facilityComparison, nodeMap, transportMatrix]);

  const selectedFacility =
    facilityComparison.find((f) => f.facilityId === selectedFacilityId) ||
    facilityComparison[0];

  const selectedItems = useMemo(() => {
    if (!selectedFacility) return [];
    return stockoutPredictions.filter(
      (p) =>
        p.facilityId === selectedFacility.facilityId &&
        (medicineFilter === 'all' || p.medicineId === medicineFilter)
    );
  }, [stockoutPredictions, selectedFacility, medicineFilter]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-[#0F2942]">
            Interactive Regional Healthcare Supply Network
          </h3>
          <p className="text-xs text-slate-500">
            Click any facility node to inspect stock & risk; teal arrows show recommended FEFO redistribution flows
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={medicineFilter}
            onChange={(e) => setMedicineFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
          >
            <option value="all">All Medicines ({redistributionProposals.length} flows)</option>
            {medicines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Interactive SVG Network Map */}
        <div className="xl:col-span-2 rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-teal-50/30 p-3 relative overflow-hidden">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto max-h-[420px] select-none"
            role="img"
            aria-label="Healthcare Facility Supply Network Visualization"
          >
            <defs>
              <marker
                id="arrow-teal"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#0D9488" />
              </marker>
              <pattern id="grid-dots" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1" fill="#CBD5E1" opacity="0.45" />
              </pattern>
            </defs>

            <rect width={width} height={height} fill="url(#grid-dots)" rx="14" />

            {/* Base Transport Corridors */}
            {roadEdges.map((edge) => {
              const mx = (edge.a.cx + edge.b.cx) / 2;
              const my = (edge.a.cy + edge.b.cy) / 2;
              const isConnectedToSelected =
                edge.a.facilityId === selectedFacilityId ||
                edge.b.facilityId === selectedFacilityId;
              return (
                <g key={edge.id}>
                  <line
                    x1={edge.a.cx}
                    y1={edge.a.cy}
                    x2={edge.b.cx}
                    y2={edge.b.cy}
                    stroke={isConnectedToSelected ? '#94A3B8' : '#CBD5E1'}
                    strokeWidth={isConnectedToSelected ? 2 : 1.2}
                    strokeDasharray="5 5"
                  />
                  <rect
                    x={mx - 15}
                    y={my - 9}
                    width="30"
                    height="18"
                    rx="6"
                    fill="#FFFFFF"
                    stroke="#E2E8F0"
                  />
                  <text
                    x={mx}
                    y={my + 3.5}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="#475569"
                  >
                    {edge.hours}h
                  </text>
                </g>
              );
            })}

            {/* Active Redistribution Flow Arcs */}
            {filteredProposals.map((prop, idx) => {
              const src = nodeMap.get(prop.sourceFacilityId);
              const dst = nodeMap.get(prop.destinationFacilityId);
              if (!src || !dst) return null;

              const dx = dst.cx - src.cx;
              const dy = dst.cy - src.cy;
              const len = Math.hypot(dx, dy) || 1;
              const ux = dx / len;
              const uy = dy / len;

              // Shorten endpoints so arrowhead stops neatly at node perimeter
              const pad = 42;
              const x1 = src.cx + ux * pad;
              const y1 = src.cy + uy * pad;
              const x2 = dst.cx - ux * pad;
              const y2 = dst.cy - uy * pad;

              // Curve offset so multiple flows between same nodes don't overlap
              const curveOffset = ((idx % 3) - 1) * 24 + 18;
              const nx = -uy;
              const ny = ux;
              const qx = (x1 + x2) / 2 + nx * curveOffset;
              const qy = (y1 + y2) / 2 + ny * curveOffset;
              const lx = 0.25 * x1 + 0.5 * qx + 0.25 * x2;
              const ly = 0.25 * y1 + 0.5 * qy + 0.25 * y2;

              return (
                <g key={prop.id}>
                  <path
                    d={`M ${x1} ${y1} Q ${qx} ${qy} ${x2} ${y2}`}
                    fill="none"
                    stroke="#0D9488"
                    strokeWidth="2.8"
                    markerEnd="url(#arrow-teal)"
                    opacity="0.9"
                  />
                  <rect
                    x={lx - 26}
                    y={ly - 10}
                    width="52"
                    height="20"
                    rx="10"
                    fill="#0F2942"
                  />
                  <text
                    x={lx}
                    y={ly + 3.5}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill="#5EEAD4"
                  >
                    +{prop.recommendedQty}
                  </text>
                </g>
              );
            })}

            {/* Facility Nodes */}
            {facilityComparison.map((fc) => {
              const node = nodeMap.get(fc.facilityId);
              if (!node) return null;
              const isSelected = fc.facilityId === selectedFacilityId;
              const hasCritical = fc.criticalCount > 0;
              const hasHigh = fc.highCount > 0;
              const ringColor = hasCritical
                ? '#DC2626'
                : hasHigh
                ? '#EA580C'
                : fc.surplusUnits > 0
                ? '#0D9488'
                : '#10B981';

              return (
                <g
                  key={fc.facilityId}
                  onClick={() => setSelectedFacilityId(fc.facilityId)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <circle
                      cx={node.cx}
                      cy={node.cy}
                      r="44"
                      fill="none"
                      stroke="#0D9488"
                      strokeWidth="2.5"
                      strokeDasharray="4 3"
                    />
                  )}
                  <circle
                    cx={node.cx}
                    cy={node.cy}
                    r="34"
                    fill={isSelected ? '#0F2942' : '#FFFFFF'}
                    stroke={ringColor}
                    strokeWidth="3.5"
                  />
                  <text
                    x={node.cx}
                    y={node.cy - 3}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="800"
                    fill={isSelected ? '#FFFFFF' : '#0F2942'}
                  >
                    {fc.code}
                  </text>
                  <text
                    x={node.cx}
                    y={node.cy + 12}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill={isSelected ? '#99F6E4' : '#475569'}
                  >
                    {fc.totalUsableStock}u
                  </text>

                  {/* Risk Alert Badge */}
                  {(fc.criticalCount > 0 || fc.highCount > 0) && (
                    <g>
                      <circle
                        cx={node.cx + 25}
                        cy={node.cy - 24}
                        r="11"
                        fill={fc.criticalCount > 0 ? '#DC2626' : '#EA580C'}
                      />
                      <text
                        x={node.cx + 25}
                        y={node.cy - 20.5}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="800"
                        fill="#FFFFFF"
                      >
                        {fc.criticalCount + fc.highCount}
                      </text>
                    </g>
                  )}

                  {/* Label Pill Below Node */}
                  <rect
                    x={node.cx - 64}
                    y={node.cy + 40}
                    width="128"
                    height="22"
                    rx="7"
                    fill="#FFFFFF"
                    stroke="#E2E8F0"
                  />
                  <text
                    x={node.cx}
                    y={node.cy + 54.5}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="#0F2942"
                  >
                    {fc.region} · {fc.leadTimeDays}d LT
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Legend */}
          <div className="mt-2 pt-2 border-t border-slate-200/70 flex flex-wrap items-center gap-4 text-[11px] text-slate-600 px-1">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600" /> Critical Stockout Node
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500" /> High Risk Node
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-600" /> Surplus Donor Hub
            </span>
            <span className="flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-teal-600" /> Dashed = Transit Hours · Solid = Transfer Flow
            </span>
          </div>
        </div>

        {/* Selected Facility Inspector */}
        {selectedFacility && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#0F2942] text-white">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[11px] font-mono-num font-bold text-teal-700">
                      {selectedFacility.code} · {selectedFacility.region}
                    </span>
                    <h4 className="font-display text-sm font-bold text-[#0F2942]">
                      {selectedFacility.name}
                    </h4>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                  <span className="text-slate-500 block">Usable Stock</span>
                  <span className="font-mono-num font-bold text-[#0F2942] text-sm">
                    {selectedFacility.totalUsableStock} units
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                  <span className="text-slate-500 block">Lead Time / Beds</span>
                  <span className="font-mono-num font-bold text-[#0F2942] text-sm">
                    {selectedFacility.leadTimeDays}d · {selectedFacility.bedCount} beds
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                  <span className="text-slate-500 block">Inbound Transfers</span>
                  <span className="font-mono-num font-bold text-teal-700 text-sm">
                    +{selectedFacility.inboundTransferUnits} units
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                  <span className="text-slate-500 block">Outbound Surplus</span>
                  <span className="font-mono-num font-bold text-[#0F2942] text-sm">
                    -{selectedFacility.outboundTransferUnits} units
                  </span>
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Facility Medicine Breakdown
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {selectedItems.map((item) => (
                    <div
                      key={item.inventoryId}
                      className="p-2.5 rounded-xl bg-white border border-slate-200/80 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#0F2942] truncate">
                          {item.medicineName}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono-num">
                          {item.usableStock} {item.unit} · {item.avgDailyDemand}/d ·{' '}
                          {item.daysUntilStockout !== null ? `${item.daysUntilStockout}d` : 'N/A'}
                        </div>
                      </div>
                      <StatusBadge status={item.riskLevel} />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {onNavigate && (
              <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                <button
                  onClick={() => onNavigate('redistribution')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <PackageCheck className="w-3.5 h-3.5" />
                  <span>Transfers</span>
                </button>
                <button
                  onClick={() => onNavigate('simulator')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F2942] hover:bg-[#173a5c] text-white text-xs font-semibold cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Simulate</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
