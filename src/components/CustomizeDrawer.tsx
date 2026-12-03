import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { CustomStudioConfig, PerformanceMode, ThemeMode } from '../types/phenopicky';
import { resolvePerformanceProfile } from '../utils/devicePerformance';
import { NumericSlider } from './NumericSlider';

interface CustomizeDrawerProps {
  open: boolean;
  config: CustomStudioConfig;
  onChange: (next: CustomStudioConfig) => void;
  onReset: () => void;
  onClose: () => void;
}

const THEME_PRESETS: {
  id: ThemeMode;
  label: string;
  desc: string;
  accent: string;
  secondary: string;
}[] = [
  { id: 'noir', label: 'Noir Black', desc: 'Deep obsidian canvas · Crimson & Ochre', accent: '#dc2626', secondary: '#eab308' },
  { id: 'paper', label: 'Drafting Paper', desc: 'Light studio paper · Ink & Vermilion', accent: '#dc2626', secondary: '#ca8a04' },
  { id: 'crimson', label: 'Crimson Atelier', desc: 'Warm dark charcoal · Scarlet focus', accent: '#ef4444', secondary: '#facc15' },
  { id: 'ochre', label: 'Ochre Blueprint', desc: 'Dark umber slate · Marigold focus', accent: '#eab308', secondary: '#ef4444' },
];

