import React, { useEffect, useState } from 'react';

interface NumericSliderProps {
  label: React.ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  yellow?: boolean;
  compact?: boolean;
  lowLabel?: string;
  highLabel?: string;
  onChange: (next: number) => void;
  /** Optional multiplier for display/typing (e.g. 100 turns 0.90..1.15 into 90..115) */
  displayMultiplier?: number;
  displayDecimals?: number;
  ariaLabel?: string;
}

export function NumericSlider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  yellow = false,
  compact = false,
  lowLabel,
  highLabel,
  onChange,
  displayMultiplier = 1,
  displayDecimals,
  ariaLabel,
}: NumericSliderProps) {
  const decimals =
    displayDecimals !== undefined
      ? displayDecimals
      : displayMultiplier === 1 && step < 1
      ? 1
      : 0;

  const toDisplay = (v: number) => {
    const scaled = v * displayMultiplier;
    return Number(scaled.toFixed(decimals));
  };

  const clampInternal = (rawInternal: number) => {
    const clamped = Math.min(max, Math.max(min, rawInternal));
    if (step > 0) {
      const snapped = Math.round((clamped - min) / step) * step + min;
      return Number(Math.min(max, Math.max(min, snapped)).toFixed(4));
    }
    return clamped;
  };

  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(() => String(toDisplay(value)));

  useEffect(() => {
    if (!focused) {
      setDraft(String(toDisplay(value)));
    }
  }, [value, focused, displayMultiplier, decimals]);

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraft(raw);
    if (raw === '' || raw === '-' || raw === '.' || raw === '-.') return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const internal = parsed / displayMultiplier;
    if (internal >= min && internal <= max) {
      onChange(clampInternal(internal));
    }
  };

  const commitDraft = () => {
    setFocused(false);
    const parsed = Number(draft);
    if (!Number.isFinite(parsed) || draft.trim() === '') {
      setDraft(String(toDisplay(value)));
      return;
    }
    const next = clampInternal(parsed / displayMultiplier);
    onChange(next);
    setDraft(String(toDisplay(next)));
  };

  const dispMin = toDisplay(min);
  const dispMax = toDisplay(max);
  const dispStep = Number((step * displayMultiplier).toFixed(decimals || 2)) || 1;
  const labelText = typeof label === 'string' ? label : ariaLabel || 'Numeric setting';

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium truncate">{label}</span>
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="number"
            aria-label={`${labelText} number`}
            min={dispMin}
            max={dispMax}
            step={dispStep}
            value={focused ? draft : toDisplay(value)}
            onFocus={(e) => {
              setFocused(true);
              setDraft(String(toDisplay(value)));
              e.currentTarget.select();
            }}
            onChange={handleNumberChange}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitDraft();
                e.currentTarget.blur();
              }
            }}
            className="w-[4.1rem] px-1.5 py-0.5 text-right text-xs font-mono-num font-semibold bg-black/5 dark:bg-white/5 border border-black/15 dark:border-white/15 rounded focus:outline-none focus:border-yellow-500"
          />
          {suffix && (
            <span className="text-[11px] font-mono-num text-neutral-500 dark:text-neutral-400">
              {suffix}
            </span>
          )}
        </div>
      </div>
      <input
        type="range"
        aria-label={`${labelText} slider`}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`w-full pp-slider ${yellow ? 'pp-slider-yellow' : ''}`}
      />
      {(lowLabel || highLabel) && (
        <div className="flex justify-between text-[10px] text-neutral-500">
          <span>{lowLabel}</span>
          <span>{highLabel}</span>
        </div>
      )}
    </div>
  );
}
