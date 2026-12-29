import { useEffect, useState } from 'react';
import { CloudDynastyEmblem } from './components/CloudDynastyEmblem.tsx';
import { Header } from './components/Header.tsx';
import { LedgerView } from './components/LedgerView.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { PilotView } from './components/PilotView.tsx';
import { PassportView } from './components/PassportView.tsx';
import { TestsView } from './components/TestsView.tsx';
import type {
  HistoryItem,
  InfoResponse,
  PilotRun,
  TabId,
  TestSuiteResponse,
  VerifyResponse,
} from './types.ts';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [info, setInfo] = useState<InfoResponse | null>(null);
  const [run, setRun] = useState<PilotRun | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningDemo, setRunningDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [selectedBatteryIdx, setSelectedBatteryIdx] = useState(0);

  const [testResults, setTestResults] = useState<TestSuiteResponse | null>(null);
  const [runningTests, setRunningTests] = useState(false);

  async function refreshHistory() {
    const res = await fetch('/api/history');
    if (res.ok) {
      setHistory(await res.json());
    }
  }

  async function refreshReport() {
    const res = await fetch('/api/report');
    if (res.ok) {
      setRun(await res.json());
      await refreshHistory();
    }
  }

  useEffect(() => {
    async function load() {
      try {
        const [infoRes, reportRes, histRes] = await Promise.all([
          fetch('/api/info'),
          fetch('/api/report'),
          fetch('/api/history'),
        ]);
        if (!infoRes.ok || !reportRes.ok) {
          throw new Error('Failed to load CellTrace workspace data.');
        }
        setInfo(await infoRes.json());
        setRun(await reportRes.json());
        if (histRes.ok) {
          setHistory(await histRes.json());
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to connect to server.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleRunDemo(params: {
    batteries: number;
    origin: string;
    destination: string;
    shipper: string;
    carrier: string;
  }) {
    setRunningDemo(true);
    setError(null);
    setVerifyResult(null);
    try {
      const res = await fetch('/api/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to run pilot simulation.');
      setRun(data);
      setSelectedBatteryIdx(0);
      await refreshHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run pilot simulation.');
    } finally {
      setRunningDemo(false);
    }
  }

  async function handleRun500MissionPilot() {
    await handleRunDemo({
      batteries: 500,
      origin: run?.report.pilot.origin ?? 'TX',
      destination: run?.report.pilot.destination ?? 'CA',
      shipper: run?.shipper ?? 'EV-OEM-Recycling-TX',
      carrier: run?.carrier ?? 'GreenHaul Logistics',
    });
    setActiveTab('pilot');
  }

  async function handleVerify(simulateTamper: boolean) {
    setVerifying(true);
    setVerifyResult(null);
    setError(null);
    try {
      const res = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ simulate_tamper: simulateTamper }),
      });
      const data = await res.json();
      setVerifyResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification check failed.');
    } finally {
      setVerifying(false);
    }
  }

  async function handleRunTests() {
    setRunningTests(true);
    setError(null);
    try {
      const res = await fetch('/api/tests', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to run tests.');
      setTestResults(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run tests.');
    } finally {
      setRunningTests(false);
    }
  }

  function handleInspectBattery(idx: number) {
    setSelectedBatteryIdx(idx);
    setActiveTab('passport');
  }

  const hasRun500 = history.some((h) => h.batteries >= 500) || (run?.report.pilot.batteries ?? 0) >= 500;

  return (
    <div className="cd-cosmos relative flex min-h-screen flex-col text-[#D9E0E8]">
      {/* Subtle atmospheric cosmic sheen — compositor only */}
      <div
        aria-hidden="true"
        className="cd-celestial-aura pointer-events-none fixed inset-x-0 top-0 z-0 h-[420px] bg-gradient-to-b from-[#315D91]/10 via-[#6550A0]/5 to-transparent"
      />

      <div className="relative z-10 flex min-h-screen flex-col">
        <Header
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onRunMissionPilot={handleRun500MissionPilot}
          runningPilot={runningDemo}
        />

        <main
          className={`mx-auto w-full flex-1 ${
            activeTab === 'overview'
              ? 'max-w-[1440px] px-4 pt-10 sm:px-6 lg:px-10'
              : 'max-w-[1440px] px-4 pt-9 sm:px-6 lg:px-10'
          }`}
        >
          {error && (
            <div className="mb-6 rounded-[12px] border border-[#D16B74]/45 bg-[#D16B74]/10 px-4 py-3 text-sm text-[#F2CFD3]">
              {error}
            </div>
          )}

          {loading || !info || !run ? (
            <div className="grid gap-6 py-10">
              <div className="h-72 animate-pulse rounded-[14px] bg-[#101827]" />
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="h-24 animate-pulse rounded-[14px] bg-[#101827]" />
                <div className="h-24 animate-pulse rounded-[14px] bg-[#101827]" />
                <div className="h-24 animate-pulse rounded-[14px] bg-[#101827]" />
                <div className="h-24 animate-pulse rounded-[14px] bg-[#101827]" />
              </div>
            </div>
          ) : (
            <div key={activeTab} className="cd-fade-in">
              {activeTab === 'overview' && (
                <OverviewView
                  info={info}
                  run={run}
                  hasRun500={hasRun500}
                  onNavigate={setActiveTab}
                  onRunMissionPilot={handleRun500MissionPilot}
                  runningPilot={runningDemo}
                />
              )}
              {activeTab === 'pilot' && (
                <PilotView
                  run={run}
                  runningDemo={runningDemo}
                  onRunDemo={handleRunDemo}
                  onInspectBattery={handleInspectBattery}
                />
              )}
              {activeTab === 'ledger' && (
                <LedgerView
                  run={run}
                  verifyResult={verifyResult}
                  verifying={verifying}
                  onVerify={handleVerify}
                />
              )}
              {activeTab === 'passport' && (
                <PassportView
                  info={info}
                  run={run}
                  selectedBatteryIdx={selectedBatteryIdx}
                  onSelectBatteryIdx={setSelectedBatteryIdx}
                  onLedgerUpdated={refreshReport}
                />
              )}
              {activeTab === 'tests' && (
                <TestsView
                  testResults={testResults}
                  runningTests={runningTests}
                  onRunTests={handleRunTests}
                  history={history}
                />
              )}
            </div>
          )}
        </main>

        {/* Monumental Cloud Dynasty Footer */}
        <footer className="mt-16 border-t border-[#252F3D]/80 bg-[#030509] pb-10 pt-14">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
            <div className="flex flex-col gap-10 border-b border-[#252F3D]/70 pb-12 lg:flex-row lg:items-end lg:justify-between">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-3">
                  <CloudDynastyEmblem className="h-7 w-7" />
                  <span className="font-mono text-xs tracking-[0.22em] text-[#C8A96B]">
                    CELLTRACE · FLAGSHIP VENTURE
                  </span>
                </div>
                <div className="font-heading text-4xl font-medium tracking-[0.14em] text-[#F4F3EF] sm:text-6xl lg:text-[4.5rem] lg:leading-[1.0]">
                  CLOUD DYNASTY
                </div>
                <p className="max-w-xl font-editorial text-xl italic text-[#D9E0E8]">
                  Beyond Boundaries. Beyond Time.
                </p>
              </div>

              <div className="flex flex-col gap-6 lg:items-end">
                <nav
                  aria-label="Footer navigation"
                  className="flex flex-wrap gap-x-7 gap-y-2 font-nav text-xs tracking-[0.08em] text-[#929CAB]"
                >
                  {(['overview', 'pilot', 'passport', 'ledger', 'tests'] as TabId[]).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="capitalize transition-colors hover:text-[#F4F3EF]"
                    >
                      {tab}
                    </button>
                  ))}
                </nav>
                <p className="font-mono text-[11px] tracking-[0.14em] text-[#929CAB] lg:text-right">
                  Built on Vision · United by Purpose · Defined by Infinity
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-6 text-xs text-[#929CAB]">
              <span>Cloud Dynasty · CellTrace — Infinite Possibilities, One Eternal Dynasty.</span>
              <span>Simulated pilot environment for EV battery reverse logistics compliance</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
