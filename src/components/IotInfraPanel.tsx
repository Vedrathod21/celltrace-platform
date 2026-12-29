import { useEffect, useState } from 'react';
import {
  shortHash,
  type AdapterCheckResponse,
  type BesuStatusResponse,
  type InfraComponentStatus,
  type IotReadingsSnapshot,
} from '../types.ts';

export function IotInfraPanel() {
  const [snapshot, setSnapshot] = useState<IotReadingsSnapshot | null>(null);
  const [components, setComponents] = useState<InfraComponentStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [serial, setSerial] = useState('BAT-NMC-9001-TX');
  const [deviceId, setDeviceId] = useState('gw-cellular-tx-01');
  const [capacityPct, setCapacityPct] = useState('68.4');
  const [resistanceFactor, setResistanceFactor] = useState('1.32');
  const [cycleCount, setCycleCount] = useState('1140');
  const [maxTempC, setMaxTempC] = useState('39.5');
  const [minVoltage, setMinVoltage] = useState('3.12');
  const [origin, setOrigin] = useState('TX');
  const [destination, setDestination] = useState('CA');
  const [apiKey, setApiKey] = useState('');

  const [groth16Check, setGroth16Check] = useState<AdapterCheckResponse | null>(null);
  const [nitroCheck, setNitroCheck] = useState<AdapterCheckResponse | null>(null);
  const [besuCheck, setBesuCheck] = useState<BesuStatusResponse | null>(null);
  const [checkingAdapter, setCheckingAdapter] = useState<'groth16' | 'nitro' | 'besu' | null>(null);

  async function refresh() {
    setError(null);
    try {
      const [iotRes, infraRes] = await Promise.all([
        fetch('/api/iot/readings'),
        fetch('/api/infra/status'),
      ]);
      if (iotRes.ok) {
        setSnapshot(await iotRes.json());
      }
      if (infraRes.ok) {
        const infraData = await infraRes.json();
        setComponents(infraData.components ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load IoT and infrastructure status');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleIngest(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (apiKey.trim()) {
        headers['x-api-key'] = apiKey.trim();
      }
      const res = await fetch('/api/iot/telemetry', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          serial: serial.trim(),
          device_id: deviceId.trim(),
          capacity_pct: Number(capacityPct),
          resistance_factor: Number(resistanceFactor),
          cycle_count: Number(cycleCount),
          max_temp_c: Number(maxTempC),
          min_voltage: Number(minVoltage),
          origin: origin.trim().toUpperCase(),
          destination: destination.trim().toUpperCase(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Telemetry ingestion rejected');
      }
      setSuccessMsg(
        `Ingested ${data.record.serial} into block #${data.record.ledger_block_height} (${data.record.classification.dest_state_class_label})`
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to ingest BMS frame');
    } finally {
      setSubmitting(false);
    }
  }

  async function runAdapterCheck(kind: 'groth16' | 'nitro' | 'besu') {
    setCheckingAdapter(kind);
    try {
      if (kind === 'groth16') {
        const res = await fetch('/api/zk/verify-groth16', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            verification_key: { protocol: 'groth16', curve: 'bn128' },
            public_signals: ['1', '0', '1'],
            proof: {
              protocol: 'groth16',
              curve: 'bn128',
              pi_a: ['0', '0', '1'],
              pi_b: [['0', '0'], ['0', '0'], ['1', '0']],
              pi_c: ['0', '0', '1'],
            },
          }),
        });
        setGroth16Check(await res.json());
      } else if (kind === 'nitro') {
        const sampleDoc = btoa('celltrace-sample-cose-sign1-envelope-for-boundary-check');
        const res = await fetch('/api/nitro/verify-attestation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            attestation_document_b64: sampleDoc,
            expected_pcr0_hex: 'a'.repeat(96),
          }),
        });
        setNitroCheck(await res.json());
      } else {
        const res = await fetch('/api/besu/status');
        setBesuCheck(await res.json());
      }
    } finally {
      setCheckingAdapter(null);
    }
  }

  const curlExample = `curl -X POST http://localhost:3000/api/iot/telemetry \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: $CELLTRACE_IOT_INGEST_KEY" \\
  -d '{"serial":"BAT-NMC-9001-TX","device_id":"gw-cellular-tx-01","capacity_pct":68.4,"resistance_factor":1.32,"cycle_count":1140,"max_temp_c":39.5,"min_voltage":3.12,"origin":"TX","destination":"CA"}'`;

  return (
    <div className="space-y-8">
      <section className="cd-panel p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#252F3D] pb-4">
          <div>
            <h2 className="font-heading text-2xl font-medium text-[#F4F3EF]">
              Live BMS IoT Ingestion Gateway
            </h2>
            <p className="mt-1 text-xs text-[#929CAB]">
              Send real JSON telemetry frames to{' '}
              <span className="font-mono text-[#D9E0E8]">POST /api/iot/telemetry</span>. Each frame
              is validated, classified, signed with Ed25519, checked for replay nonces, and
              committed to the live in-memory IoT ledger.
            </p>
          </div>
          {snapshot && (
            <div className="text-right font-mono text-xs tabular-nums text-[#929CAB]">
              <div>
                Frames ingested: <span className="text-[#F4F3EF]">{snapshot.total_ingested}</span>
              </div>
              <div>
                Auth key:{' '}
                <span className={snapshot.auth_key_configured ? 'text-[#54B38A]' : 'text-[#C8A96B]'}>
                  {snapshot.auth_key_configured ? 'Enforced' : 'Optional (set env var)'}
                </span>
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleIngest} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1">
            <span className="text-xs text-[#929CAB]">Battery Serial</span>
            <input
              type="text"
              required
              value={serial}
              onChange={(e) => setSerial(e.target.value)}
              className="w-full rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#929CAB]">Gateway Device ID</span>
            <input
              type="text"
              required
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
              className="w-full rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#929CAB]">Capacity SoH (%)</span>
            <input
              type="number"
              step="0.1"
              min="0"
              max="100"
              required
              value={capacityPct}
              onChange={(e) => setCapacityPct(e.target.value)}
              className="w-full rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs tabular-nums text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#929CAB]">Resistance Factor</span>
            <input
              type="number"
              step="0.01"
              min="0.1"
              max="20"
              required
              value={resistanceFactor}
              onChange={(e) => setResistanceFactor(e.target.value)}
              className="w-full rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs tabular-nums text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#929CAB]">Cycle Count</span>
            <input
              type="number"
              min="0"
              max="100000"
              required
              value={cycleCount}
              onChange={(e) => setCycleCount(e.target.value)}
              className="w-full rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs tabular-nums text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#929CAB]">Max Temp (°C)</span>
            <input
              type="number"
              step="0.1"
              min="-50"
              max="150"
              required
              value={maxTempC}
              onChange={(e) => setMaxTempC(e.target.value)}
              className="w-full rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs tabular-nums text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#929CAB]">Min Cell Voltage (V)</span>
            <input
              type="number"
              step="0.01"
              min="0"
              max="10"
              required
              value={minVoltage}
              onChange={(e) => setMinVoltage(e.target.value)}
              className="w-full rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs tabular-nums text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-xs text-[#929CAB]">Origin</span>
              <input
                type="text"
                required
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs uppercase text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#929CAB]">Dest</span>
              <input
                type="text"
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs uppercase text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
              />
            </label>
          </div>
          {snapshot?.auth_key_configured && (
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs text-[#929CAB]">Ingest API Key (x-api-key)</span>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Matches CELLTRACE_IOT_INGEST_KEY"
                className="w-full rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
              />
            </label>
          )}
          <div className="flex items-end sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              disabled={submitting}
              className="cd-btn-gold whitespace-nowrap px-4 py-2 font-nav text-xs font-medium disabled:opacity-60"
            >
              {submitting ? 'Ingesting…' : 'Send BMS Telemetry Frame'}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 rounded-[10px] border border-[#D16B74]/45 bg-[#D16B74]/10 px-4 py-2.5 text-xs text-[#F2CFD3]">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="mt-4 rounded-[10px] border border-[#54B38A]/45 bg-[#54B38A]/10 px-4 py-2.5 text-xs text-[#E5F6EE]">
            {successMsg}
          </div>
        )}

        <div className="mt-5 rounded-[10px] border border-[#252F3D] bg-[#030509] p-4">
          <div className="mb-1.5 text-[11px] font-medium text-[#929CAB]">
            Gateway cURL Example
          </div>
          <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-[#D9E0E8]">
            {curlExample}
          </pre>
        </div>

        {snapshot && snapshot.readings.length > 0 && (
          <div className="mt-5 overflow-x-auto rounded-[10px] border border-[#252F3D]">
            <table className="min-w-full divide-y divide-[#252F3D] text-left text-xs">
              <thead className="bg-[#080F1D] font-mono text-[11px] tracking-[0.1em] text-[#929CAB]">
                <tr>
                  <th className="px-4 py-3 font-medium">Serial</th>
                  <th className="px-4 py-3 font-medium">Device</th>
                  <th className="px-4 py-3 font-medium">SoH</th>
                  <th className="px-4 py-3 font-medium">Risk</th>
                  <th className="px-4 py-3 font-medium">Route &amp; Dest Class</th>
                  <th className="px-4 py-3 font-medium">Block</th>
                  <th className="px-4 py-3 font-medium">Custody Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252F3D]/60 font-mono tabular-nums">
                {snapshot.readings.slice(0, 15).map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-[#162033]/50">
                    <td className="px-4 py-2.5 text-[#F4F3EF]">{r.serial}</td>
                    <td className="px-4 py-2.5 text-[#929CAB]">{r.device_id}</td>
                    <td className="px-4 py-2.5 text-[#D9E0E8]">{r.soh.capacity_pct.toFixed(1)}%</td>
                    <td className="px-4 py-2.5 font-sans text-[#D9E0E8]">{r.intelligence.risk_level}</td>
                    <td className="px-4 py-2.5 font-sans text-[#D9E0E8]">
                      {r.origin}→{r.destination} · {r.classification.dest_state_class_label}
                    </td>
                    <td className="px-4 py-2.5 text-[#C8A96B]">#{r.ledger_block_height}</td>
                    <td className="px-4 py-2.5 text-[#929CAB]">{shortHash(r.custody_hash, 14)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="cd-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252F3D] px-6 py-4">
          <div>
            <h2 className="font-heading text-2xl font-medium text-[#F4F3EF]">
              Infrastructure Readiness &amp; External Verifier Boundaries
            </h2>
            <p className="mt-1 text-xs text-[#929CAB]">
              Clear separation between cryptography live in this runtime and external production
              blueprints stored under <span className="font-mono text-[#D9E0E8]">infra/</span>.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={checkingAdapter !== null}
              onClick={() => runAdapterCheck('groth16')}
              className="cd-btn-platinum whitespace-nowrap px-3.5 py-1.5 font-nav text-xs font-medium disabled:opacity-60"
            >
              {checkingAdapter === 'groth16' ? 'Testing…' : 'Test Groth16 Verifier'}
            </button>
            <button
              type="button"
              disabled={checkingAdapter !== null}
              onClick={() => runAdapterCheck('besu')}
              className="cd-btn-platinum whitespace-nowrap px-3.5 py-1.5 font-nav text-xs font-medium disabled:opacity-60"
            >
              {checkingAdapter === 'besu' ? 'Probing…' : 'Check Besu RPC'}
            </button>
            <button
              type="button"
              disabled={checkingAdapter !== null}
              onClick={() => runAdapterCheck('nitro')}
              className="cd-btn-platinum whitespace-nowrap px-3.5 py-1.5 font-nav text-xs font-medium disabled:opacity-60"
            >
              {checkingAdapter === 'nitro' ? 'Testing…' : 'Test Nitro Boundary'}
            </button>
          </div>
        </div>

        {(groth16Check || nitroCheck || besuCheck) && (
          <div className="grid gap-3 border-b border-[#252F3D] px-6 py-4 sm:grid-cols-2 lg:grid-cols-3">
            {groth16Check && (
              <div className="rounded-[10px] border border-[#C8A96B]/40 bg-[#C8A96B]/10 p-3.5 text-xs text-[#F4F3EF]">
                <div className="font-medium">
                  Groth16 Verifier: {groth16Check.status} (snarkjs={String(Boolean(groth16Check.verifier_installed))}, verified={String(groth16Check.verified)})
                </div>
                <p className="mt-1 text-[#D9E0E8]">{groth16Check.reason}</p>
              </div>
            )}
            {besuCheck && (
              <div
                className={`rounded-[10px] border p-3.5 text-xs ${
                  besuCheck.rpc.reachable
                    ? 'border-[#54B38A]/45 bg-[#54B38A]/10 text-[#E5F6EE]'
                    : 'border-[#C8A96B]/40 bg-[#C8A96B]/10 text-[#F4F3EF]'
                }`}
              >
                <div className="font-medium">
                  Besu RPC: {besuCheck.rpc.status} (contract compiled={String(besuCheck.artifact.compiled)}, {besuCheck.artifact.bytecode_bytes}B)
                </div>
                <p className="mt-1 opacity-90">{besuCheck.rpc.reason}</p>
              </div>
            )}
            {nitroCheck && (
              <div className="rounded-[10px] border border-[#C8A96B]/40 bg-[#C8A96B]/10 p-3.5 text-xs text-[#F4F3EF]">
                <div className="font-medium">
                  Nitro Boundary: {nitroCheck.status} (cose={String(Boolean(nitroCheck.cose_header_detected))}, verified={String(nitroCheck.verified)})
                </div>
                <p className="mt-1 text-[#D9E0E8]">{nitroCheck.reason}</p>
              </div>
            )}
          </div>
        )}

        {loading ? (
          <div className="px-6 py-8 text-xs text-[#929CAB]">Loading infrastructure status…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#252F3D] text-left text-xs">
              <thead className="bg-[#080F1D] font-mono text-[11px] tracking-[0.1em] text-[#929CAB]">
                <tr>
                  <th className="px-6 py-3 font-medium">Component</th>
                  <th className="px-6 py-3 font-medium">Mode</th>
                  <th className="px-6 py-3 font-medium">Artifact / Endpoint</th>
                  <th className="px-6 py-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252F3D]/60">
                {components.map((c) => (
                  <tr key={c.id} className="align-top transition-colors hover:bg-[#162033]/50">
                    <td className="whitespace-nowrap px-6 py-3 font-medium text-[#F4F3EF]">{c.name}</td>
                    <td
                      className={`whitespace-nowrap px-6 py-3 font-medium ${
                        c.mode === 'live_runtime' ? 'text-[#54B38A]' : 'text-[#C8A96B]'
                      }`}
                    >
                      {c.mode === 'live_runtime' ? 'Live in Runtime' : 'External Config Ready'}
                    </td>
                    <td className="px-6 py-3 font-mono text-[11px] text-[#D9E0E8]">
                      {c.artifact_path && <div>{c.artifact_path}</div>}
                      {c.endpoint && <div className="text-[#C8A96B]">{c.endpoint}</div>}
                    </td>
                    <td className="px-6 py-3 text-[#929CAB]">{c.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
