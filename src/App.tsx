import React, { useEffect, useState } from 'react';

interface TechMappingItem {
  production_target: string;
  prototype_implementation: string;
}

interface InfoResponse {
  brand: string;
  tagline: string;
  version: string;
  description: string;
  prototype_scope: string[];
  technology_mapping: TechMappingItem[];
  circom_template: string;
}

interface PilotReport {
  brand: string;
  integrity: 'VERIFIED' | 'FAILED';
  ledger: {
    entries: number;
    height: number;
    latest_hash: string;
    network_id: string;
  };
  pilot: {
    batteries: number;
    destination: string;
    manifest_id: string;
    origin: string;
    status: string;
  };
  tagline: string;
  version: string;
}

interface BatteryRecord {
  serial: string;
  soh: {
    capacity_pct: number;
    resistance_factor: number;
    cycle_count: number;
    max_temp_c: number;
    min_voltage: number;
    measured_at: string;
    is_eol: boolean;
    is_hazardous: boolean;
  };
  summary: {
    capacity_band: string;
    is_hazardous: boolean;
    is_eol: boolean;
  };
  commitment: string;
  classification: {
    battery_id: string;
    origin_state: string;
    destination_state: string;
    federal_class: string;
    federal_class_label: string;
    origin_state_class: string;
    origin_state_class_label: string;
    dest_state_class: string;
    dest_state_class_label: string;
    packaging_group: string;
    special_provisions: string[];
    is_interstate: boolean;
    requires_zk_proof: boolean;
  };
  custody: {
    battery_id: string;
    from_party: string;
    to_party: string;
    timestamp: string;
    soh_commitment: string;
    previous_proof_hash: string | null;
    hash: string;
    signature: {
      bytes_hex: string;
      public_key_hex: string;
    };
  };
  zk_proof: {
    circuit: string;
    public_inputs: {
      capacity_band: string;
      is_hazardous: boolean;
      is_eol: boolean;
      battery_commitment: string;
    };
    proof_hex: string;
    commitment: string;
    verified: boolean;
  };
}

interface LedgerBlock {
  height: number;
  timestamp: string;
  previous_block_hash: string;
  merkle_root: string;
  hash: string;
  entries: Array<{
    index: number;
    timestamp: string;
    entry_type: { type: string; data: unknown };
    data_hash: string;
    previous_hash: string;
    hash: string;
  }>;
}

interface PilotRun {
  id: string;
  created_at: string;
  shipper: string;
  shipper_public_key: string;
  carrier: string;
  report: PilotReport;
  batteries: BatteryRecord[];
  ledger: {
    network_id: string;
    height: number;
    entry_count: number;
    latest_hash: string;
    chain: LedgerBlock[];
  };
  console_output: string[];
}

interface VerifyResponse {
  verified: boolean;
  simulate_tamper: boolean;
  message?: string;
  error?: string;
  original_to_party?: string;
  tampered_to_party?: string;
  network_id?: string;
  height?: number;
  entries?: number;
  latest_hash?: string;
}

interface TestSuiteResponse {
  total: number;
  passed: number;
  failed: number;
  results: Array<{
    name: string;
    passed: boolean;
    duration_ms: number;
    detail: string;
  }>;
}

type TabId = 'demo' | 'ledger' | 'zk' | 'report' | 'tests' | 'info';

const US_STATES = ['TX', 'CA', 'NY', 'NV', 'AZ', 'MI', 'OH', 'GA', 'WA', 'IL', 'FL', 'CO'];

