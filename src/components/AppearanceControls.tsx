import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  BROW_SHAPE_OPTIONS,
  DEFAULT_APPEARANCE,
  EAR_SHAPE_OPTIONS,
  EYELID_SHAPE_OPTIONS,
  EYEWEAR_OPTIONS,
  EYE_BASE_COLORS,
  EYE_SHAPE_OPTIONS,
  FACE_SHAPE_OPTIONS,
  GENDER_OPTIONS,
  HAIRSTYLE_CATALOG,
  HAIR_BASE_COLORS,
  HAIR_LENGTH_TIERS,
  LIP_BASE_COLORS,
  LIP_SHAPE_OPTIONS,
  MAC_SKIN_DEPTH_LIST,
  NOSE_SHAPE_OPTIONS,
  SKIN_UNDERTONE_LIST,
  TOP_CATALOG,
  TOP_COLOR_SWATCHES,
  getHairLengthTier,
  resolveGenderPairHairstyle,
  resolveGenderPairTop,
} from '../data/palettes';
import type { AvatarAppearance, HairstyleCategory, TopCategory, TopPreset } from '../types/phenopicky';
import { NumericSlider } from './NumericSlider';

interface AppearanceControlsProps {
  appearance: AvatarAppearance;
  onChange: (next: AvatarAppearance) => void;
  compact?: boolean;
}

