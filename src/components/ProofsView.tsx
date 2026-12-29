import React, { useState } from 'react';
import type { BatteryRecord, InfoResponse, PilotRun } from '../types.ts';

interface ProofsViewProps {
  info: InfoResponse;
  run: PilotRun;
  selectedBatteryIdx: number;
  onSelectBatteryIdx: (idx: number) => void;
}

function TelemetryRadarChart({ battery }: { battery: BatteryRecord }) {
  const cx = 140;
  const cy = 128;
  const radius = 84;

  // Normalize 5 BMS axes to 0..100 health score
  const axes = [
    {
      label: 'Capacity',
      value: Math.max(0, Math.min(100, battery.soh.capacity_pct)),
      raw: `${battery.soh.capacity_pct.toFixed(1)}%`,
    },
    {
      label: 'Thermal Margin',
      value: Math.max(0, Math.min(100, ((70 - battery.soh.max_temp_c) / 45) * 100)),
      raw: `${battery.soh.max_temp_c.toFixed(0)}°C`,
    },
    {
      label: 'Impedance',
      value: Math.max(0, Math.min(100, ((2.0 - battery.soh.resistance_factor) / 1.0) * 100)),
      raw: `${battery.soh.resistance_factor.toFixed(2)}×`,
    },
    {
      label: 'Cycle Reserve',
      value: Math.max(0, Math.min(100, ((3500 - battery.soh.cycle_count) / 3000) * 100)),
      raw: `${battery.soh.cycle_count}`,
    },
    {
      label: 'Min Voltage',
      value: Math.max(
        0,
        Math.min(
          100,
          (() => {
            const upper = battery.serial.toUpperCase();
            const bounds = upper.includes('-LTO-')
              ? { min: 1.8, max: 2.8 }
              : upper.includes('-LFP-')
                ? { min: 2.5, max: 3.6 }
                : { min: 2.8, max: 4.15 };
            return ((battery.soh.min_voltage - bounds.min) / (bounds.max - bounds.min)) * 100;
          })()
        )
      ),
      raw: `${battery.soh.min_voltage.toFixed(2)}V`,
    },
  ];

  const pointAt = (idx: number, pct: number) => {
    const angle = (Math.PI * 2 * idx) / axes.length - Math.PI / 2;
    const r = (radius * pct) / 100;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const rings = [25, 50, 75, 100];
  const dataPoints = axes.map((a, i) => pointAt(i, a.value));
  const polygonStr = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <svg
      viewBox="0 0 280 256"
      className="mx-auto w-full max-w-[280px]"
      role="img"
      aria-label={`BMS telemetry profile for ${battery.serial}`}
    >
      {rings.map((ring) => {
        const pts = axes
          .map((_, i) => pointAt(i, ring))
          .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
          .join(' ');
        return (
          <polygon
            key={ring}
            points={pts}
            fill="none"
            stroke="#252F3D"
            strokeWidth="1"
          />
        );
      })}
      {axes.map((_, i) => {
        const outer = pointAt(i, 100);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={outer.x}
            y2={outer.y}
            stroke="#252F3D"
            strokeWidth="1"
          />
        );
      })}
      <polygon
        points={polygonStr}
        fill="rgba(49, 93, 145, 0.28)"
        stroke="#C8A96B"
        strokeWidth="1.75"
      />
      {dataPoints.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="3" fill="#F4F3EF" stroke="#C8A96B" strokeWidth="1" />
      ))}
      {axes.map((a, i) => {
        const labelPt = pointAt(i, 124);
        return (
          <text
            key={a.label}
            x={labelPt.x}
            y={labelPt.y}
            textAnchor="middle"
            className="fill-[#929CAB] font-mono text-[8px]"
          >
            <tspan x={labelPt.x} dy="-0.2em">
              {a.label}
            </tspan>
            <tspan x={labelPt.x} dy="1.2em" className="fill-[#F4F3EF]">
              {a.raw}
            </tspan>
          </text>
        );
      })}
    </svg>
  );
}