function shortHash(h: string | null | undefined, len = 16): string {
  if (!h) return 'None (genesis)';
  if (h.length <= len) return h;
  return `${h.slice(0, len)}...`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('demo');
  const [info, setInfo] = useState<InfoResponse | null>(null);
  const [run, setRun] = useState<PilotRun | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningDemo, setRunningDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Demo form
  const [batteries, setBatteries] = useState(5);
  const [origin, setOrigin] = useState('TX');
  const [destination, setDestination] = useState('CA');
  const [shipper, setShipper] = useState('EV-OEM-Recycling-TX');
  const [carrier, setCarrier] = useState('GreenHaul Logistics');

  // Verify state
  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null);
  const [verifying, setVerifying] = useState(false);

  // Selected battery for ZK inspection
  const [selectedBatteryIdx, setSelectedBatteryIdx] = useState(0);
  const [singleSerial, setSingleSerial] = useState('BAT-NMC-1000-TX');
  const [singleBaseCap, setSingleBaseCap] = useState(62);
  const [singleSalt, setSingleSalt] = useState('pilot-salt-0');
  const [customClassify, setCustomClassify] = useState<Omit<BatteryRecord, 'custody'> | null>(null);

  // Tests state
  const [testResults, setTestResults] = useState<TestSuiteResponse | null>(null);
  const [runningTests, setRunningTests] = useState(false);

  // Copy feedback
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [infoRes, reportRes] = await Promise.all([
          fetch('/api/info'),
          fetch('/api/report'),
        ]);
        if (!infoRes.ok || !reportRes.ok) {
          throw new Error('Failed to load CellTrace data from server');
        }
        setInfo(await infoRes.json());
        setRun(await reportRes.json());
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Connection error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleRunDemo(e: React.FormEvent) {
    e.preventDefault();
    setRunningDemo(true);
    setError(null);
    setVerifyResult(null);
    try {
      const res = await fetch('/api/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batteries,
          origin,
          destination,
          shipper,
          carrier,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Demo failed');
      setRun(data);
      setSelectedBatteryIdx(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run pilot demo');
    } finally {
      setRunningDemo(false);
    }
  }

  async function handleVerify(simulateTamper: boolean) {
    setVerifying(true);
    setVerifyResult(null);
    try {
      const res = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ simulate_tamper: simulateTamper }),
      });
      const data = await res.json();
      setVerifyResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setVerifying(false);
    }
  }

  async function handleRunSingleClassify(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch('/api/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serial: singleSerial,
          base_capacity: singleBaseCap,
          origin,
          destination,
          salt: singleSalt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Classification failed');
      setCustomClassify(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Classification failed');
    }
  }

  async function handleRunTests() {
    setRunningTests(true);
    setError(null);
    try {
      const res = await fetch('/api/tests', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Tests failed');
      setTestResults(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run tests');
    } finally {
      setRunningTests(false);
    }
  }

  function handleCopyReport() {
    if (!run) return;
    navigator.clipboard.writeText(JSON.stringify(run.report, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function handleDownloadReport() {
    if (!run) return;
    const blob = new Blob([JSON.stringify(run.report, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'demo_report.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: 'demo', label: 'Pilot Demo' },
    { id: 'ledger', label: 'Ledger & Custody' },
    { id: 'zk', label: 'ZK & Circuit' },
    { id: 'report', label: 'demo_report.json' },
    { id: 'tests', label: 'Integration Tests' },
    { id: 'info', label: 'Architecture & Info' },
  ];

  const inspectedBattery = run?.batteries[selectedBatteryIdx] ?? run?.batteries[0];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-white">
                {info?.brand ?? 'Cloud Dynasty · CellTrace'}{' '}
                <span className="ml-1 text-xs font-mono font-normal text-emerald-400">
                  v{info?.version ?? '0.1.0'}
                </span>
              </h1>
              <p className="text-xs text-slate-400">
                {info?.tagline ?? 'Beyond Boundaries. Beyond Time.'} — Zero-Knowledge Cryptographic Ledger for EV Battery Reverse Logistics Compliance
              </p>
            </div>
            {run && (
              <div className="flex items-center gap-3 text-xs font-mono">
                <span className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-300">
                  {run.report.ledger.network_id}
                </span>
                <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
                  {run.report.integrity}
                </span>
              </div>
            )}
          </div>

          <nav className="mt-4 flex flex-wrap gap-1 border-t border-slate-800/80 pt-3">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-4 rounded border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">
            Loading CellTrace pilot ledger...
          </div>
        ) : (
          <>
            {activeTab === 'demo' && run && (
              <div className="space-y-6">
                <form
                  onSubmit={handleRunDemo}
                  className="grid gap-4 rounded-lg border border-slate-800 bg-slate-900/60 p-4 sm:grid-cols-2 lg:grid-cols-6"
                >
                  <label className="flex flex-col gap-1 text-xs text-slate-400">
                    Batteries (1–500)
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={batteries}
                      onChange={(e) => setBatteries(Number(e.target.value))}
                      className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-slate-400">
                    Origin State
                    <select
                      value={origin}
                      onChange={(e) => setOrigin(e.target.value)}
                      className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                    >
                      {US_STATES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-slate-400">
                    Destination State
                    <select
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                    >
                      {US_STATES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-slate-400">
                    Shipper
                    <input
                      type="text"
                      value={shipper}
                      onChange={(e) => setShipper(e.target.value)}
                      className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-slate-400">
                    Carrier
                    <input
                      type="text"
                      value={carrier}
                      onChange={(e) => setCarrier(e.target.value)}
                      className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                    />
                  </label>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={runningDemo}
                      className="w-full rounded bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      {runningDemo ? 'Running...' : 'Run Pilot Demo'}
                    </button>
                  </div>
                </form>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="text-xs text-slate-400">Manifest ID</div>
                    <div className="mt-1 font-mono text-sm font-semibold text-white">
                      {run.report.pilot.manifest_id}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="text-xs text-slate-400">Route</div>
                    <div className="mt-1 font-mono text-sm font-semibold text-white">
                      {run.report.pilot.origin} → {run.report.pilot.destination}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="text-xs text-slate-400">Batteries</div>
                    <div className="mt-1 font-mono text-sm font-semibold text-white">
                      {run.report.pilot.batteries}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="text-xs text-slate-400">Ledger Height / Entries</div>
                    <div className="mt-1 font-mono text-sm font-semibold text-white">
                      {run.report.ledger.height} / {run.report.ledger.entries}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="text-xs text-slate-400">Status</div>
                    <div className="mt-1 font-mono text-sm font-semibold text-emerald-400">
                      {run.report.pilot.status}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/60">
                  <table className="min-w-full divide-y divide-slate-800 text-left text-xs">
                    <thead className="bg-slate-900 text-slate-400">
                      <tr>
                        <th className="px-3 py-2.5 font-medium">Serial</th>
                        <th className="px-3 py-2.5 font-medium">SoH %</th>
                        <th className="px-3 py-2.5 font-medium">Band</th>
                        <th className="px-3 py-2.5 font-medium">Temp / Res.</th>
                        <th className="px-3 py-2.5 font-medium">Federal Class</th>
                        <th className="px-3 py-2.5 font-medium">Dest Class ({run.report.pilot.destination})</th>
                        <th className="px-3 py-2.5 font-medium">ZK</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 font-mono">
                      {run.batteries.slice(0, 50).map((b, idx) => (
                        <tr
                          key={b.serial}
                          onClick={() => {
                            setSelectedBatteryIdx(idx);
                            setActiveTab('zk');
                          }}
                          className="cursor-pointer hover:bg-slate-800/50"
                        >
                          <td className="px-3 py-2 text-white">{b.serial}</td>
                          <td className="px-3 py-2 text-slate-200">
                            {b.soh.capacity_pct.toFixed(1)}%
                            {b.soh.is_eol && (
                              <span className="ml-1.5 text-[10px] text-amber-400">EOL</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-slate-200">
                            {b.summary.capacity_band}
                          </td>
                          <td className="px-3 py-2 text-slate-400">
                            {b.soh.max_temp_c.toFixed(0)}°C / {b.soh.resistance_factor.toFixed(2)}×
                          </td>
                          <td className="px-3 py-2 text-slate-200">
                            {b.classification.federal_class_label}
                          </td>
                          <td className="px-3 py-2 text-slate-200">
                            {b.classification.dest_state_class_label}
                            {b.classification.origin_state_class !==
                              b.classification.dest_state_class && (
                              <span className="ml-1.5 text-[10px] text-amber-400">
                                stricter
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-emerald-400">
                            {b.zk_proof.verified ? 'VERIFIED' : 'PENDING'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {run.batteries.length > 50 && (
                    <div className="border-t border-slate-800 px-3 py-2 text-xs text-slate-400">
                      Showing first 50 of {run.batteries.length} batteries.
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                  <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                    Pilot CLI Output
                  </h2>
                  <pre className="max-h-72 overflow-auto rounded bg-slate-950 p-3 font-mono text-xs leading-relaxed text-emerald-200">
                    {run.console_output.join('\n')}
                  </pre>
                </div>
              </div>
            )}

            {activeTab === 'ledger' && run && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Permissioned Ledger Integrity ({run.ledger.network_id})
                    </h2>
                    <p className="text-xs text-slate-400">
                      Shipper PK: <span className="font-mono text-slate-300">{shortHash(run.shipper_public_key, 24)}</span>
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={() => handleVerify(false)}
                      className="rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      Verify Ledger Integrity
                    </button>
                    <button
                      type="button"
                      disabled={verifying}
                      onClick={() => handleVerify(true)}
                      className="rounded border border-amber-500/50 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
                    >
                      Simulate Custody Tamper
                    </button>
                  </div>
                </div>

                {verifyResult && (
                  <div
                    className={`rounded-lg border px-4 py-3 text-xs font-mono ${
                      verifyResult.simulate_tamper
                        ? 'border-amber-500/50 bg-amber-500/10 text-amber-200'
                        : verifyResult.verified
                          ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200'
                          : 'border-red-500/50 bg-red-500/10 text-red-200'
                    }`}
                  >
                    {verifyResult.simulate_tamper ? (
                      <div>
                        Tamper Test: Changed to_party from &quot;{verifyResult.original_to_party}&quot; to &quot;{verifyResult.tampered_to_party}&quot; →{' '}
                        {verifyResult.verified ? 'Passed (unexpected)' : `REJECTED (${verifyResult.error})`}
                      </div>
                    ) : (
                      <div>
                        {verifyResult.verified ? 'VERIFIED' : 'FAILED'}: {verifyResult.message || verifyResult.error}
                        {verifyResult.latest_hash && (
                          <div className="mt-1 text-slate-300">
                            Latest hash: {verifyResult.latest_hash}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-4">
                  {run.ledger.chain.map((block) => (
                    <div
                      key={block.height}
                      className="rounded-lg border border-slate-800 bg-slate-900/60 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                        <div className="font-mono text-sm font-semibold text-white">
                          Block #{block.height}{' '}
                          {block.height === 0 && (
                            <span className="ml-1 text-xs font-normal text-slate-400">
                              (Genesis)
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {block.entries.length} entries · {new Date(block.timestamp).toLocaleString()}
                        </div>
                      </div>
                      <div className="mt-2 grid gap-1 font-mono text-xs text-slate-300">
                        <div>
                          <span className="text-slate-500">Block Hash: </span>
                          {block.hash}
                        </div>
                        <div>
                          <span className="text-slate-500">Prev Hash:  </span>
                          {block.previous_block_hash}
                        </div>
                        <div>
                          <span className="text-slate-500">Merkle Root:</span> {block.merkle_root}
                        </div>
                      </div>

                      {block.entries.length > 0 && (
                        <div className="mt-3 space-y-2 border-t border-slate-800/80 pt-3">
                          {block.entries.slice(0, 25).map((entry) => (
                            <div
                              key={entry.index}
                              className="rounded border border-slate-800 bg-slate-950/70 p-2.5 font-mono text-xs"
                            >
                              <div className="flex flex-wrap justify-between gap-2">
                                <span className="text-emerald-400">
                                  #{entry.index} · {entry.entry_type.type}
                                </span>
                                <span className="text-slate-500">
                                  hash {shortHash(entry.hash, 16)}
                                </span>
                              </div>
                              <div className="mt-1 text-slate-400">
                                data_hash: {shortHash(entry.data_hash, 24)} · prev: {shortHash(entry.previous_hash, 24)}
                              </div>
                            </div>
                          ))}
                          {block.entries.length > 25 && (
                            <div className="text-xs text-slate-400">
                              Showing first 25 of {block.entries.length} entries.
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'zk' && (
              <div className="space-y-6">
                {inspectedBattery && (
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-white">
                        ZK Proof Inspector (Pilot Battery)
                      </h2>
                      <select
                        value={selectedBatteryIdx}
                        onChange={(e) => setSelectedBatteryIdx(Number(e.target.value))}
                        className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-mono text-white"
                      >
                        {run?.batteries.slice(0, 100).map((b, i) => (
                          <option key={b.serial} value={i}>
                            {b.serial}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded border border-slate-800 bg-slate-950 p-3">
                        <div className="mb-2 text-xs font-semibold text-amber-400">
                          Private Inputs (Kept Off-Chain)
                        </div>
                        <dl className="space-y-1 font-mono text-xs">
                          <div className="flex justify-between">
                            <dt className="text-slate-400">capacity_pct</dt>
                            <dd>{inspectedBattery.soh.capacity_pct.toFixed(2)}%</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-slate-400">resistance_factor</dt>
                            <dd>{inspectedBattery.soh.resistance_factor.toFixed(3)}</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-slate-400">max_temp_c</dt>
                            <dd>{inspectedBattery.soh.max_temp_c.toFixed(1)} °C</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-slate-400">cycle_count</dt>
                            <dd>{inspectedBattery.soh.cycle_count}</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-slate-400">min_voltage</dt>
                            <dd>{inspectedBattery.soh.min_voltage.toFixed(2)} V</dd>
                          </div>
                        </dl>
                      </div>
                      <div className="rounded border border-emerald-500/30 bg-slate-950 p-3">
                        <div className="mb-2 text-xs font-semibold text-emerald-400">
                          Public Inputs &amp; Proof ({inspectedBattery.zk_proof.circuit})
                        </div>
                        <dl className="space-y-1 font-mono text-xs">
                          <div className="flex justify-between">
                            <dt className="text-slate-400">capacity_band</dt>
                            <dd>{inspectedBattery.zk_proof.public_inputs.capacity_band}</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-slate-400">is_hazardous</dt>
                            <dd>{String(inspectedBattery.zk_proof.public_inputs.is_hazardous)}</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-slate-400">is_eol</dt>
                            <dd>{String(inspectedBattery.zk_proof.public_inputs.is_eol)}</dd>
                          </div>
                          <div className="pt-1">
                            <dt className="text-slate-400">battery_commitment</dt>
                            <dd className="break-all text-slate-200">
                              {inspectedBattery.zk_proof.commitment}
                            </dd>
                          </div>
                          <div className="pt-1">
                            <dt className="text-slate-400">proof_bytes (hex)</dt>
                            <dd className="break-all text-emerald-300">
                              {inspectedBattery.zk_proof.proof_hex}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </div>
                )}

                <form
                  onSubmit={handleRunSingleClassify}
                  className="rounded-lg border border-slate-800 bg-slate-900/60 p-4"
                >
                  <h2 className="mb-3 text-sm font-semibold text-white">
                    Single-Battery Telematics &amp; Classification Simulator
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <input
                      type="text"
                      value={singleSerial}
                      onChange={(e) => setSingleSerial(e.target.value)}
                      placeholder="Serial"
                      className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={singleBaseCap}
                      onChange={(e) => setSingleBaseCap(Number(e.target.value))}
                      placeholder="Base capacity %"
                      className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white"
                    />
                    <input
                      type="text"
                      value={singleSalt}
                      onChange={(e) => setSingleSalt(e.target.value)}
                      placeholder="Private salt"
                      className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                    >
                      Simulate &amp; Prove
                    </button>
                  </div>
                  {customClassify && (
                    <pre className="mt-3 overflow-auto rounded bg-slate-950 p-3 font-mono text-xs text-slate-200">
                      {JSON.stringify(customClassify, null, 2)}
                    </pre>
                  )}
                </form>

                {info && (
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                    <h2 className="mb-2 text-sm font-semibold text-white">
                      Circom Circuit Template (soh_range.circom)
                    </h2>
                    <pre className="max-h-96 overflow-auto rounded bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-300">
                      {info.circom_template}
                    </pre>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'report' && run && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">
                    demo_report.json
                  </h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleCopyReport}
                      className="rounded border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-200 hover:bg-slate-700"
                    >
                      {copied ? 'Copied' : 'Copy JSON'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadReport}
                      className="rounded bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                    >
                      Download
                    </button>
                  </div>
                </div>
                <pre className="overflow-auto rounded bg-slate-950 p-4 font-mono text-xs text-emerald-200">
                  {JSON.stringify(run.report, null, 2)}
                </pre>
              </div>
            )}

            {activeTab === 'tests' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Integration Test Suite (ported from tests/integration.rs)
                    </h2>
                    <p className="text-xs text-slate-400">
                      Executes all 8 validation, custody tamper, ZK proof, classification, manifest, and ledger integrity tests.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={runningTests}
                    onClick={handleRunTests}
                    className="rounded bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {runningTests ? 'Running...' : 'Run All Tests'}
                  </button>
                </div>

                {testResults && (
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                    <div className="mb-3 font-mono text-xs text-slate-300">
                      Result:{' '}
                      <span className="text-emerald-400">
                        {testResults.passed} passed
                      </span>
                      ,{' '}
                      <span
                        className={
                          testResults.failed > 0 ? 'text-red-400' : 'text-slate-400'
                        }
                      >
                        {testResults.failed} failed
                      </span>{' '}
                      ({testResults.total} total)
                    </div>
                    <div className="divide-y divide-slate-800">
                      {testResults.results.map((r) => (
                        <div
                          key={r.name}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                        >
                          <div>
                            <span
                              className={`mr-2 font-mono font-semibold ${
                                r.passed ? 'text-emerald-400' : 'text-red-400'
                              }`}
                            >
                              {r.passed ? 'PASS' : 'FAIL'}
                            </span>
                            <span className="font-mono text-white">{r.name}</span>
                            <div className="mt-0.5 text-slate-400">{r.detail}</div>
                          </div>
                          <span className="font-mono text-slate-500">
                            {r.duration_ms.toFixed(2)} ms
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'info' && info && (
              <div className="space-y-6">
                <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                  <h2 className="text-sm font-semibold text-white">Overview</h2>
                  <p className="mt-2 text-sm text-slate-300">{info.description}</p>
                  <ul className="mt-3 list-inside list-disc space-y-1 text-xs text-slate-400">
                    {info.prototype_scope.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/60">
                  <table className="min-w-full divide-y divide-slate-800 text-left text-xs">
                    <thead className="bg-slate-900 text-slate-400">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Production Target</th>
                        <th className="px-4 py-2.5 font-medium">Prototype Implementation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 text-slate-200">
                      {info.technology_mapping.map((row) => (
                        <tr key={row.production_target}>
                          <td className="px-4 py-2.5 font-medium text-white">
                            {row.production_target}
                          </td>
                          <td className="px-4 py-2.5 text-slate-300">
                            {row.prototype_implementation}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
