import React, { useState } from 'react';
import {
  Menu,
  RefreshCw,
  ShieldCheck,
  Calendar,
  Bell,
  Download,
  Printer,
  X,
  AlertTriangle,
  ClockAlert,
  ArrowLeftRight,
  Check,
} from 'lucide-react';
import { NAV_ITEMS } from './Sidebar';
import { api } from '../api';

const SUBTITLES = {
  overview: 'Last-mile supply health, distribution telemetry & active network alerts',
  network: 'Interactive facility topology, transfer flows & cross-facility comparison analytics',
  inventory: 'Multi-facility stock ledger, batch tracking, committed reserves & consumption logs',
  stockout: 'Deterministic demand burn-rate forecasting & lead-time risk scoring',
  expiry: 'FEFO shelf-life simulation, projected unused waste & mitigation actions',
  redistribution: 'Safe intra-network surplus matching protecting safety stock & committed reserves',
  procurement: 'Lead-time demand, safety stock & incoming transfer purchase planning',
  'decision-ai': 'Deterministic calculations separated from generated executive explanations',
  simulator: 'Interactive what-if sandbox for stock, demand, lead time & committed stock',
};

export default function TopBar({
  activeTab,
  onOpenMobile,
  onRefresh,
  loading,
  asOfDate,
  alerts = [],
  dismissedAlertIds = [],
  onDismissAlert,
  onClearDismissed,
  onNavigate,
  onPrintPdf,
}) {
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alertFilter, setAlertFilter] = useState('all');

  const current = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const activeAlerts = alerts.filter((a) => !dismissedAlertIds.includes(a.id));
  const criticalAlertsCount = activeAlerts.filter((a) => a.severity === 'critical').length;

  const visibleAlerts = activeAlerts.filter(
    (a) => alertFilter === 'all' || a.severity === alertFilter
  );

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobile}
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#0F2942] truncate">
              {current.label}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 truncate">
              {SUBTITLES[activeTab]}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 relative">
          <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
            <span>Deterministic · Simulated</span>
          </div>

          {asOfDate && (
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-mono-num">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>{asOfDate}</span>
            </div>
          )}

          {/* Export CSV */}
          <a
            href={api.exportCsvUrl}
            download
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition"
            title="Download CSV Supply Intelligence Report"
          >
            <Download className="w-3.5 h-3.5 text-teal-600" />
            <span className="hidden sm:inline">CSV</span>
          </a>

          {/* Save / Print PDF */}
          <button
            onClick={onPrintPdf}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition cursor-pointer"
            title="Print or Save PDF Supply Intelligence Report"
          >
            <Printer className="w-3.5 h-3.5 text-[#0F2942]" />
            <span className="hidden sm:inline">PDF</span>
          </button>

          {/* Centralised Alerts Bell */}
          <button
            onClick={() => setAlertsOpen((v) => !v)}
            className="relative inline-flex items-center justify-center p-2 rounded-lg text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition cursor-pointer"
            aria-label="Centralised Alerts & Notifications"
          >
            <Bell className="w-4 h-4" />
            {activeAlerts.length > 0 && (
              <span
                className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center tabular-nums ${
                  criticalAlertsCount > 0 ? 'bg-red-600' : 'bg-teal-600'
                }`}
              >
                {activeAlerts.length}
              </span>
            )}
          </button>

          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-teal-600' : ''}`} />
            <span className="hidden lg:inline">Refresh</span>
          </button>

          {/* Alerts Popover Drawer */}
          {alertsOpen && (
            <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl z-50 overflow-hidden">
              <div className="px-4 py-3 bg-[#0F2942] text-white flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-bold">
                    Centralised Alerts ({activeAlerts.length})
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {criticalAlertsCount} critical · Real-time deterministic triggers
                  </p>
                </div>
                <button
                  onClick={() => setAlertsOpen(false)}
                  className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50">
                <div className="flex gap-1">
                  {['all', 'critical', 'warning', 'info'].map((sev) => (
                    <button
                      key={sev}
                      onClick={() => setAlertFilter(sev)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold capitalize cursor-pointer ${
                        alertFilter === sev
                          ? 'bg-[#0F2942] text-white'
                          : 'text-slate-600 hover:bg-slate-200/70'
                      }`}
                    >
                      {sev}
                    </button>
                  ))}
                </div>
                {dismissedAlertIds.length > 0 && (
                  <button
                    onClick={onClearDismissed}
                    className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    Restore ({dismissedAlertIds.length})
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {visibleAlerts.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    No active notifications in this category.
                  </div>
                ) : (
                  visibleAlerts.map((alert) => (
                    <div
                      key={alert.id}
                      className="p-3 hover:bg-slate-50 transition flex items-start gap-2.5"
                    >
                      <div className="mt-0.5 shrink-0">
                        {alert.severity === 'critical' && (
                          <AlertTriangle className="w-4 h-4 text-red-600" />
                        )}
                        {alert.severity === 'warning' && (
                          <ClockAlert className="w-4 h-4 text-amber-600" />
                        )}
                        {alert.severity === 'info' && (
                          <ArrowLeftRight className="w-4 h-4 text-teal-600" />
                        )}
                      </div>
                      <div
                        onClick={() => {
                          onNavigate(alert.targetTab);
                          setAlertsOpen(false);
                        }}
                        className="flex-1 min-w-0 cursor-pointer"
                      >
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {alert.category}
                        </div>
                        <div className="text-xs font-semibold text-[#0F2942] leading-snug">
                          {alert.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{alert.detail}</div>
                      </div>
                      <button
                        onClick={() => onDismissAlert(alert.id)}
                        title="Acknowledge & dismiss"
                        className="p-1 rounded-md text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
