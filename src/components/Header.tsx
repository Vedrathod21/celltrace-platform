import { useEffect, useState } from 'react';
import type { TabId } from '../types.ts';
import { CloudDynastyEmblem } from './CloudDynastyEmblem.tsx';

interface HeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onRunMissionPilot: () => void;
  runningPilot: boolean;
}

const NAV_ITEMS: Array<{ id: TabId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'pilot', label: 'Pilot' },
  { id: 'passport', label: 'Passport' },
  { id: 'ledger', label: 'Ledger' },
  { id: 'tests', label: 'Tests' },
];

export function Header({
  activeTab,
  onSelectTab,
  onRunMissionPilot,
  runningPilot,
}: HeaderProps) {
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const updateScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollable <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / scrollable)));
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, [activeTab]);

  return (
    <header className="sticky top-0 z-30 border-b border-[#252F3D]/80 bg-[#030509]/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-10">
        {/* Zone 1: Custom silver-white wordmark with geometric emblem */}
        <button
          type="button"
          onClick={() => onSelectTab('overview')}
          className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap font-heading text-xl font-medium tracking-[0.14em] text-[#F4F3EF] transition-opacity duration-200 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96B]"
        >
          <CloudDynastyEmblem className="h-6 w-6 shrink-0" />
          <span className="bg-gradient-to-r from-[#F4F3EF] via-[#D9E0E8] to-[#AAB7C8] bg-clip-text text-transparent">
            Cloud Dynasty
          </span>
        </button>

        {/* Zone 2: Minimal editorial navigation in Space Grotesk */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-5 overflow-x-auto sm:gap-8"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative shrink-0 whitespace-nowrap py-1.5 font-nav text-[13px] font-medium tracking-[0.04em] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96B] ${
                  active ? 'text-[#F4F3EF]' : 'text-[#929CAB] hover:text-[#D9E0E8]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-[17px] h-[1.5px] bg-gradient-to-r from-transparent via-[#AAB7C8] to-transparent transition-opacity duration-200 ${
                    active ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single metallic gradient outline CTA */}
        <button
          type="button"
          onClick={onRunMissionPilot}
          disabled={runningPilot}
          className="cd-btn-metallic hidden shrink-0 whitespace-nowrap px-4 py-2 font-nav text-xs font-medium tracking-[0.04em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A96B] disabled:opacity-60 sm:inline-flex"
        >
          {runningPilot ? 'Running Pilot…' : 'Run 500-Battery Pilot'}
        </button>
      </div>

      {/* Subtle celestial scroll progress hairline */}
      <div
        aria-hidden="true"
        className="h-[1px] w-full origin-left bg-gradient-to-r from-[#315D91] via-[#C8A96B] to-[#D9E0E8]"
        style={{ transform: `scaleX(${scrollProgress})` }}
      />
    </header>
  );
}
