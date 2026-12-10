import React from 'react';
import {
  Activity,
  Building2,
  TrendingDown,
  ClockAlert,
  ArrowLeftRight,
  ShoppingCart,
  BrainCircuit,
  Network,
  FlaskConical,
  ShieldAlert,
  RotateCcw,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'overview', label: 'Overview Dashboard', icon: Activity },
  { id: 'network', label: 'Network & Analytics', icon: Network },
  { id: 'inventory', label: 'Facility & Inventory', icon: Building2 },
  { id: 'stockout', label: 'Predictive Stockouts', icon: TrendingDown },
  { id: 'expiry', label: 'FEFO Expiry Intel', icon: ClockAlert },
  { id: 'redistribution', label: 'Smart Redistribution', icon: ArrowLeftRight },
  { id: 'procurement', label: 'Procurement Plan', icon: ShoppingCart },
  { id: 'decision-ai', label: 'AI Decision Intel', icon: BrainCircuit },
  { id: 'simulator', label: 'Scenario Simulator', icon: FlaskConical },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  summary,
  mobileOpen,
  onCloseMobile,
  onResetDemo,
  resetting,
}) {
  const badges = {
    stockout: summary?.shortageRiskCount || 0,
    expiry: summary?.nearExpiryBatchCount || 0,
    redistribution: summary?.feasibleTransferProposals || 0,
    procurement: summary?.procurementOrdersNeeded || 0,
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#0F2942] text-slate-100 flex flex-col border-r border-slate-800/80 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center shadow-lg shadow-teal-950/50">
              <Activity className="w-5 h-5 text-[#0F2942] stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-bold tracking-tight text-white">
                  MedStock<span className="text-teal-400">AI</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-300/80 font-medium tracking-wide uppercase">
                Supply Intelligence
              </p>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Intelligence Modules
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const count = badges[item.id];
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-teal-500/20 text-white border border-teal-400/30 shadow-sm'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-4.5 h-4.5 ${
                      isActive ? 'text-teal-300' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {count > 0 && (
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-full tabular-nums ${
                      isActive
                        ? 'bg-teal-400 text-[#0F2942]'
                        : item.id === 'stockout'
                        ? 'bg-red-500/25 text-red-200 border border-red-400/30'
                        : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Prototype Disclaimer & Reset */}
        <div className="p-4 border-t border-white/10 space-y-3 bg-[#0B1F33]">
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 p-3">
            <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold mb-1">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Simulated Prototype</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-300/90">
              Deterministic calculations on simulated regional data. Not clinically validated.
            </p>
          </div>

          <button
            onClick={onResetDemo}
            disabled={resetting}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-slate-100 border border-white/10 transition disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} />
            <span>{resetting ? 'Resetting Data...' : 'Reset Demo Data'}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
