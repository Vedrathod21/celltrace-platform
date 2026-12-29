import React, { useMemo, useState } from 'react';
import type { PilotRun } from '../types.ts';

interface PilotViewProps {
  run: PilotRun;
  runningDemo: boolean;
  onRunDemo: (params: {
    batteries: number;
    origin: string;
    destination: string;
    shipper: string;
    carrier: string;
  }) => Promise<void>;
  onInspectBattery: (idx: number) => void;
}

const US_STATES = ['TX', 'CA', 'NY', 'NV', 'AZ', 'MI', 'OH', 'GA', 'WA', 'IL', 'FL', 'CO'];
type BatteryFilter = 'all' | 'hazardous' | 'eol' | 'stricter';

export function PilotView({
  run,
  runningDemo,
  onRunDemo,
  onInspectBattery,
}: PilotViewProps) {
  const [batteries, setBatteries] = useState(run.report.pilot.batteries);
  const [origin, setOrigin] = useState(run.report.pilot.origin);
  const [destination, setDestination] = useState(run.report.pilot.destination);
  const [shipper, setShipper] = useState(run.shipper);
  const [carrier, setCarrier] = useState(run.carrier);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<BatteryFilter>('all');
  const [showCli, setShowCli] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [copied, setCopied] = useState(false);
  const [page, setPage] = useState(0);
  const pageSize = 25;

  const filteredBatteries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return run.batteries
      .map((b, originalIndex) => ({ b, originalIndex }))
      .filter(({ b }) => {
        if (q && !b.serial.toLowerCase().includes(q)) return false;
        if (filter === 'hazardous' && !b.summary.is_hazardous) return false;
        if (filter === 'eol' && !b.summary.is_eol) return false;
        if (
          filter === 'stricter' &&
          b.classification.origin_state_class === b.classification.dest_state_class
        ) {
          return false;
        }
        return true;
      });
  }, [run.batteries, search, filter]);

  const totalPages = Math.max(1, Math.ceil(filteredBatteries.length / pageSize));
  const clampedPage = Math.min(page, totalPages - 1);
  const pageSlice = filteredBatteries.slice(
    clampedPage * pageSize,
    clampedPage * pageSize + pageSize
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(0);
    await onRunDemo({ batteries, origin, destination, shipper, carrier });
  }

  async function handlePreset(count: number) {
    setBatteries(count);
    setPage(0);
    await onRunDemo({
      batteries: count,
      origin,
      destination,
      shipper,
      carrier,
    });
  }

  function handleCopyReport() {
    navigator.clipboard.writeText(JSON.stringify(run.report, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function handleDownloadReport() {
    const blob = new Blob([JSON.stringify(run.report, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `celltrace-${run.report.pilot.manifest_id.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const bandOrder: Array<{ key: string; label: string; color: string }> = [
    { key: 'High', label: 'High (>=80%)', color: '#D9E0E8' },
    { key: 'Medium', label: 'Medium (60–79%)', color: '#315D91' },
    { key: 'Low', label: 'Low (40–59%)', color: '#C8A96B' },
    { key: 'Critical', label: 'Critical (<40%)', color: '#D16B74' },
  ];

  const totalUnits = Math.max(1, run.report.pilot.batteries);
  const hazardRows = Object.keys({
    ...run.summary_stats.federal_class_counts,
    ...run.summary_stats.dest_class_counts,
  });

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#252F3D]/80 pb-6">
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] tracking-[0.2em] text-[#C8A96B]">
            Operations Console
          </div>
          <h1 className="font-heading text-3xl font-medium tracking-tight text-[#F4F3EF] sm:text-4xl">
            Interstate Transport Pilot
          </h1>
          <p className="max-w-2xl text-sm text-[#929CAB]">
            Simulate BMS telematics ingestion, custody signing, zero-knowledge proofs, and federal versus destination-state classification.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyReport}
            className="cd-btn-platinum shrink-0 whitespace-nowrap px-3.5 py-2 font-nav text-xs font-medium"
          >
            {copied ? 'Copied JSON' : 'Copy Report'}
          </button>
          <button
            type="button"
            onClick={handleDownloadReport}
            className="cd-btn-platinum shrink-0 whitespace-nowrap px-3.5 py-2 font-nav text-xs font-medium"
          >
            Download JSON
          </button>
        </div>
      </div>

      {/* Control Bar */}
      <form onSubmit={handleSubmit} className="cd-panel space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <label className="flex flex-col gap-1.5 text-xs text-[#929CAB]">
            Batteries (1–500)
            <input
              type="number"
              min={1}
              max={500}
              value={batteries}
              onChange={(e) => setBatteries(Number(e.target.value))}
              className="rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-sm tabular-nums text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-[#929CAB]">
            Origin State
            <select
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              className="rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            >
              {US_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-[#929CAB]">
            Destination State
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            >
              {US_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-[#929CAB]">
            Shipper
            <input
              type="text"
              value={shipper}
              onChange={(e) => setShipper(e.target.value)}
              className="rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-[#929CAB]">
            Carrier
            <input
              type="text"
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              className="rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={runningDemo}
              className="cd-btn-gold w-full whitespace-nowrap px-4 py-2 font-nav text-sm font-medium disabled:opacity-60"
            >
              {runningDemo ? 'Running…' : 'Run Pilot'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[#252F3D]/80 pt-3.5 text-xs text-[#929CAB]">
          <span>Quick presets:</span>
          {[5, 25, 100, 500].map((n) => (
            <button
              key={n}
              type="button"
              disabled={runningDemo}
              onClick={() => handlePreset(n)}
              className={`rounded-[8px] px-3 py-1.5 font-mono tabular-nums transition-colors ${
                run.report.pilot.batteries === n
                  ? 'border border-[#C8A96B]/60 bg-[#C8A96B]/15 text-[#F4F3EF]'
                  : 'border border-transparent bg-[#030509] text-[#AAB7C8] hover:border-[#252F3D] hover:text-[#F4F3EF]'
              }`}
            >
              {n === 500 ? '500 batteries (Mission)' : `${n} batteries`}
            </button>
          ))}
        </div>
      </form>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-[#252F3D] bg-[#252F3D] lg:grid-cols-5">
        <div className="bg-[#080F1D] px-5 py-4">
          <div className="font-mono text-[11px] tracking-[0.1em] text-[#929CAB]">Manifest ID</div>
          <div className="mt-1.5 font-mono text-base font-medium tabular-nums text-[#F4F3EF]">
            {run.report.pilot.manifest_id}
          </div>
        </div>
        <div className="bg-[#080F1D] px-5 py-4">
          <div className="font-mono text-[11px] tracking-[0.1em] text-[#929CAB]">Mean SoH</div>
          <div className="mt-1.5 font-mono text-base font-medium tabular-nums text-[#F4F3EF]">
            {run.summary_stats.avg_soh_pct.toFixed(1)}%
          </div>
        </div>
        <div className="bg-[#080F1D] px-5 py-4">
          <div className="font-mono text-[11px] tracking-[0.1em] text-[#929CAB]">Mean Temp / Res.</div>
          <div className="mt-1.5 font-mono text-base font-medium tabular-nums text-[#F4F3EF]">
            {run.summary_stats.avg_temp_c.toFixed(1)} °C · {run.summary_stats.avg_resistance.toFixed(2)}×
          </div>
        </div>
        <div className="bg-[#080F1D] px-5 py-4">
          <div className="font-mono text-[11px] tracking-[0.1em] text-[#929CAB]">
            Stricter Dest ({run.report.pilot.destination})
          </div>
          <div className="mt-1.5 font-mono text-base font-medium tabular-nums text-[#C8A96B]">
            {run.summary_stats.stricter_dest_count} units
          </div>
        </div>
        <div className="bg-[#080F1D] px-5 py-4">
          <div className="font-mono text-[11px] tracking-[0.1em] text-[#929CAB]">Ledger Height / Entries</div>
          <div className="mt-1.5 font-mono text-base font-medium tabular-nums text-[#54B38A]">
            {run.report.ledger.height} / {run.report.ledger.entries}
          </div>
        </div>
      </div>

      {/* Distribution Visuals */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="cd-panel p-6">
          <h2 className="font-heading text-xl font-medium text-[#F4F3EF]">
            Capacity Band Distribution
          </h2>
          <p className="mt-1 text-xs text-[#929CAB]">
            Disclosed zero-knowledge SoH bands across {run.report.pilot.batteries} manifest serials.
          </p>
          <div className="mt-5 space-y-4">
            {bandOrder.map(({ key, label, color }) => {
              const count = run.summary_stats.band_counts[key] ?? 0;
              const pct = (count / totalUnits) * 100;
              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#D9E0E8]">{label}</span>
                    <span className="font-mono tabular-nums text-[#929CAB]">
                      {count} units ({pct.toFixed(1)}%)
                    </span>
                  </div>
                  <svg
                    viewBox="0 0 100 4"
                    preserveAspectRatio="none"
                    className="h-2 w-full overflow-hidden rounded-sm bg-[#030509]"
                    role="img"
                    aria-label={`${label}: ${count} units (${pct.toFixed(1)}%)`}
                  >
                    <rect x="0" y="0" width={pct} height="4" fill={color} />
                  </svg>
                </div>
              );
            })}
          </div>
        </div>

        <div className="cd-panel p-6">
          <h2 className="font-heading text-xl font-medium text-[#F4F3EF]">
            Federal vs. Destination ({run.report.pilot.destination}) Classification
          </h2>
          <p className="mt-1 text-xs text-[#929CAB]">
            Highlights interstate regulatory variance where destination rules reclassify shipments.
          </p>
          <div className="mt-5 space-y-4">
            {hazardRows.map((label) => {
              const fedCount = run.summary_stats.federal_class_counts[label] ?? 0;
              const dstCount = run.summary_stats.dest_class_counts[label] ?? 0;
              const fedPct = (fedCount / totalUnits) * 100;
              const dstPct = (dstCount / totalUnits) * 100;
              return (
                <div key={label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#D9E0E8]">{label}</span>
                    <span className="font-mono tabular-nums text-[#929CAB]">
                      Fed {fedCount} · {run.report.pilot.destination} {dstCount}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <svg
                      viewBox="0 0 100 3"
                      preserveAspectRatio="none"
                      className="h-1.5 w-full overflow-hidden rounded-sm bg-[#030509]"
                    >
                      <rect x="0" y="0" width={fedPct} height="3" fill="#64748b" />
                    </svg>
                    <svg
                      viewBox="0 0 100 3"
                      preserveAspectRatio="none"
                      className="h-1.5 w-full overflow-hidden rounded-sm bg-[#030509]"
                    >
                      <rect
                        x="0"
                        y="0"
                        width={dstPct}
                        height="3"
                        fill={dstCount > fedCount ? '#C8A96B' : '#315D91'}
                      />
                    </svg>
                  </div>
                </div>
              );
            })}
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#929CAB]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-3 bg-[#64748b]" /> Federal DOT
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-3 bg-[#315D91]" /> Destination
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-3 bg-[#C8A96B]" /> Reclassified Stricter
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Manifest Data Grid */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-[10px] border border-[#252F3D] bg-[#080F1D] p-1">
            {(
              [
                { id: 'all', label: `All (${run.batteries.length})` },
                { id: 'hazardous', label: `Hazardous (${run.summary_stats.hazardous_count})` },
                { id: 'eol', label: `EOL (${run.summary_stats.eol_count})` },
                {
                  id: 'stricter',
                  label: `Stricter Dest (${run.summary_stats.stricter_dest_count})`,
                },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => {
                  setFilter(btn.id);
                  setPage(0);
                }}
                className={`whitespace-nowrap rounded-[8px] px-3 py-1.5 text-xs font-medium transition-colors ${
                  filter === btn.id
                    ? 'bg-[#101827] text-[#F4F3EF] border border-[#252F3D]'
                    : 'text-[#929CAB] hover:text-[#D9E0E8]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Filter by serial number…"
            className="w-full rounded-[10px] border border-[#252F3D] bg-[#080F1D] px-3.5 py-2 font-mono text-xs text-[#F4F3EF] placeholder:text-[#929CAB]/70 focus:border-[#C8A96B] focus:outline-none sm:w-64"
          />
        </div>

        <div className="cd-panel overflow-x-auto">
          <table className="min-w-full divide-y divide-[#252F3D] text-left text-xs">
            <thead className="bg-[#080F1D] font-mono text-[11px] tracking-[0.1em] text-[#929CAB]">
              <tr>
                <th className="px-5 py-3.5 font-medium">Battery Serial</th>
                <th className="px-5 py-3.5 text-right font-medium">SoH %</th>
                <th className="px-5 py-3.5 font-medium">Band</th>
                <th className="px-5 py-3.5 text-right font-medium">Temp / Res.</th>
                <th className="px-5 py-3.5 font-medium">Federal Class</th>
                <th className="px-5 py-3.5 font-medium">
                  Dest Class ({run.report.pilot.destination})
                </th>
                <th className="px-5 py-3.5 text-right font-medium">ZK Proof</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#252F3D]/60 font-mono tabular-nums">
              {pageSlice.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center font-sans text-sm text-[#929CAB]">
                    No battery serials match the active filter.
                  </td>
                </tr>
              ) : (
                pageSlice.map(({ b, originalIndex }) => {
                  const stricter =
                    b.classification.origin_state_class !==
                    b.classification.dest_state_class;
                  return (
                    <tr
                      key={b.serial}
                      onClick={() => onInspectBattery(originalIndex)}
                      className="cursor-pointer transition-colors hover:bg-[#162033]/55"
                    >
                      <td className="whitespace-nowrap px-5 py-3 text-[#F4F3EF]">
                        {b.serial}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right text-[#D9E0E8]">
                        {b.soh.capacity_pct.toFixed(1)}%
                        {b.soh.is_eol && (
                          <span className="ml-2 font-sans text-[11px] text-[#C8A96B]">
                            EOL
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-[#D9E0E8]">
                        {b.summary.capacity_band}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right text-[#929CAB]">
                        {b.soh.max_temp_c.toFixed(0)}°C / {b.soh.resistance_factor.toFixed(2)}×
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 font-sans text-[#D9E0E8]">
                        {b.classification.federal_class_label}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 font-sans text-[#D9E0E8]">
                        {b.classification.dest_state_class_label}
                        {stricter && (
                          <span className="ml-2 text-[11px] text-[#C8A96B]">
                            stricter
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right text-[#54B38A]">
                        {b.zk_proof.verified ? 'Verified' : 'Pending'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#252F3D] px-5 py-3 text-xs text-[#929CAB]">
              <span className="font-mono tabular-nums">
                Showing {clampedPage * pageSize + 1}–
                {Math.min((clampedPage + 1) * pageSize, filteredBatteries.length)} of{' '}
                {filteredBatteries.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={clampedPage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="cd-btn-platinum px-3 py-1 disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="font-mono tabular-nums">
                  Page {clampedPage + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={clampedPage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="cd-btn-platinum px-3 py-1 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* CLI & Report Toggles */}
      <div className="flex flex-wrap gap-3 border-t border-[#252F3D]/80 pt-5">
        <button
          type="button"
          onClick={() => setShowCli((v) => !v)}
          className="cd-btn-platinum px-4 py-2 font-nav text-xs font-medium"
        >
          {showCli ? 'Hide Execution Log' : 'Show Execution Log'}
        </button>
        <button
          type="button"
          onClick={() => setShowJson((v) => !v)}
          className="cd-btn-platinum px-4 py-2 font-nav text-xs font-medium"
        >
          {showJson ? 'Hide Report JSON' : 'Show Report JSON'}
        </button>
      </div>

      {showCli && (
        <pre className="max-h-80 overflow-auto rounded-[12px] border border-[#252F3D] bg-[#030509] p-5 font-mono text-xs leading-relaxed text-[#D9E0E8]">
          {run.console_output.join('\n')}
        </pre>
      )}

      {showJson && (
        <pre className="overflow-auto rounded-[12px] border border-[#252F3D] bg-[#030509] p-5 font-mono text-xs leading-relaxed text-[#D9E0E8]">
          {JSON.stringify(run.report, null, 2)}
        </pre>
      )}
    </div>
  );
}