export function CustomizeDrawer({
  open,
  config,
  onChange,
  onReset,
  onClose,
}: CustomizeDrawerProps) {
  if (!open) return null;

  const update = <K extends keyof CustomStudioConfig>(key: K, value: CustomStudioConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div
        className="w-full max-w-md h-full overflow-y-auto bg-[#faf9f6] dark:bg-[#111114] text-neutral-900 dark:text-stone-100 border-l border-black/10 dark:border-white/10 p-5 md:p-6 flex flex-col gap-6"
        role="dialog"
        aria-modal="true"
        aria-label="Customize PhenoPicky Studio"
      >
        <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-semibold">Studio Customization</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Every color, guide line, stroke, and layout proportion adapts live.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Close customization panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Theme Presets */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Surface Palette</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {THEME_PRESETS.map((preset) => {
              const active = config.themeMode === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...config,
                      themeMode: preset.id,
                      accentColor: preset.accent,
                      secondaryColor: preset.secondary,
                    })
                  }
                  className={`text-left p-3 border transition-colors cursor-pointer ${
                    active
                      ? 'border-red-600 bg-red-600/10'
                      : 'border-black/10 dark:border-white/10 hover:border-black/25 dark:hover:border-white/25'
                  }`}
                  style={{ borderRadius: 'var(--pp-radius)' }}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold">{preset.label}</span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: preset.accent }} />
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: preset.secondary }} />
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug">
                    {preset.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Custom Accent Colors */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Brand &amp; Guide Colors</h3>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-xs">
              <span className="text-neutral-600 dark:text-neutral-400">Primary Accent (Red)</span>
              <div className="flex items-center gap-2 border border-black/10 dark:border-white/15 px-2.5 py-2" style={{ borderRadius: 'var(--pp-radius)' }}>
                <input
                  type="color"
                  value={config.accentColor}
                  onChange={(e) => update('accentColor', e.target.value)}
                  className="w-7 h-7 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono-num text-xs uppercase">{config.accentColor}</span>
              </div>
            </label>
            <label className="flex flex-col gap-1.5 text-xs">
              <span className="text-neutral-600 dark:text-neutral-400">Guide Accent (Yellow)</span>
              <div className="flex items-center gap-2 border border-black/10 dark:border-white/15 px-2.5 py-2" style={{ borderRadius: 'var(--pp-radius)' }}>
                <input
                  type="color"
                  value={config.secondaryColor}
                  onChange={(e) => update('secondaryColor', e.target.value)}
                  className="w-7 h-7 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono-num text-xs uppercase">{config.secondaryColor}</span>
              </div>
            </label>
          </div>
        </section>

        {/* Drawing Canvas Controls */}
        <section className="space-y-4">
          <h3 className="text-sm font-semibold">Canvas &amp; Drafting Controls</h3>

          <NumericSlider
            label="Guide Line Opacity"
            value={config.guideOpacity}
            min={15}
            max={100}
            suffix="%"
            yellow
            onChange={(v) => update('guideOpacity', v)}
          />

          <NumericSlider
            label="Ink Line Weight"
            value={config.inkStrokeWidth}
            min={1}
            max={4}
            step={0.2}
            suffix="px"
            displayDecimals={1}
            onChange={(v) => update('inkStrokeWidth', v)}
          />

          <NumericSlider
            label="Corner Sharpness"
            value={config.cornerRadius}
            min={0}
            max={20}
            step={2}
            suffix="px"
            onChange={(v) => update('cornerRadius', v)}
          />

          <NumericSlider
            label="Interface Font Scale"
            value={config.fontScale}
            min={0.9}
            max={1.15}
            step={0.05}
            suffix="%"
            yellow
            displayMultiplier={100}
            displayDecimals={0}
            onChange={(v) => update('fontScale', v)}
          />

          <div className="space-y-2 pt-1">
            <span className="text-xs text-neutral-600 dark:text-neutral-400 block">Primary Construction Line Tint</span>
            <div className="grid grid-cols-3 gap-2">
              {(['red', 'yellow', 'contrast'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => update('guideLineColor', mode)}
                  className={`py-2 px-3 text-xs font-medium border capitalize cursor-pointer ${
                    config.guideLineColor === mode
                      ? 'border-yellow-500 bg-yellow-500/15 text-neutral-950 dark:text-white'
                      : 'border-black/10 dark:border-white/10 text-neutral-600 dark:text-neutral-400'
                  }`}
                  style={{ borderRadius: 'var(--pp-radius)' }}
                >
                  {mode === 'contrast' ? 'Dual R/Y' : mode}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between py-2 cursor-pointer">
            <span className="text-xs font-medium">Show Drafting Grid Background</span>
            <input
              type="checkbox"
              checked={config.gridVisible}
              onChange={(e) => update('gridVisible', e.target.checked)}
              className="w-4 h-4 accent-red-600"
            />
          </label>

          <label className="flex items-center justify-between py-2 cursor-pointer">
            <span className="text-xs font-medium">Compact Slider Density</span>
            <input
              type="checkbox"
              checked={config.compactControls}
              onChange={(e) => update('compactControls', e.target.checked)}
              className="w-4 h-4 accent-yellow-500"
            />
          </label>

          <label className="flex items-center justify-between py-2 cursor-pointer">
            <span className="text-xs font-medium">Live Blinking &amp; Breathing Animation</span>
            <input
              type="checkbox"
              checked={config.liveAnimation}
              onChange={(e) => update('liveAnimation', e.target.checked)}
              className="w-4 h-4 accent-red-600"
            />
          </label>
        </section>

        {/* Adaptable Device & Low-Spec Mode */}
        {(() => {
          const perf = resolvePerformanceProfile(config.performanceMode ?? 'auto');
          const modes: { id: PerformanceMode; label: string; desc: string }[] = [
            { id: 'auto', label: 'Auto (Adaptable)', desc: `Detected: ${perf.hardwareHint}` },
            { id: 'high', label: 'High Quality', desc: '2x Retina · 60fps · Full motion' },
            { id: 'balanced', label: 'Balanced', desc: '1.5x · 30fps · Medium batches' },
            { id: 'lite', label: 'Low-Spec (Lite)', desc: '1x DPR · 18fps · Static cards' },
          ];
          return (
            <section className="space-y-3 border-t border-black/10 dark:border-white/10 pt-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold">Adaptable Device Mode</h3>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Active: {perf.label}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {modes.map((m) => {
                  const active = (config.performanceMode ?? 'auto') === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => update('performanceMode', m.id)}
                      className={`text-left p-2.5 border transition-colors cursor-pointer ${
                        active
                          ? 'border-yellow-500 bg-yellow-500/10 text-neutral-950 dark:text-white'
                          : 'border-black/10 dark:border-white/10 hover:border-black/25 dark:hover:border-white/25'
                      }`}
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      <span className="block text-xs font-semibold">{m.label}</span>
                      <span className="block text-[10px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                        {m.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })()}

        <div className="mt-auto pt-4 border-t border-black/10 dark:border-white/10 flex items-center gap-3">
          <button
            type="button"
            onClick={onReset}
            className="flex-1 min-h-[44px] px-4 py-2 text-xs font-semibold border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center gap-2 cursor-pointer"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
          >
            Apply &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
}
