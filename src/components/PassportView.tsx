import { useEffect, useState } from 'react';
import {
  shortHash,
  type DigitalBatteryPassportResponse,
  type InfoResponse,
  type PassportRole,
  type PilotRun,
} from '../types.ts';
import { ProofsView } from './ProofsView.tsx';

interface PassportViewProps {
  info: InfoResponse;
  run: PilotRun;
  selectedBatteryIdx: number;
  onSelectBatteryIdx: (idx: number) => void;
  onLedgerUpdated?: () => Promise<void>;
}

const ROLES: Array<{ id: PassportRole; label: string }> = [
  { id: 'regulator', label: 'Regulator' },
  { id: 'oem', label: 'OEM' },
  { id: 'recycler', label: 'Recycler' },
  { id: 'carrier', label: 'Carrier' },
  { id: 'public', label: 'Public' },
];

type SubTab = 'passport' | 'zk';

export function PassportView({
  info,
  run,
  selectedBatteryIdx,
  onSelectBatteryIdx,
  onLedgerUpdated,
}: PassportViewProps) {
  const [subTab, setSubTab] = useState<SubTab>('passport');
  const [role, setRole] = useState<PassportRole>('regulator');
  const [passport, setPassport] = useState<DigitalBatteryPassportResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextParty, setNextParty] = useState('Apex EV Recycling NV');
  const [transferring, setTransferring] = useState(false);
  const [transferNote, setTransferNote] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const safeIdx = Math.min(selectedBatteryIdx, Math.max(0, run.batteries.length - 1));
  const serial = run.batteries[safeIdx]?.serial;

  useEffect(() => {
    if (!serial) return;
    let active = true;
    setLoading(true);
    setError(null);
    fetch(`/api/passports/${encodeURIComponent(serial)}?role=${role}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load passport');
        return data as DigitalBatteryPassportResponse;
      })
      .then((data) => {
        if (active) setPassport(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load passport');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [serial, role, run.id, reloadTick]);

  async function handleCustodyTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!serial || !nextParty.trim()) return;
    setTransferring(true);
    setError(null);
    setTransferNote(null);
    try {
      const res = await fetch('/api/custody/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serial, to_party: nextParty.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Custody transfer failed');
      setTransferNote(
        `Signed handoff ${data.from_party} → ${data.to_party} committed to block #${data.block_height} (${data.total_hops} total hops).`
      );
      setReloadTick((t) => t + 1);
      if (onLedgerUpdated) await onLedgerUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record custody handoff');
    } finally {
      setTransferring(false);
    }
  }

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#252F3D]/80 pb-6">
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] tracking-[0.2em] text-[#C8A96B]">
            Digital Identity
          </div>
          <h1 className="font-heading text-3xl font-medium tracking-tight text-[#F4F3EF] sm:text-4xl">
            Digital Battery Passport &amp; ZK Proofs
          </h1>
          <p className="max-w-2xl text-sm text-[#929CAB]">
            Role-scoped battery identity, explainable intelligence, compliance screening, recycling grading, and cryptographic proof inspection.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-[10px] border border-[#252F3D] bg-[#080F1D] p-1">
          <button
            type="button"
            onClick={() => setSubTab('passport')}
            className={`whitespace-nowrap rounded-[8px] px-3.5 py-1.5 font-nav text-xs font-medium transition-colors ${
              subTab === 'passport'
                ? 'border border-[#252F3D] bg-[#101827] text-[#F4F3EF]'
                : 'text-[#929CAB] hover:text-[#D9E0E8]'
            }`}
          >
            Passport &amp; Compliance
          </button>
          <button
            type="button"
            onClick={() => setSubTab('zk')}
            className={`whitespace-nowrap rounded-[8px] px-3.5 py-1.5 font-nav text-xs font-medium transition-colors ${
              subTab === 'zk'
                ? 'border border-[#252F3D] bg-[#101827] text-[#F4F3EF]'
                : 'text-[#929CAB] hover:text-[#D9E0E8]'
            }`}
          >
            ZK &amp; Telemetry
          </button>
        </div>
      </div>

      {subTab === 'zk' ? (
        <ProofsView
          info={info}
          run={run}
          selectedBatteryIdx={selectedBatteryIdx}
          onSelectBatteryIdx={onSelectBatteryIdx}
        />
      ) : (
        <div className="space-y-8">
          {/* Selector & Role Bar */}
          <div className="cd-panel flex flex-wrap items-center justify-between gap-4 p-4">
            <label className="flex items-center gap-2.5 text-xs text-[#929CAB]">
              Battery Serial
              <select
                value={safeIdx}
                onChange={(e) => onSelectBatteryIdx(Number(e.target.value))}
                className="rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-1.5 font-mono text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
              >
                {run.batteries.slice(0, 150).map((b, i) => (
                  <option key={b.serial} value={i}>
                    {b.serial}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[#929CAB]">
              <span>View as role:</span>
              <div className="flex flex-wrap items-center gap-1 rounded-[10px] border border-[#252F3D] bg-[#030509] p-1">
                {ROLES.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRole(r.id)}
                    className={`whitespace-nowrap rounded-[8px] px-3 py-1 text-xs font-medium transition-colors ${
                      role === r.id
                        ? 'bg-[#C8A96B] text-[#030509]'
                        : 'text-[#D9E0E8] hover:bg-[#101827]'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-[12px] border border-[#D16B74]/45 bg-[#D16B74]/10 px-4 py-3 text-sm text-[#F2CFD3]">
              {error}
            </div>
          )}

          {loading || !passport ? (
            <div className="h-64 animate-pulse rounded-[14px] bg-[#101827]" />
          ) : (
            <div className="space-y-8">
              {/* Identity + QR Verification Matrix */}
              <section className="grid gap-6 lg:grid-cols-12">
                <div className="cd-panel space-y-5 p-6 lg:col-span-8">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#252F3D] pb-4">
                    <div>
                      <div className="font-mono text-xs text-[#C8A96B]">
                        {passport.passport_id} · Schema {passport.schema_version}
                      </div>
                      <h2 className="mt-1 font-heading text-3xl font-medium text-[#F4F3EF]">
                        {passport.battery_id}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#929CAB]">
                        {passport.identity.chemistry_name} · {passport.identity.nominal_capacity_kwh} kWh ·{' '}
                        {passport.identity.origin_state} → {passport.identity.destination_state}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <div className="font-mono text-[#54B38A]">
                        {passport.verification.signature_algorithm.toUpperCase()} Verified
                      </div>
                      <div className="mt-0.5 text-[#929CAB]">
                        Merkle proof:{' '}
                        <span
                          className={
                            passport.verification.merkle_proof_verified
                              ? 'text-[#54B38A]'
                              : 'text-[#C8A96B]'
                          }
                        >
                          {passport.verification.merkle_proof_verified
                            ? `Verified (Block ${passport.verification.merkle_block_height})`
                            : 'Unavailable'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-5 text-xs sm:grid-cols-2">
                    <div>
                      <div className="text-[#929CAB]">Manufacturer / Shipper</div>
                      <div className="mt-1 font-medium text-[#F4F3EF]">
                        {passport.identity.manufacturer}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#929CAB]">ZK Proof Status (Honest Disclosure)</div>
                      <div className="mt-1 font-mono text-[#C8A96B]">
                        {passport.verification.is_real_snark
                          ? 'Compiled Groth16 SNARK Verified'
                          : 'Simulated SHA-256 Commitment (Not Real SNARK)'}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[#929CAB]">Signer Public Key (Ed25519)</div>
                      <div className="mt-1 truncate font-mono text-[#D9E0E8]">
                        {shortHash(passport.verification.signer_public_key, 28)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[#929CAB]">Block Merkle Root</div>
                      <div className="mt-1 truncate font-mono text-[#D9E0E8]">
                        {shortHash(passport.verification.merkle_root, 28)}
                      </div>
                    </div>
                  </div>

                  {passport.redacted_fields.length > 0 && (
                    <div className="rounded-[10px] border border-[#C8A96B]/35 bg-[#C8A96B]/10 px-4 py-3 text-xs text-[#F4F3EF]">
                      Privacy redaction active for role <strong>{passport.access_role}</strong>:{' '}
                      {passport.redacted_fields.join(', ')}.
                    </div>
                  )}
                </div>

                {/* Eternal Ivory Verification Matrix Card */}
                <div className="flex flex-col items-center justify-between gap-4 rounded-[14px] bg-[#F4F3EF] p-6 text-center text-[#030509] lg:col-span-4">
                  <div className="font-mono text-[11px] tracking-[0.16em] text-[#465162]">
                    Passport Verification Matrix
                  </div>
                  <svg
                    viewBox={`0 0 ${passport.qr_matrix.length} ${passport.qr_matrix.length}`}
                    className="h-40 w-40 rounded bg-[#F4F3EF] p-1"
                    role="img"
                    aria-label={`Verification matrix for passport ${passport.passport_id}`}
                  >
                    {passport.qr_matrix.map((row, r) =>
                      row.map((cell, c) =>
                        cell ? (
                          <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#030509" />
                        ) : null
                      )
                    )}
                  </svg>
                  <div className="w-full break-all font-mono text-[10px] text-[#465162]">
                    {passport.qr_payload}
                  </div>
                </div>
              </section>

              {/* Intelligence & Recycling */}
              <section className="grid gap-6 lg:grid-cols-2">
                <div className="cd-panel space-y-4 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252F3D] pb-3">
                    <h3 className="font-heading text-xl font-medium text-[#F4F3EF]">
                      Battery Intelligence &amp; Risk Assessment
                    </h3>
                    <span className="font-mono text-xs text-[#929CAB]">
                      Risk: {passport.intelligence.risk_level} · Confidence: {passport.intelligence.confidence}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-[#D9E0E8]">
                    {passport.intelligence.recommendation}
                  </p>

                  {passport.health_summary.exact_metrics && (
                    <div className="grid grid-cols-2 gap-4 font-mono text-xs tabular-nums sm:grid-cols-4">
                      <div>
                        <div className="font-sans text-[11px] text-[#929CAB]">Health Score</div>
                        <div className="mt-0.5 text-base font-medium text-[#F4F3EF]">
                          {passport.intelligence.health_score}/100
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[11px] text-[#929CAB]">Est. SoC</div>
                        <div className="mt-0.5 text-base font-medium text-[#F4F3EF]">
                          {passport.intelligence.estimated_soc_pct}%
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[11px] text-[#929CAB]">Est. RUL</div>
                        <div className="mt-0.5 text-base font-medium text-[#F4F3EF]">
                          {passport.intelligence.estimated_rul_months} mo
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[11px] text-[#929CAB]">Cycles Left</div>
                        <div className="mt-0.5 text-base font-medium text-[#F4F3EF]">
                          {passport.intelligence.estimated_rul_cycles}
                        </div>
                      </div>
                    </div>
                  )}

                  {passport.intelligence.degradation_forecast_12m && (
                    <div className="space-y-2 border-t border-[#252F3D]/80 pt-4">
                      <div className="text-xs text-[#929CAB]">12-Month Projected SoH Decay</div>
                      <div className="flex items-end gap-3 pt-1 font-mono text-xs tabular-nums">
                        {passport.intelligence.degradation_forecast_12m.map((pt) => (
                          <div key={pt.month} className="flex-1 text-center">
                            <div className="mb-1 text-[#D9E0E8]">{pt.projected_soh_pct}%</div>
                            <div
                              className="mx-auto w-full rounded-sm bg-gradient-to-t from-[#315D91] to-[#C8A96B]/85"
                              style={{ height: `${Math.max(8, pt.projected_soh_pct * 0.45)}px` }}
                            />
                            <div className="mt-1 text-[10px] text-[#929CAB]">+{pt.month}m</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {passport.intelligence.anomalies && passport.intelligence.anomalies.length > 0 && (
                    <ul className="list-inside list-disc space-y-1 text-xs text-[#C8A96B]">
                      {passport.intelligence.anomalies.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  )}

                  <p className="border-t border-[#252F3D]/80 pt-3 text-xs text-[#929CAB]">
                    {passport.intelligence.limitations}
                  </p>
                </div>

                <div className="cd-panel space-y-4 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252F3D] pb-3">
                    <h3 className="font-heading text-xl font-medium text-[#F4F3EF]">
                      Second-Life &amp; Material Recovery
                    </h3>
                    <span className="font-mono text-xs text-[#C8A96B]">
                      {passport.recycling.certificate_id}
                    </span>
                  </div>

                  <div>
                    <div className="font-heading text-lg font-medium text-[#F4F3EF]">
                      {passport.recycling.grade}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#929CAB]">
                      {passport.recycling.recommended_pathway}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-3 border-y border-[#252F3D]/80 py-3.5 font-mono text-xs tabular-nums">
                    <div>
                      <div className="font-sans text-[11px] text-[#929CAB]">Reuse Eligible</div>
                      <div
                        className={`mt-0.5 font-sans font-medium ${
                          passport.recycling.reuse_eligible ? 'text-[#54B38A]' : 'text-[#C8A96B]'
                        }`}
                      >
                        {passport.recycling.reuse_eligible ? 'Yes' : 'Recycle Only'}
                      </div>
                    </div>
                    <div>
                      <div className="font-sans text-[11px] text-[#929CAB]">Est. Pack Mass</div>
                      <div className="mt-0.5 text-[#F4F3EF]">
                        {passport.recycling.estimated_pack_mass_kg} kg
                      </div>
                    </div>
                    <div>
                      <div className="font-sans text-[11px] text-[#929CAB]">Recovery Rate</div>
                      <div className="mt-0.5 text-[#F4F3EF]">
                        {passport.recycling.recovery_efficiency_pct}%
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-xs text-[#929CAB]">
                      Estimated recoverable materials (kg)
                    </div>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 font-mono text-xs tabular-nums sm:grid-cols-3">
                      {Object.entries(passport.recycling.recoverable_materials_kg).map(
                        ([mat, kg]) => (
                          <div key={mat} className="flex justify-between">
                            <span className="font-sans text-[#929CAB]">{mat}</span>
                            <span className="text-[#F4F3EF]">{kg} kg</span>
                          </div>
                        )
                      )}
                    </div>
                  </div>

                  <p className="border-t border-[#252F3D]/80 pt-3 text-xs text-[#929CAB]">
                    {passport.recycling.circularity_note}
                  </p>
                </div>
              </section>

              {/* Compliance Rules Evaluation */}
              <section className="cd-panel overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252F3D] px-6 py-4">
                  <h3 className="font-heading text-xl font-medium text-[#F4F3EF]">
                    Compliance Rules Evaluation ({passport.compliance.rules_version})
                  </h3>
                  <span className="text-xs text-[#929CAB]">
                    Requires legal/regulatory validation before dispatch
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-[#252F3D]/80 text-left text-xs">
                    <thead className="bg-[#080F1D] font-mono text-[11px] tracking-[0.1em] text-[#929CAB]">
                      <tr>
                        <th className="px-6 py-3 font-medium">Framework</th>
                        <th className="px-6 py-3 font-medium">Jurisdiction</th>
                        <th className="px-6 py-3 font-medium">Status</th>
                        <th className="px-6 py-3 font-medium">Finding</th>
                        <th className="px-6 py-3 font-medium">Reference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#252F3D]/60">
                      {passport.compliance.evaluations.map((ev) => (
                        <tr key={ev.rule_id} className="transition-colors hover:bg-[#162033]/50">
                          <td className="whitespace-nowrap px-6 py-3 font-medium text-[#F4F3EF]">
                            {ev.framework}
                          </td>
                          <td className="whitespace-nowrap px-6 py-3 font-mono text-[#D9E0E8]">
                            {ev.jurisdiction}
                          </td>
                          <td
                            className={`whitespace-nowrap px-6 py-3 font-medium ${
                              ev.status === 'Pass'
                                ? 'text-[#54B38A]'
                                : ev.status === 'Action Required'
                                  ? 'text-[#C8A96B]'
                                  : 'text-[#D9E0E8]'
                            }`}
                          >
                            {ev.status}
                          </td>
                          <td className="px-6 py-3 text-[#D9E0E8]">{ev.finding}</td>
                          <td className="whitespace-nowrap px-6 py-3 font-mono text-[#929CAB]">
                            {ev.source_reference}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="border-t border-[#252F3D]/80 px-6 py-3 text-xs text-[#929CAB]">
                  {passport.compliance.disclaimer}
                </div>
              </section>

              {/* Multi-Hop Chain-of-Custody History & Handoff */}
              <section className="cd-panel overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252F3D] px-6 py-4">
                  <div>
                    <h3 className="font-heading text-xl font-medium text-[#F4F3EF]">
                      Chain-of-Custody History ({passport.custody_history.length}{' '}
                      {passport.custody_history.length === 1 ? 'hop' : 'hops'})
                    </h3>
                    <p className="mt-0.5 text-xs text-[#929CAB]">
                      Each handoff chains onto the previous proof hash, signs with Ed25519, and commits a Merkle-rooted block.
                    </p>
                  </div>
                  <form onSubmit={handleCustodyTransfer} className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={nextParty}
                      onChange={(e) => setNextParty(e.target.value)}
                      placeholder="Next custodian (e.g. Recycler)"
                      aria-label="Next custodian name"
                      className="rounded-[10px] border border-[#252F3D] bg-[#030509] px-3.5 py-2 text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none sm:w-56"
                    />
                    <button
                      type="submit"
                      disabled={transferring}
                      className="cd-btn-gold whitespace-nowrap px-4 py-2 font-nav text-xs font-medium disabled:opacity-60"
                    >
                      {transferring ? 'Signing…' : 'Record Handoff'}
                    </button>
                  </form>
                </div>

                {transferNote && (
                  <div className="border-b border-[#54B38A]/35 bg-[#54B38A]/10 px-6 py-3 text-xs text-[#E5F6EE]">
                    {transferNote}
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-[#252F3D]/80 text-left text-xs">
                    <thead className="bg-[#080F1D] font-mono text-[11px] tracking-[0.1em] text-[#929CAB]">
                      <tr>
                        <th className="px-6 py-3 font-medium">Event</th>
                        <th className="px-6 py-3 font-medium">From</th>
                        <th className="px-6 py-3 font-medium">To</th>
                        <th className="px-6 py-3 font-medium">Timestamp</th>
                        <th className="px-6 py-3 font-medium">Proof Hash</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#252F3D]/60">
                      {passport.custody_history.map((hop, idx) => (
                        <tr key={`${hop.proof_hash}-${idx}`} className="transition-colors hover:bg-[#162033]/50">
                          <td className="whitespace-nowrap px-6 py-3 font-medium text-[#F4F3EF]">
                            {hop.event}
                          </td>
                          <td className="px-6 py-3 text-[#D9E0E8]">{hop.from_party}</td>
                          <td className="px-6 py-3 text-[#F4F3EF]">{hop.to_party}</td>
                          <td className="whitespace-nowrap px-6 py-3 font-mono text-[#929CAB]">
                            {new Date(hop.timestamp).toLocaleString()}
                          </td>
                          <td className="whitespace-nowrap px-6 py-3 font-mono text-[#C8A96B]">
                            {shortHash(hop.proof_hash, 18)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