export function AppearanceControls({
  appearance,
  onChange,
  compact = false,
}: AppearanceControlsProps) {
  const [hairCatFilter, setHairCatFilter] = useState<'All' | HairstyleCategory>('All');
  const [topCatFilter, setTopCatFilter] = useState<'All' | TopCategory>('All');

  const update = <K extends keyof AvatarAppearance>(key: K, val: AvatarAppearance[K]) => {
    const next = { ...appearance, [key]: val };
    if (key === 'eyePreset' && val === 'Amber') {
      next.eyeUndertone = 'Warm';
    }
    if (key === 'lipPreset' && typeof val === 'string' && val.startsWith('Orange')) {
      next.lipUndertone = 'Warm';
    }
    onChange(next);
  };

  const hairGroups = ['Black', 'Brown', 'Red', 'Blonde', 'Gray'];
  const eyeGroups = ['Brown', 'Green', 'Hazel', 'Blue', 'Gray'];
  const lipGroups = ['Red', 'Pink', 'Purple', 'Orange', 'Brown', 'Nude'];
  const activeLengthTier = getHairLengthTier(appearance.hairLength);
  const categories: HairstyleCategory[] = ["Women's", "Men's", 'Unisex & Textured'];
  const topCategories: TopCategory[] = ["Women's", "Men's", 'Unisex'];
  const currentTopStyle = appearance.topStyle || DEFAULT_APPEARANCE.topStyle;
  const currentTopColor = appearance.topColor || DEFAULT_APPEARANCE.topColor;
  const currentTopAccent = appearance.topAccentColor || DEFAULT_APPEARANCE.topAccentColor;

  return (
    <div
      className="p-4 sm:p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-4"
      style={{ borderRadius: 'var(--pp-radius)' }}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm sm:text-base font-semibold">
          ZEPETO Anatomy, Hairstyles &amp; MAC Palette
        </h2>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_APPEARANCE)}
          className="text-xs text-neutral-500 hover:text-amber-500 flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Features</span>
        </button>
      </div>

      {/* Gender & Categorized Hairstyle Picker */}
      <div className="space-y-3 pb-3 border-b border-black/10 dark:border-white/10 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-neutral-500 dark:text-neutral-400 font-medium">
            Hairstyle Catalog · {HAIRSTYLE_CATALOG.length} Cuts (Men&apos;s, Women&apos;s &amp; Unisex)
          </span>
          <div className="flex flex-wrap gap-1">
            {(['All', ...categories] as const).map((cat) => {
              const active = hairCatFilter === cat;
              const count =
                cat === 'All'
                  ? HAIRSTYLE_CATALOG.length
                  : HAIRSTYLE_CATALOG.filter((h) => h.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setHairCatFilter(cat)}
                  className={`px-2 py-0.5 text-[11px] font-medium border cursor-pointer ${
                    active
                      ? 'text-black border-transparent font-semibold'
                      : 'border-black/10 dark:border-white/15 text-neutral-500 dark:text-neutral-400'
                  }`}
                  style={{
                    backgroundColor: active ? 'var(--pp-secondary)' : undefined,
                    borderRadius: 'var(--pp-radius)',
                  }}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-neutral-500 dark:text-neutral-400 block">Gender Presentation</span>
            <select
              value={appearance.gender}
              onChange={(e) => {
                const nextGender = e.target.value as AvatarAppearance['gender'];
                const pairedStyle = resolveGenderPairHairstyle(appearance.hairstyle, nextGender);
                const pairedMeta = HAIRSTYLE_CATALOG.find((h) => h.id === pairedStyle);
                const pairedTop = resolveGenderPairTop(appearance.topStyle, nextGender);
                if (nextGender === 'Masculine' && hairCatFilter === "Women's") {
                  setHairCatFilter("Men's");
                } else if (nextGender === 'Feminine' && hairCatFilter === "Men's") {
                  setHairCatFilter("Women's");
                }
                if (nextGender === 'Masculine' && topCatFilter === "Women's") {
                  setTopCatFilter("Men's");
                } else if (nextGender === 'Feminine' && topCatFilter === "Men's") {
                  setTopCatFilter("Women's");
                }
                onChange({
                  ...appearance,
                  gender: nextGender,
                  hairstyle: pairedStyle,
                  hairLength:
                    pairedStyle !== appearance.hairstyle && pairedMeta
                      ? pairedMeta.defaultLength
                      : appearance.hairLength,
                  topStyle: pairedTop,
                });
              }}
              className="w-full min-h-[38px] px-2.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
            >
              {GENDER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-white dark:bg-neutral-900">
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-neutral-500 dark:text-neutral-400 block">Hairstyle Preset</span>
            <select
              value={appearance.hairstyle}
              onChange={(e) => {
                const chosenId = e.target.value as AvatarAppearance['hairstyle'];
                const meta = HAIRSTYLE_CATALOG.find((h) => h.id === chosenId);
                onChange({
                  ...appearance,
                  hairstyle: chosenId,
                  hairLength: meta ? meta.defaultLength : appearance.hairLength,
                });
              }}
              className="w-full min-h-[38px] px-2.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
            >
              {hairCatFilter === 'All'
                ? categories.map((cat) => (
                    <optgroup key={cat} label={cat} className="bg-white dark:bg-neutral-900">
                      {HAIRSTYLE_CATALOG.filter((h) => h.category === cat).map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.id}
                        </option>
                      ))}
                    </optgroup>
                  ))
                : HAIRSTYLE_CATALOG.filter((h) => h.category === hairCatFilter).map((opt) => (
                    <option key={opt.id} value={opt.id} className="bg-white dark:bg-neutral-900">
                      {opt.id}
                    </option>
                  ))}
            </select>
          </label>
        </div>

        {/* 5-Tier Adjustable Hair Length + Volume & Bangs */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-neutral-500 dark:text-neutral-400">Adjustable Hair Length</span>
            <span className="font-mono-num font-semibold" style={{ color: 'var(--pp-secondary)' }}>
              {activeLengthTier} ({appearance.hairLength}%)
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {HAIR_LENGTH_TIERS.map((item) => {
              const isSelected = activeLengthTier === item.tier;
              return (
                <button
                  key={item.tier}
                  type="button"
                  onClick={() => update('hairLength', item.value)}
                  className={`min-h-[32px] px-1 text-[11px] font-medium border cursor-pointer transition-colors ${
                    isSelected
                      ? 'text-white border-transparent font-semibold'
                      : 'border-black/10 dark:border-white/15 text-neutral-600 dark:text-neutral-300 hover:border-yellow-500/70'
                  }`}
                  style={{
                    backgroundColor: isSelected ? 'var(--pp-accent)' : undefined,
                    borderRadius: 'var(--pp-radius)',
                  }}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>
          <NumericSlider
            label="Fine-Tune Length"
            ariaLabel="Fine tune hair length"
            value={appearance.hairLength}
            min={0}
            max={100}
            suffix="%"
            yellow
            onChange={(val) => update('hairLength', val)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <NumericSlider
            label="Volume"
            value={appearance.hairVolume}
            min={15}
            max={100}
            suffix="%"
            yellow
            onChange={(val) => update('hairVolume', val)}
          />
          <NumericSlider
            label="Bangs / Fringe"
            value={appearance.hairBangs}
            min={0}
            max={100}
            suffix="%"
            yellow
            onChange={(val) => update('hairBangs', val)}
          />
        </div>
      </div>

      {/* Categorized Tops & All-Color Picker */}
      <div className="space-y-3 pb-3 border-b border-black/10 dark:border-white/10 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-neutral-500 dark:text-neutral-400 font-medium">
            Tops Catalog · {TOP_CATALOG.length} Styles (Women&apos;s, Men&apos;s &amp; Unisex)
          </span>
          <div className="flex flex-wrap gap-1">
            {(['All', ...topCategories] as const).map((cat) => {
              const active = topCatFilter === cat;
              const count =
                cat === 'All'
                  ? TOP_CATALOG.length
                  : TOP_CATALOG.filter((t) => t.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTopCatFilter(cat)}
                  className={`px-2 py-0.5 text-[11px] font-medium border cursor-pointer ${
                    active
                      ? 'text-black border-transparent font-semibold'
                      : 'border-black/10 dark:border-white/15 text-neutral-500 dark:text-neutral-400'
                  }`}
                  style={{
                    backgroundColor: active ? 'var(--pp-secondary)' : undefined,
                    borderRadius: 'var(--pp-radius)',
                  }}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <label className="space-y-1 block">
          <span className="text-neutral-500 dark:text-neutral-400 block">Top Style</span>
          <select
            value={currentTopStyle}
            onChange={(e) => update('topStyle', e.target.value as TopPreset)}
            className="w-full min-h-[38px] px-2.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
          >
            {topCatFilter === 'All'
              ? topCategories.map((cat) => (
                  <optgroup key={cat} label={cat} className="bg-white dark:bg-neutral-900">
                    {TOP_CATALOG.filter((t) => t.category === cat).map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.id}
                      </option>
                    ))}
                  </optgroup>
                ))
              : TOP_CATALOG.filter((t) => t.category === topCatFilter).map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-white dark:bg-neutral-900">
                    {opt.id}
                  </option>
                ))}
          </select>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Primary Top Color */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500 dark:text-neutral-400">Primary Top Color</span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="color"
                  aria-label="Custom primary top color"
                  value={currentTopColor}
                  onChange={(e) => update('topColor', e.target.value)}
                  className="w-6 h-6 rounded border border-black/20 dark:border-white/25 bg-transparent cursor-pointer p-0"
                />
                <span className="font-mono-num text-[11px] uppercase text-neutral-500 dark:text-neutral-300">
                  {currentTopColor}
                </span>
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TOP_COLOR_SWATCHES.map((sw) => {
                const isSelected = currentTopColor.toLowerCase() === sw.hex.toLowerCase();
                return (
                  <button
                    key={sw.hex}
                    type="button"
                    title={sw.name}
                    aria-label={`Primary color ${sw.name}`}
                    onClick={() => update('topColor', sw.hex)}
                    className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                      isSelected
                        ? 'scale-110 ring-2 ring-offset-1 ring-amber-400 border-white'
                        : 'border-black/20 dark:border-white/25 hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                );
              })}
            </div>
          </div>

          {/* Secondary / Trim / Sweater Color */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500 dark:text-neutral-400">Secondary / Trim Color</span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="color"
                  aria-label="Custom secondary top color"
                  value={currentTopAccent}
                  onChange={(e) => update('topAccentColor', e.target.value)}
                  className="w-6 h-6 rounded border border-black/20 dark:border-white/25 bg-transparent cursor-pointer p-0"
                />
                <span className="font-mono-num text-[11px] uppercase text-neutral-500 dark:text-neutral-300">
                  {currentTopAccent}
                </span>
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TOP_COLOR_SWATCHES.map((sw) => {
                const isSelected = currentTopAccent.toLowerCase() === sw.hex.toLowerCase();
                return (
                  <button
                    key={sw.hex}
                    type="button"
                    title={sw.name}
                    aria-label={`Secondary color ${sw.name}`}
                    onClick={() => update('topAccentColor', sw.hex)}
                    className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                      isSelected
                        ? 'scale-110 ring-2 ring-offset-1 ring-amber-400 border-white'
                        : 'border-black/20 dark:border-white/25 hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Facial Anatomy Shapes */}
      {!compact && (
        <div className="space-y-3 pb-3 border-b border-black/10 dark:border-white/10 text-xs">
          <span className="text-xs font-semibold block" style={{ color: 'var(--pp-accent)' }}>
            Facial Feature &amp; Anatomy Shapes
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="space-y-1">
              <span className="text-neutral-500 dark:text-neutral-400 block">Face Shape</span>
              <select
                value={appearance.faceShape}
                onChange={(e) => update('faceShape', e.target.value as AvatarAppearance['faceShape'])}
                className="w-full min-h-[36px] px-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
              >
                {FACE_SHAPE_OPTIONS.map((o) => (
                  <option key={o} value={o} className="bg-white dark:bg-neutral-900">
                    {o === 'Auto' ? 'Auto (Mix)' : o}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-neutral-500 dark:text-neutral-400 block">Ear Shape</span>
              <select
                value={appearance.earShape}
                onChange={(e) => update('earShape', e.target.value as AvatarAppearance['earShape'])}
                className="w-full min-h-[36px] px-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
              >
                {EAR_SHAPE_OPTIONS.map((o) => (
                  <option key={o} value={o} className="bg-white dark:bg-neutral-900">
                    {o}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-neutral-500 dark:text-neutral-400 block">Eyebrows</span>
              <select
                value={appearance.browShape}
                onChange={(e) => update('browShape', e.target.value as AvatarAppearance['browShape'])}
                className="w-full min-h-[36px] px-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
              >
                {BROW_SHAPE_OPTIONS.map((o) => (
                  <option key={o} value={o} className="bg-white dark:bg-neutral-900">
                    {o}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-neutral-500 dark:text-neutral-400 block">Eye Shape</span>
              <select
                value={appearance.eyeShape}
                onChange={(e) => update('eyeShape', e.target.value as AvatarAppearance['eyeShape'])}
                className="w-full min-h-[36px] px-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
              >
                {EYE_SHAPE_OPTIONS.map((o) => (
                  <option key={o} value={o} className="bg-white dark:bg-neutral-900">
                    {o}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <label className="space-y-1">
              <span className="text-neutral-500 dark:text-neutral-400 block">Eyelid Type</span>
              <select
                value={appearance.eyelidShape}
                onChange={(e) => update('eyelidShape', e.target.value as AvatarAppearance['eyelidShape'])}
                className="w-full min-h-[36px] px-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
              >
                {EYELID_SHAPE_OPTIONS.map((o) => (
                  <option key={o} value={o} className="bg-white dark:bg-neutral-900">
                    {o === 'Auto' ? 'Auto (Mix)' : o}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-neutral-500 dark:text-neutral-400 block">Nose Shape</span>
              <select
                value={appearance.noseShape}
                onChange={(e) => update('noseShape', e.target.value as AvatarAppearance['noseShape'])}
                className="w-full min-h-[36px] px-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
              >
                {NOSE_SHAPE_OPTIONS.map((o) => (
                  <option key={o} value={o} className="bg-white dark:bg-neutral-900">
                    {o === 'Auto' ? 'Auto (Mix)' : o}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-neutral-500 dark:text-neutral-400 block">Lip Shape</span>
              <select
                value={appearance.lipShape}
                onChange={(e) => update('lipShape', e.target.value as AvatarAppearance['lipShape'])}
                className="w-full min-h-[36px] px-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
              >
                {LIP_SHAPE_OPTIONS.map((o) => (
                  <option key={o} value={o} className="bg-white dark:bg-neutral-900">
                    {o}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-neutral-500 dark:text-neutral-400 block">Eyewear</span>
              <select
                value={appearance.eyewear || 'None'}
                onChange={(e) => update('eyewear', e.target.value as AvatarAppearance['eyewear'])}
                className="w-full min-h-[36px] px-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
              >
                {EYEWEAR_OPTIONS.map((o) => (
                  <option key={o} value={o} className="bg-white dark:bg-neutral-900">
                    {o}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      {/* MAC Skin, Hair, Eye & Lip Palettes */}
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-neutral-500 dark:text-neutral-400 block">MAC Skin Tone (01-00 to 15-70)</span>
            <select
              value={appearance.skinDepth}
              onChange={(e) => update('skinDepth', e.target.value)}
              className="w-full min-h-[38px] px-2.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
            >
              {MAC_SKIN_DEPTH_LIST.map((item) => (
                <option key={item.code} value={item.code} className="bg-white dark:bg-neutral-900">
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-neutral-500 dark:text-neutral-400 block">Skin Undertone</span>
            <select
              value={appearance.skinUndertone}
              onChange={(e) => update('skinUndertone', e.target.value)}
              className="w-full min-h-[38px] px-2.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
            >
              {SKIN_UNDERTONE_LIST.map((u) => (
                <option key={u} value={u} className="bg-white dark:bg-neutral-900">
                  {u}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-neutral-500 dark:text-neutral-400 block">Hair Color</span>
            <select
              value={appearance.hairPreset}
              onChange={(e) => update('hairPreset', e.target.value)}
              className="w-full min-h-[38px] px-2.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
            >
              <option value="auto" className="bg-white dark:bg-neutral-900">
                Auto (From Phenotype Mix)
              </option>
              {hairGroups.map((grp) => (
                <optgroup key={grp} label={grp} className="bg-white dark:bg-neutral-900">
                  {Object.keys(HAIR_BASE_COLORS)
                    .filter((k) => k.startsWith(grp))
                    .map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-neutral-500 dark:text-neutral-400 block">Hair Undertone</span>
            <select
              value={appearance.hairUndertone}
              onChange={(e) => update('hairUndertone', e.target.value as 'Warm' | 'Neutral' | 'Cool')}
              className="w-full min-h-[38px] px-2.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
            >
              <option value="Warm" className="bg-white dark:bg-neutral-900">Warm</option>
              <option value="Neutral" className="bg-white dark:bg-neutral-900">Neutral</option>
              <option value="Cool" className="bg-white dark:bg-neutral-900">Cool</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-neutral-500 dark:text-neutral-400 block">Eye Color</span>
            <select
              value={appearance.eyePreset}
              onChange={(e) => update('eyePreset', e.target.value)}
              className="w-full min-h-[38px] px-2.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
            >
              <option value="auto" className="bg-white dark:bg-neutral-900">
                Auto (From Phenotype Mix)
              </option>
              <option value="Black" className="bg-white dark:bg-neutral-900">Black</option>
              {eyeGroups.map((grp) => (
                <optgroup key={grp} label={grp} className="bg-white dark:bg-neutral-900">
                  {Object.keys(EYE_BASE_COLORS)
                    .filter((k) => k.startsWith(grp))
                    .map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                </optgroup>
              ))}
              <option value="Violet" className="bg-white dark:bg-neutral-900">Violet</option>
              <option value="Amber" className="bg-white dark:bg-neutral-900">Amber (Warm only)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-neutral-500 dark:text-neutral-400 block">Eye Undertone</span>
            <select
              value={appearance.eyeUndertone}
              onChange={(e) => update('eyeUndertone', e.target.value as 'Warm' | 'Neutral' | 'Cool')}
              className="w-full min-h-[38px] px-2.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
            >
              <option value="Warm" className="bg-white dark:bg-neutral-900">Warm</option>
              <option value="Neutral" disabled={appearance.eyePreset === 'Amber'} className="bg-white dark:bg-neutral-900">
                Neutral
              </option>
              <option value="Cool" disabled={appearance.eyePreset === 'Amber'} className="bg-white dark:bg-neutral-900">
                Cool
              </option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-neutral-500 dark:text-neutral-400 block">Lip Color</span>
            <select
              value={appearance.lipPreset}
              onChange={(e) => update('lipPreset', e.target.value)}
              className="w-full min-h-[38px] px-2.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
            >
              <option value="auto" className="bg-white dark:bg-neutral-900">
                Auto (Natural Semi-Real)
              </option>
              {lipGroups.map((grp) => (
                <optgroup key={grp} label={grp === 'Orange' ? 'Orange (Warm only)' : grp} className="bg-white dark:bg-neutral-900">
                  {Object.keys(LIP_BASE_COLORS)
                    .filter((k) => k.startsWith(grp))
                    .map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-neutral-500 dark:text-neutral-400 block">Lip Undertone</span>
            <select
              value={appearance.lipUndertone}
              onChange={(e) => update('lipUndertone', e.target.value as 'Warm' | 'Neutral' | 'Cool')}
              className="w-full min-h-[38px] px-2.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
            >
              <option value="Warm" className="bg-white dark:bg-neutral-900">Warm</option>
              <option value="Neutral" disabled={appearance.lipPreset.startsWith('Orange')} className="bg-white dark:bg-neutral-900">
                Neutral
              </option>
              <option value="Cool" disabled={appearance.lipPreset.startsWith('Orange')} className="bg-white dark:bg-neutral-900">
                Cool
              </option>
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