export function ProofsView({
  info,
  run,
  selectedBatteryIdx,
  onSelectBatteryIdx,
}: ProofsViewProps) {
  const safeIdx = Math.min(selectedBatteryIdx, Math.max(0, run.batteries.length - 1));
  const battery = run.batteries[safeIdx];

  const [serial, setSerial] = useState(battery?.serial ?? 'BAT-NMC-1000-TX');
  const [baseCap, setBaseCap] = useState(62);
  const [origin, setOrigin] = useState(run.report.pilot.origin);
  const [destination, setDestination] = useState(run.report.pilot.destination);
  const [salt, setSalt] = useState('pilot-salt-0');
  const [customResult, setCustomResult] = useState<Omit<BatteryRecord, 'custody'> | null>(
    null
  );
  const [simError, setSimError] = useState<string | null>(null);

  async function handleSimulate(e: React.FormEvent) {
    e.preventDefault();
    setSimError(null);
    try {
      const res = await fetch('/api/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serial,
          base_capacity: baseCap,
          origin,
          destination,
          salt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Simulation failed');
      setCustomResult(data);
    } catch (err) {
      setSimError(err instanceof Error ? err.message : 'Simulation failed');
    }
  }

  return (
    <div className="space-y-10 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#252F3D]/80 pb-5">
        <div>
          <h2 className="font-heading text-2xl font-medium tracking-tight text-[#F4F3EF]">
            Zero-Knowledge Proofs &amp; BMS Diagnostics
          </h2>
          <p className="mt-1 text-sm text-[#929CAB]">
            Inspect private cell telemetry kept off-chain versus publicly verifiable capacity bands and hazard proofs.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs text-[#929CAB]">
          Battery
          <select
            value={safeIdx}
            onChange={(e) => onSelectBatteryIdx(Number(e.target.value))}
            className="rounded-[10px] border border-[#252F3D] bg-[#080F1D] px-3 py-1.5 font-mono text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          >
            {run.batteries.slice(0, 150).map((b, i) => (
              <option key={b.serial} value={i}>
                {b.serial}
              </option>
            ))}
          </select>
        </label>
      </div>

      {battery && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="cd-panel flex flex-col justify-center p-6 lg:col-span-4">
            <div className="mb-2 text-center">
              <div className="font-mono text-sm font-medium text-[#F4F3EF]">
                {battery.serial}
              </div>
              <div className="text-xs text-[#929CAB]">
                {battery.classification.federal_class_label}
              </div>
            </div>
            <TelemetryRadarChart battery={battery} />
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:col-span-8">
            <div className="cd-panel p-6">
              <div className="flex items-center justify-between border-b border-[#252F3D] pb-3">
                <h3 className="font-heading text-xl font-medium text-[#F4F3EF]">
                  Private BMS Inputs
                </h3>
                <span className="text-xs text-[#C8A96B]">Off-chain only</span>
              </div>
              <dl className="mt-4 space-y-2.5 font-mono text-xs tabular-nums">
                <div className="flex justify-between">
                  <dt className="text-[#929CAB]">capacity_pct</dt>
                  <dd className="text-[#F4F3EF]">{battery.soh.capacity_pct.toFixed(2)} %</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#929CAB]">resistance_factor</dt>
                  <dd className="text-[#F4F3EF]">{battery.soh.resistance_factor.toFixed(3)} ×</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#929CAB]">max_temp_c</dt>
                  <dd className="text-[#F4F3EF]">{battery.soh.max_temp_c.toFixed(1)} °C</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#929CAB]">cycle_count</dt>
                  <dd className="text-[#F4F3EF]">{battery.soh.cycle_count}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#929CAB]">min_voltage</dt>
                  <dd className="text-[#F4F3EF]">{battery.soh.min_voltage.toFixed(2)} V</dd>
                </div>
              </dl>
            </div>

            <div className="cd-panel p-6">
              <div className="flex items-center justify-between border-b border-[#252F3D] pb-3">
                <h3 className="font-heading text-xl font-medium text-[#F4F3EF]">
                  Public Commitment Outputs
                </h3>
                <span className="text-xs text-[#C8A96B]">
                  Simulated (not real SNARK)
                </span>
              </div>
              <dl className="mt-4 space-y-2.5 font-mono text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#929CAB]">capacity_band</dt>
                  <dd className="text-[#F4F3EF]">
                    {battery.zk_proof.public_inputs.capacity_band}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#929CAB]">is_hazardous</dt>
                  <dd className="text-[#F4F3EF]">
                    {String(battery.zk_proof.public_inputs.is_hazardous)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#929CAB]">is_eol</dt>
                  <dd className="text-[#F4F3EF]">
                    {String(battery.zk_proof.public_inputs.is_eol)}
                  </dd>
                </div>
                <div className="pt-1">
                  <dt className="text-[#929CAB]">battery_commitment</dt>
                  <dd className="mt-0.5 break-all text-[#D9E0E8]">
                    {battery.zk_proof.commitment}
                  </dd>
                </div>
                <div className="pt-1">
                  <dt className="text-[#929CAB]">proof_bytes (hex)</dt>
                  <dd className="mt-0.5 break-all text-[#C8A96B]">
                    {battery.zk_proof.proof_hex}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Single-Battery Simulator */}
      <form onSubmit={handleSimulate} className="cd-panel space-y-4 p-6">
        <div>
          <h3 className="font-heading text-xl font-medium text-[#F4F3EF]">
            Single-Battery Classification &amp; Proof Simulator
          </h3>
          <p className="mt-1 text-xs text-[#929CAB]">
            Test how capacity thresholds, state-level hazard overrides, and blinding salts alter the generated commitment and proof.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input
            type="text"
            value={serial}
            onChange={(e) => setSerial(e.target.value)}
            aria-label="Battery serial number"
            placeholder="Serial"
            className="rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
          <input
            type="number"
            min={0}
            max={100}
            value={baseCap}
            onChange={(e) => setBaseCap(Number(e.target.value))}
            aria-label="Base capacity percentage"
            placeholder="Base SoH %"
            className="rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs tabular-nums text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
          <input
            type="text"
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            aria-label="Origin state"
            placeholder="Origin (e.g. TX)"
            className="rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs uppercase text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            aria-label="Destination state"
            placeholder="Dest (e.g. CA)"
            className="rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs uppercase text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
          <input
            type="text"
            value={salt}
            onChange={(e) => setSalt(e.target.value)}
            aria-label="Private blinding salt"
            placeholder="Blinding salt"
            className="rounded-[10px] border border-[#252F3D] bg-[#030509] px-3 py-2 font-mono text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
          <button
            type="submit"
            className="cd-btn-gold whitespace-nowrap px-4 py-2 font-nav text-xs font-medium"
          >
            Generate Proof
          </button>
        </div>

        {simError && (
          <div className="text-xs text-[#D16B74]">{simError}</div>
        )}

        {customResult && (
          <pre className="overflow-auto rounded-[10px] border border-[#252F3D] bg-[#030509] p-4 font-mono text-xs text-[#D9E0E8]">
            {JSON.stringify(customResult, null, 2)}
          </pre>
        )}
      </form>

      {/* Circom Template */}
      <div className="space-y-3">
        <h3 className="font-heading text-xl font-medium text-[#F4F3EF]">
          Circom 2.1.0 Circuit Specification (infra/zk/soh_range_v2.circom)
        </h3>
        <pre className="max-h-96 overflow-auto rounded-[12px] border border-[#252F3D] bg-[#030509] p-5 font-mono text-xs leading-relaxed text-[#D9E0E8]">
          {info.circom_template}
        </pre>
      </div>
    </div>
  );
}
