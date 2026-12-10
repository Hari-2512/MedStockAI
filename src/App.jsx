import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import OverviewDashboard from './pages/OverviewDashboard';
import NetworkAnalytics from './pages/NetworkAnalytics';
import FacilityInventory from './pages/FacilityInventory';
import StockoutIntelligence from './pages/StockoutIntelligence';
import ExpiryIntelligence from './pages/ExpiryIntelligence';
import SmartRedistribution from './pages/SmartRedistribution';
import ProcurementPlanning from './pages/ProcurementPlanning';
import DecisionIntelligence from './pages/DecisionIntelligence';
import ScenarioSimulator from './pages/ScenarioSimulator';
import { api } from './api';

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [toast, setToast] = useState(null);
  const [dismissedAlertIds, setDismissedAlertIds] = useState([]);

  const notify = useCallback((message, type = 'info') => {
    setToast({ id: Date.now(), message, type });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 4200 ? null : prev));
    }, 4500);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to connect to MedStockAI API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleResetDemo() {
    setResetting(true);
    try {
      const res = await api.resetDemoData();
      setData(res.dashboard);
      setDismissedAlertIds([]);
      notify('Demo dataset restored to initial Medicine X & regional scenario.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setResetting(false);
    }
  }

  function handlePrintPdf() {
    window.print();
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        summary={data?.summary}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onResetDemo={handleResetDemo}
        resetting={resetting}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeTab={activeTab}
          onOpenMobile={() => setMobileOpen(true)}
          onRefresh={loadDashboard}
          loading={loading}
          asOfDate={data?.summary?.asOfDate}
          alerts={data?.centralisedAlerts || []}
          dismissedAlertIds={dismissedAlertIds}
          onDismissAlert={(id) =>
            setDismissedAlertIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
          }
          onClearDismissed={() => setDismissedAlertIds([])}
          onNavigate={setActiveTab}
          onPrintPdf={handlePrintPdf}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto no-print">
          {loading && !data ? (
            <div className="space-y-4 animate-pulse">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-28 rounded-2xl bg-slate-200/70" />
                ))}
              </div>
              <div className="h-72 rounded-2xl bg-slate-200/70" />
            </div>
          ) : error && !data ? (
            <div className="bg-white rounded-2xl border border-red-200 p-8 text-center max-w-lg mx-auto mt-10">
              <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
              <h2 className="font-display text-lg font-bold text-[#0F2942]">
                Unable to Load Supply Intelligence
              </h2>
              <p className="text-sm text-slate-600 mt-1 mb-4">{error}</p>
              <button
                onClick={loadDashboard}
                className="px-4 py-2 rounded-xl bg-[#0F2942] text-white text-sm font-semibold cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            data && (
              <>
                {activeTab === 'overview' && (
                  <OverviewDashboard data={data} onNavigate={setActiveTab} />
                )}
                {activeTab === 'network' && (
                  <NetworkAnalytics data={data} onNavigate={setActiveTab} />
                )}
                {activeTab === 'inventory' && (
                  <FacilityInventory
                    data={data}
                    onDataUpdated={setData}
                    notify={notify}
                  />
                )}
                {activeTab === 'stockout' && <StockoutIntelligence data={data} />}
                {activeTab === 'expiry' && (
                  <ExpiryIntelligence
                    data={data}
                    onDataUpdated={setData}
                    onNavigate={setActiveTab}
                    notify={notify}
                  />
                )}
                {activeTab === 'redistribution' && (
                  <SmartRedistribution
                    data={data}
                    onDataUpdated={setData}
                    notify={notify}
                  />
                )}
                {activeTab === 'procurement' && <ProcurementPlanning data={data} />}
                {activeTab === 'decision-ai' && (
                  <DecisionIntelligence
                    data={data}
                    onNavigate={setActiveTab}
                    onPrintPdf={handlePrintPdf}
                  />
                )}
                {activeTab === 'simulator' && (
                  <ScenarioSimulator
                    data={data}
                    onDataUpdated={setData}
                    notify={notify}
                  />
                )}
              </>
            )
          )}
        </main>

        {/* Clean Printable Executive PDF Report (visible during window.print()) */}
        {data && (
          <section className="hidden print-report p-8 text-slate-900 space-y-6">
            <div className="border-b-2 border-[#0F2942] pb-4 flex justify-between items-end">
              <div>
                <h1 className="text-2xl font-bold text-[#0F2942]">
                  MedStockAI · Supply Intelligence Report
                </h1>
                <p className="text-xs text-slate-600">
                  Simulated Prototype — Deterministic Analytics (Not Clinically Validated)
                </p>
              </div>
              <div className="text-xs font-mono-num text-right">
                <div>As Of: {data.summary.asOfDate}</div>
                <div>Facilities: {data.summary.totalFacilities} · Medicines: {data.summary.totalMedicinesTracked}</div>
              </div>
            </div>

            <div className="p-4 border border-slate-300 rounded-lg bg-slate-50 text-xs space-y-1">
              <div className="font-bold text-[#0F2942]">Executive Summary</div>
              <p>{data.decisionIntelligence.headline}</p>
              <p>{data.decisionIntelligence.generatedSummary?.narrative}</p>
            </div>

            <div>
              <h2 className="text-sm font-bold text-[#0F2942] mb-2">
                1. Critical & High Stockout Risks
              </h2>
              <table className="w-full text-[11px] border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 p-1.5 text-left">Facility</th>
                    <th className="border border-slate-300 p-1.5 text-left">Medicine</th>
                    <th className="border border-slate-300 p-1.5 text-left">Stock</th>
                    <th className="border border-slate-300 p-1.5 text-left">Demand/d</th>
                    <th className="border border-slate-300 p-1.5 text-left">Cover</th>
                    <th className="border border-slate-300 p-1.5 text-left">Risk</th>
                  </tr>
                </thead>
                <tbody>
                  {data.stockoutPredictions
                    .filter((p) => p.riskLevel === 'Critical' || p.riskLevel === 'High')
                    .map((p) => (
                      <tr key={p.inventoryId}>
                        <td className="border border-slate-300 p-1.5">{p.facilityShortName}</td>
                        <td className="border border-slate-300 p-1.5">{p.medicineName}</td>
                        <td className="border border-slate-300 p-1.5">{p.usableStock} {p.unit}</td>
                        <td className="border border-slate-300 p-1.5">{p.avgDailyDemand}</td>
                        <td className="border border-slate-300 p-1.5">{p.daysUntilStockout ?? 'N/A'}d</td>
                        <td className="border border-slate-300 p-1.5 font-bold">{p.riskLevel}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            <div>
              <h2 className="text-sm font-bold text-[#0F2942] mb-2">
                2. Ranked Critical Decisions
              </h2>
              <ol className="list-decimal pl-5 text-[11px] space-y-1">
                {data.decisionIntelligence.prioritisedActions.slice(0, 10).map((a) => (
                  <li key={a.id}>
                    <strong>[{a.priority}] {a.title}</strong> — {a.detail}
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md bg-[#0F2942] text-white px-4 py-3 rounded-xl shadow-xl border border-white/10 flex items-center gap-3 text-xs sm:text-sm no-print">
          {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />}
          {toast.type === 'info' && <Info className="w-4 h-4 text-teal-300 shrink-0" />}
          <span className="flex-1">{toast.message}</span>
          <button
            onClick={() => setToast(null)}
            className="text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
