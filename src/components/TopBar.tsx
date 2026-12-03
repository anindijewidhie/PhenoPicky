import React from 'react';
import { Camera, Globe2, Layers, Palette, Sliders } from 'lucide-react';
import type { AppSection } from '../types/phenopicky';

interface TopBarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onOpenCustomize: () => void;
}

const NAV_ITEMS: { id: AppSection; label: string; mobileLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'scanner', label: 'Face Scanner', mobileLabel: 'Scan', icon: Camera },
  { id: 'atlas', label: 'PhenoAtlas', mobileLabel: 'PhenoAtlas', icon: Globe2 },
  { id: 'mixer', label: 'PhenoMix', mobileLabel: 'PhenoMix', icon: Layers },
  { id: 'studio', label: 'Drawing Studio', mobileLabel: 'Draw', icon: Palette },
];

export function TopBar({ activeSection, onSelectSection, onOpenCustomize }: TopBarProps) {
  return (
    <>
      {/* Desktop & Mobile Top Navigation (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-40 h-14 md:h-16 border-b border-black/10 dark:border-white/10 bg-[#faf9f6]/92 dark:bg-[#09090b]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single brand element (red & yellow emblem + PhenoPicky wordmark) */}
          <button
            type="button"
            onClick={() => onSelectSection('scanner')}
            className="flex items-center gap-2 text-xl font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-600"
          >
            <svg
              viewBox="0 0 36 36"
              className="w-7 h-7 shrink-0"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="phenoPickyLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#dc2626" />
                  <stop offset="52%" stopColor="#ef4444" />
                  <stop offset="100%" stopColor="#eab308" />
                </linearGradient>
              </defs>
              <rect x="2" y="2" width="32" height="32" rx="9" fill="url(#phenoPickyLogoGrad)" />
              <ellipse cx="18" cy="18.5" rx="8.5" ry="10.2" fill="#09090b" fillOpacity="0.16" stroke="#ffffff" strokeWidth="1.75" />
              <circle cx="14.7" cy="16.8" r="1.4" fill="#ffffff" />
              <circle cx="21.3" cy="16.8" r="1.4" fill="#ffffff" />
              <path d="M18 17.5 V21.2" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M14.8 23.6 Q18 25.8 21.2 23.6" fill="none" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <span>
              <span className="text-red-600 dark:text-red-500">Pheno</span>
              <span className="text-yellow-500 dark:text-yellow-400">Picky</span>
            </span>
          </button>

          {/* Zone 2: 4 single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-600 ${
                    isActive
                      ? 'text-neutral-950 dark:text-white'
                      : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      className="absolute left-0 right-0 -bottom-[1px] h-0.5"
                      style={{ backgroundColor: 'var(--pp-secondary)' }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={onOpenCustomize}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 flex items-center gap-2 transition-transform active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400"
              style={{
                backgroundColor: 'var(--pp-accent)',
                borderRadius: 'var(--pp-radius)',
              }}
            >
              <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Customize</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation (<=15% sticky cap, >=44px targets) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-black/10 dark:border-white/10 bg-[#faf9f6]/95 dark:bg-[#09090b]/95 backdrop-blur-md"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className="min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                style={{
                  color: isActive ? 'var(--pp-secondary)' : undefined,
                }}
              >
                <Icon
                  className={`w-5 h-5 ${isActive ? '' : 'text-neutral-500 dark:text-neutral-400'}`}
                  aria-hidden="true"
                />
                <span
                  className={`text-[11px] font-medium whitespace-nowrap ${
                    isActive
                      ? 'text-neutral-950 dark:text-white font-semibold'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
