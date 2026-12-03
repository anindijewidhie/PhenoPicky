import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  Images,
  Loader2,
  Pause,
  Play,
  RotateCw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import {
  EYE_SHAPE_OPTIONS,
  FACE_SHAPE_OPTIONS,
  GENDER_OPTIONS,
  HAIRSTYLE_CATALOG,
  HAIR_LENGTH_TIERS,
  TOP_CATALOG,
  ZEPETO_ALLOWED_FACE_SHAPES,
  ZEPETO_MODE_CONSTRAINTS_SUMMARY,
  applyZepetoFeatureConstraints,
  getHairLengthTier,
  resolveAppearancePalette,
  resolveAppearancePaletteWithZepeto,
  resolveGenderPairTop,
} from '../data/palettes';
import {
  classifyPhenotypeOfficial,
  compareOfficialClassification,
  getOfficialBranchCatalog,
} from '../data/officialClassification';
import { ALL_PHENOTYPES, blendPhenotypes, getStyleNotes } from '../data/phenotypes';
import type {
  AvatarAppearance,
  CustomStudioConfig,
  DrawingGuideResponse,
  DrawingStyle,
  GuideOverlays,
  MixtureEntry,
  MorphoTraits,
  PhenotypeProfile,
  ViewAngle,
} from '../types/phenopicky';
import { PortraitCanvas, type PortraitCanvasHandle } from './PortraitCanvas';

interface DrawingStudioViewProps {
  mixture: MixtureEntry[];
  traits: MorphoTraits;
  appearance: AvatarAppearance;
  colors: { skinHex: string; hairHex: string; eyeHex: string };
  style: DrawingStyle;
  onStyleChange: (next: DrawingStyle) => void;
  onAppearanceChange: (next: AvatarAppearance) => void;
  onLoadPhenotypePreset: (profile: PhenotypeProfile) => void;
  onSavePicture: (title: string, dataUrl: string, summary: string) => void;
  onOpenGallery: () => void;
  defaultCelebName?: string | null;
  onRandomizeCeleb?: () => void;
  customConfig: CustomStudioConfig;
  onToggleLiveAnimation?: () => void;
  zepetoMode?: boolean;
  onToggleZepetoMode?: (enabled: boolean) => void;
}

const STYLE_CARDS: {
  id: DrawingStyle;
  label: string;
  subtitle: string;
  badge: string;
}[] = [
  {
    id: 'zepeto',
    label: 'ZEPETO 3D Portrait',
    subtitle: 'Friendly 3D style · All phenotypes',
    badge: '3D',
  },
  {
    id: 'atelier',
    label: 'Medical Atlas (Loomis)',
    subtitle: 'Lifelike anatomy · Fine planes',
    badge: 'Atlas',
  },
  {
    id: 'anime',
    label: 'Japanese Anime',
    subtitle: 'Cel-ink · Vertical anime iris',
    badge: 'JP Anime',
  },
  {
    id: 'manhwa',
    label: 'Korean Manhwa',
    subtitle: 'Webtoon · Jewel gradient eyes',
    badge: 'KR Manhwa',
  },
  {
    id: 'manhua',
    label: 'Chinese Manhua',
    subtitle: 'Donghua · Lifted brush ink',
    badge: 'CN Manhua',
  },
  {
    id: 'comic',
    label: 'Western Comic',
    subtitle: 'Bold ink · Chiaroscuro hatch',
    badge: 'Comic',
  },
  {
    id: 'disney',
    label: 'Disney Animation',
    subtitle: 'Warm ink · Appealing volume',
    badge: 'Disney',
  },
  {
    id: 'cartoonNetwork',
    label: 'Cartoon Network',
    subtitle: 'Thick graphic 2D · Geometric',
    badge: 'CN 2D',
  },
  {
    id: 'nickelodeon',
    label: 'Nickelodeon Toon',
    subtitle: 'Bouncy toon · Bold cel energy',
    badge: 'Nick',
  },
  {
    id: 'indie',
    label: 'Indie Animation',
    subtitle: 'Textured ink · Painterly wash',
    badge: 'Indie',
  },
  {
    id: 'chibi',
    label: 'Chibi / SD',
    subtitle: 'Compressed thirds · Big iris',
    badge: 'Chibi',
  },
];

const MINI_STYLE_GUIDES: GuideOverlays = {
  cranialSphere: false,
  thirdsAndFifths: false,
  calipers: false,
  landmarkPins: false,
  jawPlanes: false,
  subsurfacePlanes: true,
};

