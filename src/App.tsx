import React, { useEffect, useRef, useState } from 'react';
import { CustomizeDrawer } from './components/CustomizeDrawer';
import { DrawingStudioView } from './components/DrawingStudioView';
import { FaceScannerView } from './components/FaceScannerView';
import { MixtureLabView } from './components/MixtureLabView';
import { PhenotypeAtlasView } from './components/PhenotypeAtlasView';
import { PictureGalleryModal } from './components/PictureGalleryModal';
import { TopBar } from './components/TopBar';
import {
  DEFAULT_APPEARANCE,
  applyZepetoFeatureConstraints,
  resolveAppearancePaletteWithZepeto,
} from './data/palettes';
import {
  applyPhenotypeHairToAppearance,
  resolveMixtureHairAppearance,
  resolvePhenotypeHairAppearance,
} from './data/phenotypeHairstyles';
import {
  DEFAULT_POPE_LEO_PRESET,
  pickRandomCelebPreset,
  resolveCelebSessionData,
} from './data/celebPresets';
import { ALL_PHENOTYPES, blendPhenotypes } from './data/phenotypes';
import type {
  AnalysisResult,
  AppSection,
  AvatarAppearance,
  CustomStudioConfig,
  DrawingStyle,
  MixtureEntry,
  MorphoTraits,
  PhenotypeProfile,
  SavedCharacter,
  SavedPicture,
  UploadedPhoto,
} from './types/phenopicky';

const DEFAULT_CONFIG: CustomStudioConfig = {
  themeMode: 'noir',
  accentColor: '#dc2626',
  secondaryColor: '#eab308',
  guideLineColor: 'contrast',
  guideOpacity: 75,
  inkStrokeWidth: 2,
  cornerRadius: 10,
  gridVisible: true,
  compactControls: false,
  fontScale: 1,
  liveAnimation: true,
  performanceMode: 'auto',
  zepetoMode: true,
};

