import { useState } from 'react';
import heroImage from '../assets/images/cd_hero_celltrace_1798574043682.jpg';
import lightRealmImage from '../assets/images/cd_light_realm_diagnostics_1798574042639.jpg';
import type { InfoResponse, PilotRun, TabId } from '../types.ts';

interface OverviewViewProps {
  info: InfoResponse;
  run: PilotRun;
  hasRun500: boolean;
  onNavigate: (tab: TabId) => void;
  onRunMissionPilot: () => void;
  runningPilot: boolean;
}

const DYNASTY_PRINCIPLES = [
  {
    index: 'I',
    title: 'Eternal',
    detail: 'Timeless cryptographic traceability built to outlast shifting regional formats and multi-decade battery lifecycles.',
  },
  {
    index: 'II',
    title: 'Celestial',
    detail: 'Borderless clarity across jurisdictions — verifying compliance without exposing proprietary cell telemetry.',
  },
  {
    index: 'III',
    title: 'Sovereign',
    detail: 'Zero-knowledge custody proofs that keep trade secrets under OEM and operator authority at every handoff.',
  },
  {
    index: 'IV',
    title: 'Intelligent',
    detail: 'Chemistry-aware State of Health screening, degradation forecasting, and automated interstate classification.',
  },
];

export function OverviewView({
  info,
  run,
  hasRun500,
  onNavigate,
  onRunMissionPilot,
  runningPilot,
}: OverviewViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [lightImgFailed, setLightImgFailed] = useState(false);

  return (
    <div className="space-y-24 pb-8">
      {/* 01 · THE ENTRANCE — The Dynasty Begins */}
      <section className="space-y-10">
        <div className="grid items-stretch gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-8 py-2 lg:col-span-6">
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tracking-[0.2em] text-[#C8A96B]">
                <span>01</span>
                <span aria-hidden="true" className="text-[#929CAB]">·</span>
                <span className="text-[#AAB7C8]">The Entrance</span>
                <span aria-hidden="true" className="text-[#929CAB]">·</span>
                <span className="text-[#929CAB]">CellTrace · North America</span>
              </div>

              <div className="space-y-3">
                <h1 className="font-heading text-4xl font-medium leading-[1.06] tracking-[-0.015em] text-[#F4F3EF] sm:text-5xl lg:text-[3.75rem]">
                  The Dynasty Begins.
                </h1>
                <p className="font-editorial text-2xl italic leading-snug text-[#D9E0E8] sm:text-[1.85rem]">
                  Verifiable custody for hazardous EV battery transport — beyond boundaries, beyond time.
                </p>
              </div>

              <p className="max-w-xl text-[15px] leading-relaxed text-[#D9E0E8]/90">
                {info.description}
              </p>

              <p className="max-w-xl text-sm leading-relaxed text-[#929CAB]">
                {info.problem}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <button
                type="button"
                onClick={onRunMissionPilot}
                disabled={runningPilot}
                className="cd-btn-metallic shrink-0 whitespace-nowrap px-6 py-3 font-nav text-sm font-medium tracking-[0.03em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96B] disabled:opacity-60"
              >
                {runningPilot ? 'Running Pilot…' : 'Run 500-Battery Pilot'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('pilot')}
                className="shrink-0 whitespace-nowrap border-b border-[#AAB7C8]/45 pb-1 font-nav text-sm font-medium text-[#D9E0E8] transition-colors hover:border-[#C8A96B] hover:text-[#F4F3EF]"
              >
                Open Pilot Console
              </button>
            </div>
          </div>

          <div className="cd-glass relative overflow-hidden lg:col-span-6">
            {!heroImgFailed ? (
              <img
                src={heroImage}
                alt="Anodized obsidian and brushed platinum EV lithium-ion battery pack inside a serene Midnight Navy architectural glass pavilion"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="h-72 w-full object-cover sm:h-96 lg:h-full"
              />
            ) : (
              <div className="flex h-72 w-full flex-col items-center justify-center bg-gradient-to-br from-[#080F1D] via-[#101827] to-[#030509] p-8 text-center lg:h-full">
                <div className="font-mono text-xs tracking-[0.2em] text-[#C8A96B]">
                  Cloud Dynasty · CellTrace
                </div>
                <div className="mt-3 font-heading text-2xl text-[#F4F3EF]">
                  Beyond Boundaries. Beyond Time.
                </div>
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#030509]/92 via-[#030509]/45 to-transparent"
            />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 px-5 py-4 text-xs text-[#D9E0E8]">
              <span>{info.target_customers}</span>
              <span className="shrink-0 whitespace-nowrap font-mono tabular-nums text-[#C8A96B]">
                {run.report.pilot.origin} → {run.report.pilot.destination}
              </span>
            </div>
          </div>
        </div>

        {/* Full-width 4-column sovereign metric strip */}
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-[#252F3D] bg-[#252F3D] lg:grid-cols-4">
          <div className="bg-[#080F1D] px-6 py-5">
            <div className="font-mono text-[11px] tracking-[0.14em] text-[#929CAB]">
              Market Opportunity
            </div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-[#F4F3EF]">
              {info.market_opportunity}
            </div>
            <div className="mt-1 text-xs text-[#929CAB]">
              North America EoL compliance
            </div>
          </div>
          <div className="bg-[#080F1D] px-6 py-5">
            <div className="font-mono text-[11px] tracking-[0.14em] text-[#929CAB]">
              Active Tracked Serials
            </div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-[#F4F3EF]">
              {run.report.pilot.batteries}
              <span className="ml-1.5 text-xs font-normal text-[#929CAB]">/ 500 target</span>
            </div>
            <div className="mt-1 font-mono text-xs text-[#929CAB]">
              {run.report.pilot.manifest_id}
            </div>
          </div>
          <div className="bg-[#080F1D] px-6 py-5">
            <div className="font-mono text-[11px] tracking-[0.14em] text-[#929CAB]">
              Mean State of Health
            </div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-[#F4F3EF]">
              {run.summary_stats.avg_soh_pct.toFixed(1)}
              <span className="ml-1 text-xs font-normal text-[#929CAB]">%</span>
            </div>
            <div className="mt-1 text-xs tabular-nums text-[#929CAB]">
              {run.summary_stats.hazardous_count} hazardous · {run.summary_stats.eol_count} EOL
            </div>
          </div>
          <div className="bg-[#080F1D] px-6 py-5">
            <div className="font-mono text-[11px] tracking-[0.14em] text-[#929CAB]">
              Ledger Verification
            </div>
            <div className="mt-2 font-mono text-2xl font-medium text-[#C8A96B]">
              {run.report.integrity === 'VERIFIED' ? 'Verified' : 'Failed'}
            </div>
            <div className="mt-1 text-xs tabular-nums text-[#929CAB]">
              Block {run.report.ledger.height} · {run.report.ledger.entries} entries
            </div>
          </div>
        </div>
      </section>

      {/* 02 · THE IDENTITY — The DNA of a Dynasty */}
      <section className="grid gap-12 border-t border-[#252F3D]/80 pt-16 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <div className="font-mono text-[11px] tracking-[0.2em] text-[#C8A96B]">
            02 · The Identity
          </div>
          <h2 className="font-heading text-3xl font-medium leading-[1.12] text-[#F4F3EF] sm:text-4xl">
            We were never made to fit the sky.
          </h2>
          <p className="font-editorial text-2xl italic text-[#D9E0E8]">
            We were made to redefine infinity.
          </p>
          <p className="max-w-md pt-2 text-sm leading-relaxed text-[#929CAB]">
            Built on Vision. United by Purpose. Defined by Infinity. CellTrace brings Cloud Dynasty&apos;s founding discipline to North America&apos;s fragmented EV battery recycling logistics infrastructure.
          </p>
        </div>

        <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:col-span-7">
          {DYNASTY_PRINCIPLES.map((item) => (
            <div key={item.title} className="border-t border-[#252F3D] pt-5">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-heading text-2xl font-medium text-[#F4F3EF]">
                  {item.title}
                </h3>
                <span className="font-mono text-xs text-[#C8A96B]">{item.index}</span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-[#929CAB]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 03 · THE EMPIRE — The Ecosystem */}
      <section className="grid items-start gap-12 border-t border-[#252F3D]/80 pt-16 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="space-y-2.5">
            <div className="font-mono text-[11px] tracking-[0.2em] text-[#C8A96B]">
              03 · The Empire
            </div>
            <h2 className="font-heading text-3xl font-medium text-[#F4F3EF] sm:text-4xl">
              The CellTrace Ecosystem
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#929CAB]">
              End-to-end compliance architecture connecting cellular BMS telematics, zero-knowledge proof generation, and permissioned interstate custody verification.
            </p>
          </div>

          <ol className="divide-y divide-[#252F3D]/80 border-t border-[#252F3D]/80">
            {info.how_it_works.map((item) => (
              <li key={item.step} className="grid grid-cols-[2.75rem_1fr] gap-4 py-5">
                <span className="font-mono text-sm tabular-nums text-[#C8A96B]">
                  0{item.step}
                </span>
                <div>
                  <h3 className="font-heading text-xl font-medium text-[#F4F3EF]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#929CAB]">
                    {item.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-8 lg:col-span-5 lg:pt-14">
          <div className="cd-panel space-y-4 p-7">
            <div className="font-mono text-[11px] tracking-[0.18em] text-[#AAB7C8]">
              Commercial Model
            </div>
            <h3 className="font-heading text-2xl font-medium text-[#F4F3EF]">
              SaaS Per Tracked Serial
            </h3>
            <p className="text-sm leading-relaxed text-[#D9E0E8]/85">
              {info.business_model}
            </p>
            <div className="grid grid-cols-2 gap-6 border-t border-[#252F3D] pt-5">
              <div>
                <div className="font-mono text-[11px] text-[#929CAB]">Primary Customers</div>
                <div className="mt-1 text-sm text-[#F4F3EF]">EV OEMs &amp; Recyclers</div>
              </div>
              <div>
                <div className="font-mono text-[11px] text-[#929CAB]">Corridor Scope</div>
                <div className="mt-1 text-sm text-[#F4F3EF]">Interstate North America</div>
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t border-[#252F3D]/80 pt-6">
            <div className="font-mono text-[11px] tracking-[0.18em] text-[#AAB7C8]">
              Privacy Architecture
            </div>
            <p className="text-sm leading-relaxed text-[#929CAB]">
              Cell-level resistance, temperature curves, and proprietary voltages remain strictly off-chain. Only verified capacity bands, hazard flags, and cryptographic commitments cross state boundaries.
            </p>
          </div>
        </div>
      </section>

      {/* 04 · THE CREATION — Ideas Into Reality */}
      <section className="space-y-6 border-t border-[#252F3D]/80 pt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="font-mono text-[11px] tracking-[0.2em] text-[#C8A96B]">
              04 · The Creation
            </div>
            <h2 className="font-heading text-3xl font-medium text-[#F4F3EF] sm:text-4xl">
              Ideas Into Reality
            </h2>
          </div>
          <p className="max-w-md text-sm text-[#929CAB]">
            Production infrastructure targets mapped honestly to the live interactive runtime inside this workspace.
          </p>
        </div>

        <div className="cd-panel overflow-x-auto">
          <table className="min-w-full divide-y divide-[#252F3D] text-left text-sm">
            <thead>
              <tr className="font-mono text-[11px] tracking-[0.14em] text-[#929CAB]">
                <th className="px-6 py-4 font-medium">Production Target</th>
                <th className="px-6 py-4 font-medium">Active Pilot Implementation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#252F3D]/70">
              {info.technology_mapping.map((row) => (
                <tr key={row.production_target} className="transition-colors hover:bg-[#162033]/50">
                  <td className="whitespace-nowrap px-6 py-4 font-heading text-lg font-medium text-[#F4F3EF]">
                    {row.production_target}
                  </td>
                  <td className="px-6 py-4 text-sm text-[#D9E0E8]/90">
                    {row.prototype_implementation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 05 · THE VISION — Signature Light Realm Contrast Section */}
      <section
        aria-label="The Light Realm"
        className="overflow-hidden rounded-[16px] bg-[#F4F3EF] text-[#030509] shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
      >
        <div className="grid items-stretch gap-0 lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-10 p-8 sm:p-12 lg:col-span-6 lg:p-16">
            <div className="space-y-6">
              <div className="font-mono text-[11px] tracking-[0.22em] text-[#7C602B]">
                A Different Dimension · 05 · The Vision
              </div>

              <h2 className="font-heading text-3xl font-medium leading-[1.08] tracking-[-0.015em] text-[#030509] sm:text-5xl">
                Not everything extraordinary lives in darkness.
              </h2>

              <p className="font-editorial text-2xl italic leading-snug text-[#1B263B] sm:text-3xl">
                Some things are born in light.
              </p>

              <p className="max-w-lg text-[15px] leading-relaxed text-[#465162]">
                A space dedicated to clarity, imagination and the limitless possibilities of creation. Inspect every battery&apos;s Digital Battery Passport, second-life grading, material recovery estimate, and role-scoped compliance disclosure in crystalline detail.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={() => onNavigate('passport')}
                className="shrink-0 whitespace-nowrap rounded-[10px] border border-[#080F1D] bg-[#080F1D] px-6 py-3 font-nav text-sm font-medium tracking-[0.03em] text-[#F4F3EF] transition-colors duration-200 hover:bg-[#315D91] hover:border-[#315D91]"
              >
                Discover the Vision ↗
              </button>
              <span className="font-mono text-xs text-[#465162]">
                Digital Battery Passport · Multi-Hop Custody
              </span>
            </div>
          </div>

          <div className="relative min-h-[280px] bg-[#E8E4DC] lg:col-span-6">
            {!lightImgFailed ? (
              <img
                src={lightRealmImage}
                alt="Precision brushed platinum EV battery cell module with gold contacts displayed on pale Eternal Ivory travertine marble in morning daylight"
                referrerPolicy="no-referrer"
                onError={() => setLightImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center p-10 text-center font-heading text-2xl text-[#080F1D]">
                The Light Realm · Clarity &amp; Compliance
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 06 · THE LEGACY — Stories That Remain */}
      <section className="grid gap-12 border-t border-[#252F3D]/80 pt-16 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div className="font-mono text-[11px] tracking-[0.2em] text-[#C8A96B]">
            06 · The Legacy
          </div>
          <h2 className="font-heading text-3xl font-medium text-[#F4F3EF] sm:text-4xl">
            Mission Milestones
          </h2>
          <div className="divide-y divide-[#252F3D]/80 border-t border-[#252F3D]/80">
            {info.mission.map((m) => {
              const done =
                m.id === 'ledger' ||
                m.id === 'pilot' ||
                (m.id === 'telematics' && hasRun500);
              return (
                <div key={m.id} className="flex items-start justify-between gap-6 py-5">
                  <div>
                    <h3 className="font-heading text-xl font-medium text-[#F4F3EF]">
                      0{m.step}. {m.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#929CAB]">
                      {m.detail}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 whitespace-nowrap font-mono text-xs ${
                      done ? 'text-[#54B38A]' : 'text-[#C8A96B]'
                    }`}
                  >
                    {done ? 'Complete' : 'Ready to run'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <div className="font-mono text-[11px] tracking-[0.2em] text-[#AAB7C8]">
            Risk Stewardship
          </div>
          <h3 className="font-heading text-2xl font-medium text-[#F4F3EF]">
            Key Compliance Risks
          </h3>
          <div className="divide-y divide-[#252F3D]/80 border-t border-[#252F3D]/80">
            {info.risks.map((risk) => (
              <div key={risk.title} className="py-5">
                <div className="font-heading text-lg font-medium text-[#F4F3EF]">
                  {risk.title}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[#929CAB]">
                  {risk.mitigation}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 07 · THE CONNECTION — Enter the Dynasty */}
      <section className="cd-glass flex flex-col items-start justify-between gap-8 px-8 py-12 sm:px-12 lg:flex-row lg:items-center">
        <div className="space-y-3">
          <div className="font-mono text-[11px] tracking-[0.2em] text-[#C8A96B]">
            07 · The Connection
          </div>
          <h2 className="font-heading text-3xl font-medium text-[#F4F3EF] sm:text-4xl">
            Enter the Dynasty
          </h2>
          <p className="max-w-xl text-sm leading-relaxed text-[#929CAB]">
            An empire of infinite possibilities — explore live interstate simulations, cryptographic custody trails, and the full 21-check verification suite.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('pilot')}
            className="cd-btn-metallic shrink-0 whitespace-nowrap px-5 py-2.5 font-nav text-xs font-medium tracking-[0.04em]"
          >
            Open Pilot Console
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ledger')}
            className="cd-btn-platinum shrink-0 whitespace-nowrap px-5 py-2.5 font-nav text-xs font-medium tracking-[0.04em]"
          >
            Explore Ledger
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tests')}
            className="cd-btn-platinum shrink-0 whitespace-nowrap px-5 py-2.5 font-nav text-xs font-medium tracking-[0.04em]"
          >
            Run Verification Suite
          </button>
        </div>
      </section>
    </div>
  );
}