export function DrawingStudioView({
  mixture,
  traits,
  appearance,
  colors,
  style,
  onStyleChange,
  onAppearanceChange,
  onLoadPhenotypePreset,
  onSavePicture,
  onOpenGallery,
  defaultCelebName,
  onRandomizeCeleb,
  customConfig,
  onToggleLiveAnimation,
  zepetoMode = customConfig.zepetoMode !== false,
  onToggleZepetoMode,
}: DrawingStudioViewProps) {
  const canvasRef = useRef<PortraitCanvasHandle | null>(null);
  const [viewAngle, setViewAngle] = useState<ViewAngle>('dual');
  const [turntableActive, setTurntableActive] = useState(false);
  const [exportFormat, setExportFormat] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [guides, setGuides] = useState<GuideOverlays>({
    cranialSphere: true,
    thirdsAndFifths: true,
    calipers: true,
    landmarkPins: true,
    jawPlanes: true,
    subsurfacePlanes: true,
  });

  const [characterNotes, setCharacterNotes] = useState('');
  const [aiGuide, setAiGuide] = useState<DrawingGuideResponse | null>(null);
  const [guideLoading, setGuideLoading] = useState(false);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  // Optional automated turnaround cycle for animated Drawing Studio study
  useEffect(() => {
    if (!turntableActive) return;
    const sequence: ViewAngle[] = ['front', 'threeQuarter', 'profile', 'threeQuarterRight', 'profileRight'];
    const id = window.setInterval(() => {
      setViewAngle((prev) => {
        const idx = sequence.indexOf(prev);
        return sequence[(idx + 1) % sequence.length];
      });
    }, 2200);
    return () => window.clearInterval(id);
  }, [turntableActive]);

  const blended = useMemo(() => blendPhenotypes(mixture), [mixture]);
  const effectiveAppearance = useMemo(
    () => (zepetoMode ? applyZepetoFeatureConstraints(appearance, traits) : appearance),
    [appearance, traits, zepetoMode],
  );
  const rawPalette = useMemo(
    () => resolveAppearancePalette(colors, effectiveAppearance),
    [colors, effectiveAppearance],
  );
  const resolvedPalette = useMemo(
    () => resolveAppearancePaletteWithZepeto(colors, effectiveAppearance, zepetoMode),
    [colors, effectiveAppearance, zepetoMode],
  );
  const zepetoCardAppearance = useMemo(
    () => applyZepetoFeatureConstraints(appearance, traits),
    [appearance, traits],
  );
  const zepetoCardPalette = useMemo(
    () => resolveAppearancePaletteWithZepeto(colors, zepetoCardAppearance, true),
    [colors, zepetoCardAppearance],
  );
  const localStyleNotes = useMemo(
    () => getStyleNotes(style, traits),
    [style, traits],
  );

  const toggleGuide = (key: keyof GuideOverlays) => {
    setGuides((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const generateAiGuide = async () => {
    setGuideLoading(true);
    setGuideError(null);
    try {
      const styleMeta = STYLE_CARDS.find((s) => s.id === style);
      const res = await fetch('/api/drawing-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mixtureSummary: `${blended.summaryLabel} (${appearance.gender}, ${appearance.hairstyle})`,
          style: styleMeta?.label || style,
          viewAngle,
          traits,
          characterNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate drawing guide.');
      setAiGuide(data as DrawingGuideResponse);
    } catch (err) {
      setGuideError(err instanceof Error ? err.message : 'Failed to load custom drawing guide.');
    } finally {
      setGuideLoading(false);
    }
  };

  const handleSavePicture = () => {
    const dataUrl = canvasRef.current?.toDataURL(exportFormat, 2);
    if (!dataUrl) return;
    const styleLabel = STYLE_CARDS.find((s) => s.id === style)?.label || style;
    const ext = exportFormat === 'image/png' ? 'png' : 'jpg';
    onSavePicture(`${styleLabel} Blueprint`, dataUrl, blended.summaryLabel);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `phenopicky-blueprint-${style}-${viewAngle}.${ext}`;
    a.click();
    setSavedToast(`Blueprint saved as ${ext.toUpperCase()} & added to Gallery!`);
    setTimeout(() => setSavedToast(null), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Multi-Style Character Construction · {defaultCelebName ? `${defaultCelebName} · ` : ''}{blended.summaryLabel}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-balance">
            Character Drawing &amp; Blueprint Studio
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onToggleZepetoMode && (
            <button
              type="button"
              role="switch"
              aria-checked={zepetoMode}
              onClick={() => onToggleZepetoMode(!zepetoMode)}
              className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold border flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                zepetoMode
                  ? 'border-red-500/80 bg-red-600/15 text-red-600 dark:text-red-400'
                  : 'border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 text-neutral-700 dark:text-neutral-300'
              }`}
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <span
                className={`inline-flex items-center w-8 h-4 rounded-full p-0.5 transition-colors ${
                  zepetoMode ? 'bg-red-600' : 'bg-neutral-400 dark:bg-neutral-600'
                }`}
              >
                <span
                  className={`w-3 h-3 rounded-full bg-white transition-transform ${
                    zepetoMode ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
              <span>ZEPETO Mode: {zepetoMode ? 'ON' : 'OFF'}</span>
            </button>
          )}
          {onRandomizeCeleb && (
            <button
              type="button"
              onClick={onRandomizeCeleb}
              className="min-h-[40px] px-3.5 py-2 text-xs font-medium border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <Shuffle className="w-3.5 h-3.5" style={{ color: 'var(--pp-secondary)' }} />
              <span>Random Celeb</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenGallery}
            className="min-h-[40px] px-3.5 py-2 text-xs font-medium border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <Images className="w-3.5 h-3.5" />
            <span>Gallery</span>
          </button>
          <select
            aria-label="Export image format"
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value as 'image/png' | 'image/jpeg')}
            className="min-h-[40px] px-2.5 text-xs bg-white dark:bg-[#131317] border border-black/15 dark:border-white/15"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <option value="image/png">PNG (HD 2x)</option>
            <option value="image/jpeg">JPEG (HD 2x)</option>
          </select>
          <button
            type="button"
            onClick={handleSavePicture}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold text-black flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--pp-secondary)', borderRadius: 'var(--pp-radius)' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save Blueprint Picture</span>
          </button>
        </div>
      </div>

      {savedToast && (
        <div className="px-4 py-2.5 text-xs font-semibold border border-yellow-500/60 bg-yellow-500/10 text-yellow-500" style={{ borderRadius: 'var(--pp-radius)' }}>
          {savedToast}
        </div>
      )}

      {/* Style Reference Selector Strip — Live Phenotype-Adapted Previews Across All 5 Styles */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block">
            Select Target Drawing Style (Adapted Live to {blended.summaryLabel})
          </span>
          {zepetoMode && (
            <span className="text-[11px] font-medium text-red-600 dark:text-red-400">
              ZEPETO Mode active · 100% likeness constraints &amp; palette mapping applied
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2.5">
          {STYLE_CARDS.map((card) => {
            const active = style === card.id;
            const isCardZepeto = card.id === 'zepeto';
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  if (isCardZepeto && onToggleZepetoMode && !zepetoMode) {
                    onToggleZepetoMode(true);
                  } else {
                    onStyleChange(card.id);
                  }
                }}
                className={`text-left border overflow-hidden transition-all cursor-pointer ${
                  active
                    ? 'border-red-600 ring-1 ring-red-600'
                    : 'border-black/10 dark:border-white/10 hover:border-yellow-500/70'
                }`}
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                <div className="aspect-[16/10] w-full bg-neutral-950 overflow-hidden pointer-events-none">
                  <PortraitCanvas
                    traits={traits}
                    appearance={isCardZepeto ? zepetoCardAppearance : appearance}
                    colors={isCardZepeto ? zepetoCardPalette : rawPalette}
                    style={card.id}
                    viewAngle="front"
                    guides={MINI_STYLE_GUIDES}
                    customConfig={customConfig}
                    animate={false}
                    zepetoMapped={isCardZepeto}
                    compact
                  />
                </div>
                <div className="p-2 bg-white dark:bg-[#131317]">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-semibold truncate">{card.label}</p>
                    {isCardZepeto && zepetoMode ? (
                      <span className="text-[10px] font-mono-num font-semibold text-red-600 dark:text-red-400 shrink-0">
                        100%
                      </span>
                    ) : (
                      <span className="text-[9px] font-mono-num text-neutral-500 dark:text-neutral-400 shrink-0">
                        {card.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-neutral-500 dark:text-neutral-400 truncate">
                    {card.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Blueprint Canvas + Artist Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div
            className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] overflow-hidden"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <div className="px-4 py-3 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1 bg-black/5 dark:bg-white/5 p-1 rounded-md">
                {(
                  [
                    { id: 'dual', label: 'Dual Blueprint' },
                    { id: 'front', label: 'Front View' },
                    { id: 'threeQuarter', label: '3/4 Left' },
                    { id: 'threeQuarterRight', label: '3/4 Right' },
                    { id: 'profile', label: 'Profile L' },
                    { id: 'profileRight', label: 'Profile R' },
                  ] as { id: ViewAngle; label: string }[]
                ).map((ang) => (
                  <button
                    key={ang.id}
                    type="button"
                    onClick={() => {
                      setTurntableActive(false);
                      setViewAngle(ang.id);
                    }}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer ${
                      viewAngle === ang.id
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                        : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {ang.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onToggleLiveAnimation && (
                  <button
                    type="button"
                    onClick={onToggleLiveAnimation}
                    className="px-2.5 py-1.5 text-xs font-semibold border border-black/15 dark:border-white/15 rounded-md flex items-center gap-1.5 cursor-pointer"
                  >
                    {customConfig.liveAnimation ? (
                      <Pause className="w-3.5 h-3.5" style={{ color: 'var(--pp-accent)' }} />
                    ) : (
                      <Play className="w-3.5 h-3.5" style={{ color: 'var(--pp-secondary)' }} />
                    )}
                    <span>Anim: {customConfig.liveAnimation ? 'ON' : 'OFF'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setTurntableActive((v) => !v)}
                  className={`px-2.5 py-1.5 text-xs font-semibold border rounded-md flex items-center gap-1.5 cursor-pointer ${
                    turntableActive
                      ? 'border-yellow-500 bg-yellow-500/15 text-yellow-500'
                      : 'border-black/15 dark:border-white/15 text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  <RotateCw className={`w-3.5 h-3.5 ${turntableActive ? 'animate-spin' : ''}`} />
                  <span>{turntableActive ? 'Turnaround ON' : 'Turnaround'}</span>
                </button>

                <div className="flex items-center gap-1.5 text-xs font-mono-num pl-1">
                  {zepetoMode && (
                    <span className="text-[10px] font-semibold text-red-600 dark:text-red-400 pr-0.5">
                      ZEPETO
                    </span>
                  )}
                  <span title={`Skin: ${resolvedPalette.skinHex}`} className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: resolvedPalette.skinHex }} />
                  <span title={`Hair: ${resolvedPalette.hairHex}`} className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: resolvedPalette.hairHex }} />
                  <span title={`Eye: ${resolvedPalette.eyeHex}`} className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: resolvedPalette.eyeHex }} />
                  <span title={`Lip: ${resolvedPalette.lipHex}`} className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: resolvedPalette.lipHex }} />
                </div>
              </div>
            </div>

            <div className="aspect-[16/10] w-full">
              <PortraitCanvas
                ref={canvasRef}
                traits={traits}
                appearance={effectiveAppearance}
                colors={resolvedPalette}
                style={style}
                viewAngle={viewAngle}
                guides={guides}
                customConfig={customConfig}
                animate
                zepetoMapped={zepetoMode}
                caption={blended.summaryLabel}
              />
            </div>

            <div className="p-3 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center gap-2">
              {(
                [
                  { key: 'thirdsAndFifths', label: 'Loomis Lines' },
                  { key: 'cranialSphere', label: 'Cranial Sphere' },
                  { key: 'subsurfacePlanes', label: '3D Blush & Planes' },
                  { key: 'jawPlanes', label: 'Jaw Frame' },
                  { key: 'landmarkPins', label: 'Landmarks' },
                ] as const
              ).map((item) => {
                const enabled = guides[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleGuide(item.key)}
                    className={`min-h-[34px] px-3 py-1 text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
                      enabled
                        ? 'border-yellow-500/80 bg-yellow-500/10 text-neutral-950 dark:text-white'
                        : 'border-black/10 dark:border-white/10 text-neutral-500'
                    }`}
                    style={{ borderRadius: 'var(--pp-radius)' }}
                  >
                    {enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          {/* Quick Preset, Gender, Hairstyle, Face & Eye Switcher */}
          <div
            className="p-4 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-3 text-xs"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Quick Phenotype &amp; Character Styling</h2>
              {onToggleZepetoMode && (
                <button
                  type="button"
                  onClick={() => onToggleZepetoMode(!zepetoMode)}
                  className={`px-2 py-0.5 text-[10px] font-semibold border cursor-pointer ${
                    zepetoMode
                      ? 'border-red-500/70 bg-red-600/12 text-red-600 dark:text-red-400'
                      : 'border-black/15 dark:border-white/15 text-neutral-500'
                  }`}
                  style={{ borderRadius: 'var(--pp-radius)' }}
                >
                  {zepetoMode ? 'ZEPETO Mode ON' : 'ZEPETO Mode OFF'}
                </button>
              )}
            </div>
            {zepetoMode && (
              <div
                className="p-2.5 border border-red-500/30 bg-red-600/5 space-y-1 text-[11px]"
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                <p className="font-semibold text-red-600 dark:text-red-400">
                  ZEPETO 100% Likeness Standard Active
                </p>
                {ZEPETO_MODE_CONSTRAINTS_SUMMARY.map((line) => (
                  <p key={line} className="text-neutral-600 dark:text-neutral-300">
                    · {line}
                  </p>
                ))}
              </div>
            )}
            <label className="space-y-1 block">
              <span className="text-neutral-500 dark:text-neutral-400 block">Load Official World Phenotype</span>
              <select
                value={mixture[0]?.phenotypeId || ALL_PHENOTYPES[0].id}
                onChange={(e) => {
                  const found = ALL_PHENOTYPES.find((p) => p.id === e.target.value);
                  if (found) onLoadPhenotypePreset(found);
                }}
                className="w-full min-h-[38px] px-2.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
              >
                {getOfficialBranchCatalog().map((b) => {
                  const items = ALL_PHENOTYPES.filter(
                    (p) => classifyPhenotypeOfficial(p).branchId === b.branchId,
                  ).sort(compareOfficialClassification);
                  if (items.length === 0) return null;
                  return (
                    <optgroup key={b.branchId} label={b.label} className="bg-white dark:bg-neutral-900">
                      {items.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.macroRegion})
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-neutral-500 dark:text-neutral-400 block">Gender</span>
                <select
                  value={appearance.gender}
                  onChange={(e) => {
                    const nextGender = e.target.value as AvatarAppearance['gender'];
                    const metaCurrent = HAIRSTYLE_CATALOG.find((h) => h.id === appearance.hairstyle);
                    let nextHair = appearance.hairstyle;
                    if (nextGender === 'Masculine' && metaCurrent?.category === "Women's") {
                      nextHair = metaCurrent.counterpart || 'Classic Side Part / Fade';
                    } else if (nextGender === 'Feminine' && metaCurrent?.category === "Men's") {
                      nextHair = metaCurrent.counterpart || 'Feathered Beach Waves';
                    }
                    const nextMeta = HAIRSTYLE_CATALOG.find((h) => h.id === nextHair);
                    onAppearanceChange({
                      ...appearance,
                      gender: nextGender,
                      hairstyle: nextHair,
                      hairLength:
                        nextHair !== appearance.hairstyle && nextMeta
                          ? nextMeta.defaultLength
                          : appearance.hairLength,
                      topStyle: resolveGenderPairTop(appearance.topStyle, nextGender),
                    });
                  }}
                  className="w-full min-h-[36px] px-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
                >
                  {GENDER_OPTIONS.map((g) => (
                    <option key={g.value} value={g.value} className="bg-white dark:bg-neutral-900">
                      {g.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-neutral-500 dark:text-neutral-400 block">Hairstyle (Men/Women)</span>
                <select
                  value={appearance.hairstyle}
                  onChange={(e) => {
                    const chosenId = e.target.value as AvatarAppearance['hairstyle'];
                    const meta = HAIRSTYLE_CATALOG.find((h) => h.id === chosenId);
                    onAppearanceChange({
                      ...appearance,
                      hairstyle: chosenId,
                      hairLength: meta ? meta.defaultLength : appearance.hairLength,
                    });
                  }}
                  className="w-full min-h-[36px] px-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
                >
                  {(["Women's", "Men's", 'Unisex & Textured'] as const).map((cat) => (
                    <optgroup key={cat} label={cat} className="bg-white dark:bg-neutral-900">
                      {HAIRSTYLE_CATALOG.filter((h) => h.category === cat).map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.id}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-neutral-500 dark:text-neutral-400 block">
                  Face Shape {zepetoMode ? '(ZEPETO)' : ''}
                </span>
                <select
                  value={effectiveAppearance.faceShape}
                  onChange={(e) =>
                    onAppearanceChange({ ...appearance, faceShape: e.target.value as AvatarAppearance['faceShape'] })
                  }
                  className="w-full min-h-[36px] px-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
                >
                  {(zepetoMode ? ZEPETO_ALLOWED_FACE_SHAPES : FACE_SHAPE_OPTIONS).map((f) => (
                    <option key={f} value={f} className="bg-white dark:bg-neutral-900">
                      {f}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-neutral-500 dark:text-neutral-400 block">Eye Shape</span>
                <select
                  value={appearance.eyeShape}
                  onChange={(e) =>
                    onAppearanceChange({ ...appearance, eyeShape: e.target.value as AvatarAppearance['eyeShape'] })
                  }
                  className="w-full min-h-[36px] px-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
                >
                  {EYE_SHAPE_OPTIONS.map((es) => (
                    <option key={es} value={es} className="bg-white dark:bg-neutral-900">
                      {es}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 col-span-2">
                <span className="text-neutral-500 dark:text-neutral-400 block">Top Outfit (Men / Women / Unisex)</span>
                <select
                  value={appearance.topStyle}
                  onChange={(e) =>
                    onAppearanceChange({ ...appearance, topStyle: e.target.value as AvatarAppearance['topStyle'] })
                  }
                  className="w-full min-h-[36px] px-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg"
                >
                  {(["Women's", "Men's", 'Unisex'] as const).map((cat) => (
                    <optgroup key={cat} label={cat} className="bg-white dark:bg-neutral-900">
                      {TOP_CATALOG.filter((t) => t.category === cat).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.id}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-neutral-500 dark:text-neutral-400">Hair Length</span>
                <span className="font-mono-num font-semibold" style={{ color: 'var(--pp-secondary)' }}>
                  {getHairLengthTier(appearance.hairLength)}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {HAIR_LENGTH_TIERS.map((tier) => {
                  const active = getHairLengthTier(appearance.hairLength) === tier.tier;
                  return (
                    <button
                      key={tier.tier}
                      type="button"
                      onClick={() => onAppearanceChange({ ...appearance, hairLength: tier.value })}
                      className={`py-1 px-1 text-[10px] font-medium border cursor-pointer ${
                        active
                          ? 'text-white border-transparent font-semibold'
                          : 'border-black/10 dark:border-white/15 text-neutral-500 dark:text-neutral-300'
                      }`}
                      style={{
                        backgroundColor: active ? 'var(--pp-accent)' : undefined,
                        borderRadius: 'var(--pp-radius)',
                      }}
                    >
                      {tier.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Style Construction Notes */}
          <div
            className="p-4 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-3"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <h2 className="text-sm font-semibold">Artist Construction Notes</h2>
            <ul className="space-y-2 text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
              {localStyleNotes.map((note, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="font-mono-num font-bold shrink-0" style={{ color: 'var(--pp-accent)' }}>
                    0{idx + 1}.
                  </span>
                  <span>{note}</span>
                </li>
              ))}
            </ul>
            <ul className="space-y-1.5 pt-2 border-t border-black/10 dark:border-white/10 text-xs text-neutral-500 dark:text-neutral-400">
              {blended.drawingCues.map((cue, idx) => (
                <li key={idx}>· {cue}</li>
              ))}
            </ul>
          </div>

          {/* Custom AI Character Drawing Breakdown */}
          <div
            className="p-4 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-3"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <h2 className="text-sm font-semibold">AI Custom Drawing Breakdown</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={characterNotes}
                onChange={(e) => setCharacterNotes(e.target.value)}
                placeholder="Character mood/concept..."
                className="flex-1 min-h-[38px] px-3 text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-lg focus:outline-none focus:border-yellow-500"
              />
              <button
                type="button"
                disabled={guideLoading}
                onClick={generateAiGuide}
                className="min-h-[38px] px-3.5 text-xs font-semibold text-white flex items-center gap-1.5 disabled:opacity-60 cursor-pointer shrink-0"
                style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
              >
                {guideLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{guideLoading ? '...' : 'Generate'}</span>
              </button>
            </div>
            {guideError && <p className="text-xs text-red-500">{guideError}</p>}
            {aiGuide && (
              <div className="space-y-3 pt-2 border-t border-black/10 dark:border-white/10">
                <p className="text-xs font-semibold" style={{ color: 'var(--pp-secondary)' }}>
                  {aiGuide.styleTitle}
                </p>
                <div className="space-y-2">
                  {aiGuide.constructionSteps.map((step) => (
                    <div key={step.stepNumber} className="text-xs">
                      <span className="font-semibold">
                        0{step.stepNumber}. {step.title}:
                      </span>{' '}
                      <span className="text-neutral-600 dark:text-neutral-300">{step.instruction}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