const CONFIG_STORAGE_KEY = 'phenopicky_studio_config_v1';
const SAVED_CHARS_STORAGE_KEY = 'phenopicky_saved_characters_v1';
const SAVED_PICTURES_STORAGE_KEY = 'phenopicky_saved_pictures_v1';

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('scanner');
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);

  const [initialCeleb] = useState(() => resolveCelebSessionData(DEFAULT_POPE_LEO_PRESET));
  const [activeCeleb, setActiveCeleb] = useState<{
    id: string;
    name: string;
    regionHint: string;
  } | null>({
    id: initialCeleb.preset.id,
    name: initialCeleb.preset.name,
    regionHint: initialCeleb.preset.regionHint,
  });

  const [customConfig, setCustomConfig] = useState<CustomStudioConfig>(() => {
    try {
      const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (raw) return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_CONFIG;
  });

  const [appearance, setAppearance] = useState<AvatarAppearance>(() => initialCeleb.appearance);
  const manualHairOverrideRef = useRef<boolean>(false);

  const [savedCharacters, setSavedCharacters] = useState<SavedCharacter[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_CHARS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedCharacter[];
        return parsed.map((char) => ({
          ...char,
          appearance: { ...DEFAULT_APPEARANCE, ...(char.appearance || {}) },
          lipHex: char.lipHex || '#b46266',
        }));
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [savedPictures, setSavedPictures] = useState<SavedPicture[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_PICTURES_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as SavedPicture[];
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);

  const [mixture, setMixture] = useState<MixtureEntry[]>(() => initialCeleb.mixture);
  const [traits, setTraits] = useState<MorphoTraits>(() => initialCeleb.traits);
  const [colors, setColors] = useState<{ skinHex: string; hairHex: string; eyeHex: string }>(
    () => initialCeleb.colors,
  );
  const [drawingStyle, setDrawingStyle] = useState<DrawingStyle>('zepeto');

  // Sync customizable CSS variables and dark mode class
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', customConfig.themeMode !== 'paper');
    root.style.setProperty('--pp-accent', customConfig.accentColor);
    root.style.setProperty('--pp-secondary', customConfig.secondaryColor);
    root.style.setProperty('--pp-radius', `${customConfig.cornerRadius}px`);
    root.style.fontSize = `${Math.round(customConfig.fontScale * 16)}px`;
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(customConfig));
    } catch {
      // ignore storage errors
    }
  }, [customConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_CHARS_STORAGE_KEY, JSON.stringify(savedCharacters));
    } catch {
      // ignore storage errors
    }
  }, [savedCharacters]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_PICTURES_STORAGE_KEY, JSON.stringify(savedPictures));
    } catch {
      // ignore storage quota errors by keeping latest subset if needed
      try {
        localStorage.setItem(SAVED_PICTURES_STORAGE_KEY, JSON.stringify(savedPictures.slice(0, 8)));
      } catch {
        // ignore
      }
    }
  }, [savedPictures]);

  const isZepetoModeActive = customConfig.zepetoMode !== false;

  const handleAppearanceChange = (next: AvatarAppearance) => {
    const genderChanged = next.gender !== appearance.gender;
    const hairStyleChanged = next.hairstyle !== appearance.hairstyle;

    if (genderChanged && !activeCeleb && !manualHairOverrideRef.current) {
      const spec = resolveMixtureHairAppearance(mixture, next.gender, traits.hairCurl);
      const nextWithHair = applyPhenotypeHairToAppearance(next, spec);
      setAppearance(isZepetoModeActive ? applyZepetoFeatureConstraints(nextWithHair, traits) : nextWithHair);
      return;
    }

    if (!genderChanged && hairStyleChanged) {
      manualHairOverrideRef.current = next !== DEFAULT_APPEARANCE;
    }

    setAppearance(isZepetoModeActive ? applyZepetoFeatureConstraints(next, traits) : next);
  };

  const handleRandomizeCeleb = () => {
    manualHairOverrideRef.current = false;
    const picked = resolveCelebSessionData(pickRandomCelebPreset(activeCeleb?.id));
    setMixture(picked.mixture);
    setTraits(picked.traits);
    setColors(picked.colors);
    setAppearance(
      isZepetoModeActive
        ? applyZepetoFeatureConstraints(picked.appearance, picked.traits, { resetMorphsToAuto: true })
        : picked.appearance,
    );
    setActiveCeleb({
      id: picked.preset.id,
      name: picked.preset.name,
      regionHint: picked.preset.regionHint,
    });
  };

  const handleResetDefaultCeleb = () => {
    manualHairOverrideRef.current = false;
    const picked = resolveCelebSessionData(DEFAULT_POPE_LEO_PRESET);
    setMixture(picked.mixture);
    setTraits(picked.traits);
    setColors(picked.colors);
    setAppearance(
      isZepetoModeActive
        ? applyZepetoFeatureConstraints(picked.appearance, picked.traits, { resetMorphsToAuto: true })
        : picked.appearance,
    );
    setActiveCeleb({
      id: picked.preset.id,
      name: picked.preset.name,
      regionHint: picked.preset.regionHint,
    });
  };

  const handleMixtureChange = (nextMix: MixtureEntry[], autoApplyBlend = true) => {
    const prevDominant = [...mixture]
      .filter((m) => m.weight > 0)
      .sort((a, b) => b.weight - a.weight)[0]?.phenotypeId;
    const nextDominant = [...nextMix]
      .filter((m) => m.weight > 0)
      .sort((a, b) => b.weight - a.weight)[0]?.phenotypeId;
    const wasCeleb = activeCeleb !== null;

    setActiveCeleb(null);
    setMixture(nextMix);
    if (autoApplyBlend) {
      const blended = blendPhenotypes(nextMix);
      setTraits(blended.traits);
      setColors({
        skinHex: blended.skinHex,
        hairHex: blended.hairHex,
        eyeHex: blended.eyeHex,
      });
      const curlShifted = Math.abs(blended.traits.hairCurl - traits.hairCurl) >= 16;
      if (wasCeleb || prevDominant !== nextDominant || curlShifted || !manualHairOverrideRef.current) {
        manualHairOverrideRef.current = false;
        const spec = resolveMixtureHairAppearance(nextMix, appearance.gender, blended.traits.hairCurl);
        setAppearance((prev) => {
          const updated = applyPhenotypeHairToAppearance(prev, spec);
          return isZepetoModeActive
            ? applyZepetoFeatureConstraints(updated, blended.traits, { resetMorphsToAuto: true })
            : updated;
        });
      }
    }
  };

  const handleApplyFromScan = (
    nextMix: MixtureEntry[],
    nextTraits: MorphoTraits,
    nextColors: { skinHex: string; hairHex: string; eyeHex: string },
    targetSection: 'mixer' | 'studio',
  ) => {
    manualHairOverrideRef.current = false;
    setActiveCeleb(null);
    setMixture(nextMix);
    setTraits(nextTraits);
    setColors(nextColors);
    const spec = resolveMixtureHairAppearance(nextMix, appearance.gender, nextTraits.hairCurl);
    setAppearance((prev) => {
      const updated = applyPhenotypeHairToAppearance(prev, spec);
      return isZepetoModeActive
        ? applyZepetoFeatureConstraints(updated, nextTraits, { resetMorphsToAuto: true })
        : updated;
    });
    setActiveSection(targetSection);
  };

  const handleLoadPhenotypePreset = (profile: PhenotypeProfile) => {
    manualHairOverrideRef.current = false;
    setActiveCeleb(null);
    setMixture([{ phenotypeId: profile.id, weight: 100 }]);
    setTraits({ ...profile.traits });
    setColors({
      skinHex: profile.skinHex,
      hairHex: profile.hairHex,
      eyeHex: profile.eyeHex,
    });
    setAppearance((prev) => {
      const spec = resolvePhenotypeHairAppearance(profile, prev.gender);
      const nextApp: AvatarAppearance = {
        ...prev,
        ...spec,
        faceShape: 'Auto',
        eyelidShape: 'Auto',
        noseShape: 'Auto',
        eyewear: 'None',
        skinDepth: 'auto',
        skinUndertone: 'Neutral',
        hairPreset: 'auto',
        hairUndertone: 'Neutral',
        eyePreset: 'auto',
        eyeUndertone: 'Neutral',
        lipPreset: 'auto',
        lipUndertone: 'Neutral',
      };
      return isZepetoModeActive
        ? applyZepetoFeatureConstraints(nextApp, profile.traits, { resetMorphsToAuto: true })
        : nextApp;
    });
  };

  const handleSelectProfileForDrawing = (profile: PhenotypeProfile) => {
    handleLoadPhenotypePreset(profile);
    setActiveSection('studio');
  };

  const handleAddProfileToMixture = (profile: PhenotypeProfile) => {
    setActiveCeleb(null);
    const exists = mixture.some((m) => m.phenotypeId === profile.id);
    let nextMix: MixtureEntry[];
    if (exists) {
      nextMix = mixture;
    } else if (mixture.length >= 5) {
      nextMix = [...mixture.slice(0, 4), { phenotypeId: profile.id, weight: 25 }];
    } else {
      nextMix = [...mixture, { phenotypeId: profile.id, weight: 30 }];
    }
    handleMixtureChange(nextMix, true);
    setActiveSection('mixer');
  };

  const handleSaveCharacter = (name: string, notes: string, thumbnailDataUrl?: string) => {
    const resolved = resolveAppearancePaletteWithZepeto(colors, appearance, isZepetoModeActive);
    const newChar: SavedCharacter = {
      id: `char-${Date.now()}`,
      name,
      createdAt: new Date().toISOString(),
      mixture,
      traits,
      appearance: { ...appearance },
      skinHex: resolved.skinHex,
      hairHex: resolved.hairHex,
      eyeHex: resolved.eyeHex,
      lipHex: resolved.lipHex,
      style: drawingStyle,
      notes,
      thumbnailDataUrl,
    };
    setSavedCharacters((prev) => [newChar, ...prev]);
  };

  const handleLoadCharacter = (char: SavedCharacter) => {
    manualHairOverrideRef.current = true;
    setActiveCeleb(null);
    setMixture(char.mixture);
    setTraits(char.traits);
    setAppearance({ ...DEFAULT_APPEARANCE, ...(char.appearance || {}) });
    setColors({
      skinHex: char.skinHex,
      hairHex: char.hairHex,
      eyeHex: char.eyeHex,
    });
    setDrawingStyle(char.style);
  };

  const handleDeleteCharacter = (id: string) => {
    setSavedCharacters((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSavePicture = (title: string, dataUrl: string, summary: string) => {
    const newPic: SavedPicture = {
      id: `pic-${Date.now()}`,
      title,
      createdAt: new Date().toISOString(),
      dataUrl,
      style: drawingStyle,
      summary,
    };
    setSavedPictures((prev) => [newPic, ...prev].slice(0, 24));
  };

  const handleDeletePicture = (id: string) => {
    setSavedPictures((prev) => prev.filter((p) => p.id !== id));
  };

  const handleToggleLiveAnimation = () => {
    setCustomConfig((prev) => ({ ...prev, liveAnimation: !prev.liveAnimation }));
  };

  const handleToggleZepetoMode = (enabled: boolean) => {
    setCustomConfig((prev) => ({ ...prev, zepetoMode: enabled }));
    if (enabled) {
      setDrawingStyle('zepeto');
      setAppearance((prev) =>
        applyZepetoFeatureConstraints(prev, traits, { resetMorphsToAuto: true }),
      );
    }
  };

  const handleStyleChange = (nextStyle: DrawingStyle) => {
    setDrawingStyle(nextStyle);
    if (nextStyle !== 'zepeto' && isZepetoModeActive) {
      setCustomConfig((prev) => ({ ...prev, zepetoMode: false }));
    }
  };

  const pageBackgroundClass =
    customConfig.themeMode === 'paper'
      ? 'bg-[#faf9f6] text-neutral-900'
      : customConfig.themeMode === 'crimson'
      ? 'bg-[#0d0809] text-stone-100'
      : customConfig.themeMode === 'ochre'
      ? 'bg-[#0b0a07] text-stone-100'
      : 'bg-[#09090b] text-stone-100';

  return (
    <div className={`min-h-screen flex flex-col transition-colors ${pageBackgroundClass}`}>
      <TopBar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onOpenCustomize={() => setCustomizeOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 md:py-8 pb-24 md:pb-12">
        {activeSection === 'scanner' && (
          <FaceScannerView
            photos={photos}
            onPhotosChange={setPhotos}
            analysis={analysis}
            onAnalysisComplete={setAnalysis}
            onApplyToMixture={handleApplyFromScan}
            onSavePicture={handleSavePicture}
            traits={traits}
            appearance={appearance}
            colors={colors}
            onAppearanceChange={handleAppearanceChange}
            onColorsChange={setColors}
            defaultCelebName={activeCeleb?.name ?? null}
            onRandomizeCeleb={handleRandomizeCeleb}
            onResetDefaultCeleb={handleResetDefaultCeleb}
            customConfig={customConfig}
          />
        )}

        {activeSection === 'atlas' && (
          <PhenotypeAtlasView
            appearance={appearance}
            onSelectForDrawing={handleSelectProfileForDrawing}
            onAddToMixture={handleAddProfileToMixture}
            onSavePicture={handleSavePicture}
            customConfig={customConfig}
            onChangePerformanceMode={(mode) =>
              setCustomConfig((prev) => ({ ...prev, performanceMode: mode }))
            }
          />
        )}

        {activeSection === 'mixer' && (
          <MixtureLabView
            mixture={mixture}
            traits={traits}
            appearance={appearance}
            colors={colors}
            style={drawingStyle}
            photos={photos}
            savedCharacters={savedCharacters}
            onMixtureChange={handleMixtureChange}
            onTraitsChange={setTraits}
            onAppearanceChange={handleAppearanceChange}
            onColorsChange={setColors}
            onPhotosChange={setPhotos}
            onSaveCharacter={handleSaveCharacter}
            onLoadCharacter={handleLoadCharacter}
            onDeleteCharacter={handleDeleteCharacter}
            onSavePicture={handleSavePicture}
            onOpenGallery={() => setGalleryOpen(true)}
            onOpenDrawingStudio={() => setActiveSection('studio')}
            defaultCelebName={activeCeleb?.name ?? null}
            onRandomizeCeleb={handleRandomizeCeleb}
            customConfig={customConfig}
            onToggleLiveAnimation={handleToggleLiveAnimation}
          />
        )}

        {activeSection === 'studio' && (
          <DrawingStudioView
            mixture={mixture}
            traits={traits}
            appearance={appearance}
            colors={colors}
            style={drawingStyle}
            onStyleChange={handleStyleChange}
            onAppearanceChange={handleAppearanceChange}
            onLoadPhenotypePreset={handleLoadPhenotypePreset}
            onSavePicture={handleSavePicture}
            onOpenGallery={() => setGalleryOpen(true)}
            defaultCelebName={activeCeleb?.name ?? null}
            onRandomizeCeleb={handleRandomizeCeleb}
            customConfig={customConfig}
            onToggleLiveAnimation={handleToggleLiveAnimation}
            zepetoMode={isZepetoModeActive}
            onToggleZepetoMode={handleToggleZepetoMode}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-black/10 dark:border-white/10 py-5 px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
          <span>
            PhenoPicky · {ALL_PHENOTYPES.length} Global Morphotypes · Character Design &amp; Craniofacial Reference
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              className="underline hover:text-neutral-900 dark:hover:text-white cursor-pointer"
            >
              Saved Pictures ({savedPictures.length})
            </button>
            <span>
              Taxonomy inspired by{' '}
              <a
                href="http://humanphenotypes.net/"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-neutral-900 dark:hover:text-white"
              >
                humanphenotypes.net
              </a>
            </span>
          </div>
        </div>
      </footer>

      <CustomizeDrawer
        open={customizeOpen}
        config={customConfig}
        onChange={setCustomConfig}
        onReset={() => setCustomConfig(DEFAULT_CONFIG)}
        onClose={() => setCustomizeOpen(false)}
      />

      <PictureGalleryModal
        open={galleryOpen}
        pictures={savedPictures}
        onClose={() => setGalleryOpen(false)}
        onDelete={handleDeletePicture}
      />
    </div>
  );
}
