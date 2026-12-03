import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  GitCompareArrows,
  ImagePlus,
  Layers,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
  BookOpen,
  Check,
} from 'lucide-react';
import {
  resolveAppearancePalette,
  resolveGenderPairTop,
} from '../data/palettes';
import { getFamousPeopleForPhenotype, getFamousPeopleForTaxon } from '../data/famousPeople';
import {
  OFFICIAL_CLASSIFICATION_TREE,
  classifyPhenotypeOfficial,
  compareOfficialClassification,
  formatOfficialClassLabel,
  type OfficialMacroGroupId,
} from '../data/officialClassification';
import {
  applyPhenotypeHairToAppearance,
  resolvePhenotypeHairAppearance,
} from '../data/phenotypeHairstyles';
import { getRealPhotosForPhenotype } from '../data/phenotypePhotos';
import { ALL_PHENOTYPES, MACRO_REGIONS } from '../data/phenotypes';
import { resolvePerformanceProfile } from '../utils/devicePerformance';
import { FamousPersonAvatar } from './FamousPersonAvatar';
import { PhenotypePlateImage } from './PhenotypePlateImage';
import type {
  AvatarAppearance,
  CustomStudioConfig,
  DrawingStyle,
  MacroRegion,
  PerformanceMode,
  PhenotypeProfile,
  ViewAngle,
} from '../types/phenopicky';
import { PortraitCanvas, type PortraitCanvasHandle } from './PortraitCanvas';

interface PhenotypeAtlasViewProps {
  appearance: AvatarAppearance;
  onSelectForDrawing: (profile: PhenotypeProfile) => void;
  onAddToMixture: (profile: PhenotypeProfile) => void;
  onSavePicture: (title: string, dataUrl: string, summary: string) => void;
  customConfig: CustomStudioConfig;
  onChangePerformanceMode?: (mode: PerformanceMode) => void;
}

const DEFAULT_MINI_GUIDES = {
  cranialSphere: false,
  thirdsAndFifths: false,
  calipers: false,
  landmarkPins: false,
  jawPlanes: false,
  subsurfacePlanes: true,
};

const CUSTOM_PHOTOS_STORAGE_KEY = 'phenopicky_atlas_custom_photos_v1';

export function PhenotypeAtlasView({
  appearance,
  onSelectForDrawing,
  onAddToMixture,
  onSavePicture,
  customConfig,
  onChangePerformanceMode,
}: PhenotypeAtlasViewProps) {
  const modalCanvasRef = useRef<PortraitCanvasHandle | null>(null);
  const customPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const perf = useMemo(
    () => resolvePerformanceProfile(customConfig.performanceMode ?? 'auto'),
    [customConfig.performanceMode],
  );

  const [macroGroupFilter, setMacroGroupFilter] = useState<'All' | OfficialMacroGroupId>('All');
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [regionFilter, setRegionFilter] = useState<'All' | MacroRegion>('All');
  const [cephalicFilter, setCephalicFilter] = useState<'All' | 'Dolicho' | 'Meso' | 'Brachy'>('All');
  const [nasalFilter, setNasalFilter] = useState<'All' | 'Lepto' | 'Meso' | 'Platy'>('All');
  const [skinToneFilter, setSkinToneFilter] = useState<'All' | 'Fair' | 'LightOlive' | 'MediumTan' | 'Deep'>('All');
  const [hairTextureFilter, setHairTextureFilter] = useState<'All' | 'Straight' | 'Wavy' | 'Curly'>('All');
  const [epicanthicFilter, setEpicanthicFilter] = useState<'All' | 'Absent' | 'Partial' | 'Prominent'>('All');
  const [contourFilter, setContourFilter] = useState<'All' | 'Gracile' | 'Balanced' | 'AngularBroad'>('All');
  const [famousOnlyFilter, setFamousOnlyFilter] = useState<'All' | 'WithFamous'>('All');
  const [showDetailedFilters, setShowDetailedFilters] = useState<boolean>(false);
  const [sortMode, setSortMode] = useState<'official' | 'name' | 'cephalic'>('official');
  const [displayMode, setDisplayMode] = useState<'dual' | 'animated' | 'photo'>(() =>
    perf.tier === 'lite' ? 'animated' : 'dual',
  );
  const [sexFilter, setSexFilter] = useState<'both' | 'male' | 'female'>(() =>
    perf.tier === 'lite' ? 'female' : 'both',
  );
  const [renderStyle, setRenderStyle] = useState<DrawingStyle>('zepeto');
  const [animateCards, setAnimateCards] = useState<boolean>(() => perf.allowAtlasCardAnimation);
  const [visibleLimit, setVisibleLimit] = useState<number>(() => perf.atlasBatchSize);
  const [modalViewAngle, setModalViewAngle] = useState<ViewAngle>('dual');
  const [modalAnimate, setModalAnimate] = useState(true);
  const [modalGuides, setModalGuides] = useState(false);
  const [modalSaveSex, setModalSaveSex] = useState<'male' | 'female'>('male');
  const [uploadTargetSex, setUploadTargetSex] = useState<'male' | 'female'>('male');
  const [query, setQuery] = useState('');
  const [selectedProfile, setSelectedProfile] = useState<PhenotypeProfile | null>(null);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [showEduGuide, setShowEduGuide] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [compareSex, setCompareSex] = useState<'male' | 'female'>('female');

  React.useEffect(() => {
    setVisibleLimit(perf.atlasBatchSize);
    setAnimateCards(perf.allowAtlasCardAnimation);
    if (perf.tier === 'lite' && sexFilter === 'both') {
      setSexFilter('female');
    }
  }, [perf.tier, perf.atlasBatchSize, perf.allowAtlasCardAnimation]);

  const toggleCompareId = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 2) {
        return [prev[0], id];
      }
      return [...prev, id];
    });
  };

  const atlasBaseAppearance = useMemo<AvatarAppearance>(
    () => ({
      ...appearance,
      faceShape: 'Auto',
      earShape: 'Standard',
      browShape: 'Natural Soft',
      eyeShape: 'Almond',
      eyelidShape: 'Auto',
      noseShape: 'Auto',
      lipShape: 'Balanced Natural',
      eyewear: 'None',
      hairVolume: 50,
      hairBangs: 18,
      skinDepth: 'auto',
      skinUndertone: 'Neutral',
      hairPreset: 'auto',
      hairUndertone: 'Neutral',
      eyePreset: 'auto',
      eyeUndertone: 'Neutral',
      lipPreset: 'auto',
      lipUndertone: 'Neutral',
    }),
    [appearance],
  );

  const baseMaleAppearance = useMemo<AvatarAppearance>(
    () => ({
      ...atlasBaseAppearance,
      gender: 'Masculine',
      topStyle: resolveGenderPairTop(atlasBaseAppearance.topStyle, 'Masculine'),
    }),
    [atlasBaseAppearance],
  );

  const baseFemaleAppearance = useMemo<AvatarAppearance>(
    () => ({
      ...atlasBaseAppearance,
      gender: 'Feminine',
      topStyle: resolveGenderPairTop(atlasBaseAppearance.topStyle, 'Feminine'),
    }),
    [atlasBaseAppearance],
  );

  const getPhenotypeAppearance = (p: PhenotypeProfile, sex: 'male' | 'female'): AvatarAppearance => {
    const base = sex === 'male' ? baseMaleAppearance : baseFemaleAppearance;
    const spec = resolvePhenotypeHairAppearance(p, base.gender);
    const derivedEyeShape: AvatarAppearance['eyeShape'] =
      p.traits.eyeAperture >= 58
        ? 'Round / Doe'
        : p.traits.canthalTilt >= 58
        ? 'Upturned / Fox'
        : p.traits.eyeAperture <= 40
        ? 'Deep-Set Narrow'
        : 'Almond';
    const derivedBrowShape: AvatarAppearance['browShape'] =
      sex === 'female'
        ? p.traits.browRidge <= 44
          ? 'Straight Korean'
          : p.traits.canthalTilt >= 56
          ? 'High Arched'
          : 'Natural Soft'
        : p.traits.browRidge >= 60
        ? 'Thick / Bushy'
        : p.traits.jawAngularity >= 60
        ? 'Angled Sharp'
        : 'Natural Soft';
    const derivedLipShape: AvatarAppearance['lipShape'] =
      sex === 'female'
        ? p.traits.lipFullness >= 58
          ? 'Full / Plump'
          : "Cupid's Bow"
        : p.traits.lipFullness <= 38
        ? 'Thin / Subtle'
        : 'Balanced Natural';

    return applyPhenotypeHairToAppearance(
      {
        ...base,
        eyeShape: derivedEyeShape,
        browShape: derivedBrowShape,
        lipShape: derivedLipShape,
      },
      spec,
    );
  };

  const [customPhotos, setCustomPhotos] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_PHOTOS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  const saveCustomPhotoOverride = (phenotypeId: string, dataUrl: string | null) => {
    setCustomPhotos((prev) => {
      const next = { ...prev };
      if (dataUrl) next[phenotypeId] = dataUrl;
      else delete next[phenotypeId];
      try {
        localStorage.setItem(CUSTOM_PHOTOS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota limits
      }
      return next;
    });
  };

  const handleUploadRealPhoto = (phenotypeId: string, file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height / width) * maxDim);
            width = maxDim;
          } else {
            width = Math.round((width / height) * maxDim);
            height = maxDim;
          }
        }
        const off = document.createElement('canvas');
        off.width = width;
        off.height = height;
        const ctx = off.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, width, height);
        saveCustomPhotoOverride(phenotypeId, off.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const activeMacroSpec = useMemo(
    () => OFFICIAL_CLASSIFICATION_TREE.find((g) => g.id === macroGroupFilter) || null,
    [macroGroupFilter],
  );

  const activeDetailedCount = useMemo(() => {
    let count = 0;
    if (nasalFilter !== 'All') count += 1;
    if (skinToneFilter !== 'All') count += 1;
    if (hairTextureFilter !== 'All') count += 1;
    if (epicanthicFilter !== 'All') count += 1;
    if (contourFilter !== 'All') count += 1;
    if (famousOnlyFilter !== 'All') count += 1;
    return count;
  }, [nasalFilter, skinToneFilter, hairTextureFilter, epicanthicFilter, contourFilter, famousOnlyFilter]);

  const clearDetailedFilters = () => {
    setNasalFilter('All');
    setSkinToneFilter('All');
    setHairTextureFilter('All');
    setEpicanthicFilter('All');
    setContourFilter('All');
    setFamousOnlyFilter('All');
  };

  React.useEffect(() => {
    setVisibleLimit(perf.atlasBatchSize);
  }, [
    macroGroupFilter,
    branchFilter,
    regionFilter,
    cephalicFilter,
    nasalFilter,
    skinToneFilter,
    hairTextureFilter,
    epicanthicFilter,
    contourFilter,
    famousOnlyFilter,
    sortMode,
    query,
    perf.atlasBatchSize,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = ALL_PHENOTYPES.filter((p) => {
      const cls = classifyPhenotypeOfficial(p);
      if (macroGroupFilter !== 'All' && cls.macroGroupId !== macroGroupFilter) return false;
      if (branchFilter !== 'All' && cls.branchId !== branchFilter) return false;
      if (regionFilter !== 'All' && p.macroRegion !== regionFilter) return false;
      if (cephalicFilter === 'Dolicho' && p.traits.cephalicIndex > 40) return false;
      if (cephalicFilter === 'Meso' && (p.traits.cephalicIndex <= 40 || p.traits.cephalicIndex >= 70)) return false;
      if (cephalicFilter === 'Brachy' && p.traits.cephalicIndex < 70) return false;

      if (nasalFilter === 'Lepto' && p.traits.nasalWidth > 40) return false;
      if (nasalFilter === 'Meso' && (p.traits.nasalWidth <= 40 || p.traits.nasalWidth > 62)) return false;
      if (nasalFilter === 'Platy' && p.traits.nasalWidth <= 62) return false;

      if (skinToneFilter === 'Fair' && p.traits.skinToneIndex > 26) return false;
      if (skinToneFilter === 'LightOlive' && (p.traits.skinToneIndex <= 26 || p.traits.skinToneIndex > 48)) return false;
      if (skinToneFilter === 'MediumTan' && (p.traits.skinToneIndex <= 48 || p.traits.skinToneIndex > 68)) return false;
      if (skinToneFilter === 'Deep' && p.traits.skinToneIndex <= 68) return false;

      if (hairTextureFilter === 'Straight' && p.traits.hairCurl > 28) return false;
      if (hairTextureFilter === 'Wavy' && (p.traits.hairCurl <= 28 || p.traits.hairCurl > 58)) return false;
      if (hairTextureFilter === 'Curly' && p.traits.hairCurl <= 58) return false;

      if (epicanthicFilter === 'Absent' && p.traits.epicanthicFold > 24) return false;
      if (epicanthicFilter === 'Partial' && (p.traits.epicanthicFold <= 24 || p.traits.epicanthicFold > 54)) return false;
      if (epicanthicFilter === 'Prominent' && p.traits.epicanthicFold <= 54) return false;

      const contourScore = (p.traits.jawAngularity + p.traits.cheekboneProminence) * 0.5;
      if (contourFilter === 'Gracile' && contourScore > 44) return false;
      if (contourFilter === 'Balanced' && (contourScore <= 44 || contourScore > 64)) return false;
      if (contourFilter === 'AngularBroad' && contourScore <= 64) return false;

      if (famousOnlyFilter === 'WithFamous' && getFamousPeopleForPhenotype(p, 1).length === 0) return false;

      if (q) {
        const hay = `${p.name} ${cls.macroGroupName} ${cls.branchName} ${p.officialTaxon} ${p.subgroup} ${p.distribution} ${p.macroRegion} ${p.summary}`.toLowerCase();
        if (hay.includes(q)) return true;
        const famousNames = getFamousPeopleForPhenotype(p, 6)
          .map((f) => f.name.toLowerCase())
          .join(' ');
        return famousNames.includes(q);
      }
      return true;
    });

    if (sortMode === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortMode === 'cephalic') {
      return [...list].sort((a, b) => a.traits.cephalicIndex - b.traits.cephalicIndex);
    }
    return [...list].sort(compareOfficialClassification);
  }, [
    macroGroupFilter,
    branchFilter,
    regionFilter,
    cephalicFilter,
    nasalFilter,
    skinToneFilter,
    hairTextureFilter,
    epicanthicFilter,
    contourFilter,
    famousOnlyFilter,
    sortMode,
    query,
  ]);

  const visibleFiltered = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit],
  );

  const macroGroupCounts = useMemo(() => {
    const counts: Record<OfficialMacroGroupId, number> = {
      capoid: 0,
      negroid: 0,
      caucasoid: 0,
      australoid: 0,
      mongoloid: 0,
      amerindian: 0,
    };
    ALL_PHENOTYPES.forEach((p) => {
      counts[classifyPhenotypeOfficial(p).macroGroupId] += 1;
    });
    return counts;
  }, []);

  const groupedByOfficialTree = useMemo(() => {
    if (sortMode !== 'official') return null;
    const sourceList = visibleFiltered;
    return OFFICIAL_CLASSIFICATION_TREE.map((group) => {
      const groupItems = sourceList.filter((p) => classifyPhenotypeOfficial(p).macroGroupId === group.id);
      const totalGroupCount = filtered.filter((p) => classifyPhenotypeOfficial(p).macroGroupId === group.id).length;
      const branches = group.branches
        .map((br) => ({
          branch: br,
          items: groupItems.filter((p) => classifyPhenotypeOfficial(p).branchId === br.id),
        }))
        .filter((b) => b.items.length > 0);
      return {
        group,
        totalCount: totalGroupCount,
        shownCount: groupItems.length,
        branches,
      };
    }).filter((g) => g.shownCount > 0);
  }, [filtered, visibleFiltered, sortMode]);

  const handleSaveSelectedPicture = () => {
    if (!selectedProfile || !modalCanvasRef.current) return;
    const dataUrl = modalCanvasRef.current.toDataURL('image/png', 2);
    if (!dataUrl) return;
    const sexLabel = modalSaveSex === 'male' ? 'Male' : 'Female';
    onSavePicture(
      `${selectedProfile.name} (${sexLabel}) PhenoAtlas Reference`,
      dataUrl,
      `${formatOfficialClassLabel(selectedProfile)} · ${selectedProfile.macroRegion} · ${sexLabel} · ${selectedProfile.cephalicLabel}`,
    );
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `phenoatlas-${selectedProfile.id}-${modalSaveSex}.png`;
    a.click();
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2500);
  };

  const renderCard = (p: PhenotypeProfile) => {
    const resolved = resolveAppearancePalette(
      { skinHex: p.skinHex, hairHex: p.hairHex, eyeHex: p.eyeHex },
      atlasBaseAppearance,
    );
    const realPhotos = getRealPhotosForPhenotype(p, customPhotos);
    const officialClass = classifyPhenotypeOfficial(p);
    const cardFamous = getFamousPeopleForPhenotype(p, 2);
    const cardMaleAppearance = getPhenotypeAppearance(p, 'male');
    const cardFemaleAppearance = getPhenotypeAppearance(p, 'female');

    return (
      <article
        key={p.id}
        className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] flex flex-col overflow-hidden transition-colors hover:border-yellow-500/70"
        style={{ borderRadius: 'var(--pp-radius)' }}
      >
        <button
          type="button"
          onClick={() => setSelectedProfile(p)}
          className="text-left flex-1 flex flex-col cursor-pointer focus-visible:outline-2 focus-visible:outline-red-600"
        >
          {sexFilter === 'both' ? (
            displayMode === 'dual' ? (
              <div className="grid grid-cols-2 grid-rows-2 aspect-[4/5] w-full border-b border-black/10 dark:border-white/10 overflow-hidden bg-neutral-100 dark:bg-neutral-950">
                <div className="relative h-full overflow-hidden border-r border-b border-black/15 dark:border-white/10">
                  <PhenotypePlateImage
                    profile={p}
                    sex="male"
                    customSrc={realPhotos.male.isCustom ? realPhotos.male.src : undefined}
                    alt={realPhotos.male.alt}
                  />
                  {realPhotos.male.isCustom && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-2 py-0.5">
                      <span className="text-[10px] font-medium text-stone-200">♂ Male Photo</span>
                    </div>
                  )}
                </div>
                <div className="relative h-full overflow-hidden border-b border-black/15 dark:border-white/10">
                  <PhenotypePlateImage
                    profile={p}
                    sex="female"
                    customSrc={realPhotos.female.isCustom ? realPhotos.female.src : undefined}
                    alt={realPhotos.female.alt}
                  />
                  {realPhotos.female.isCustom && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-2 py-0.5 flex justify-end">
                      <span className="text-[10px] font-medium text-stone-200">♀ Female Photo</span>
                    </div>
                  )}
                </div>
                <div className="relative h-full overflow-hidden border-r border-black/15 dark:border-white/10">
                  <PortraitCanvas
                    traits={p.traits}
                    appearance={cardMaleAppearance}
                    colors={resolved}
                    style={renderStyle}
                    viewAngle="front"
                    guides={DEFAULT_MINI_GUIDES}
                    customConfig={customConfig}
                    animate={animateCards}
                    compact
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-2 py-0.5">
                    <span className="text-[10px] font-medium text-yellow-300">♂ Male 3D</span>
                  </div>
                </div>
                <div className="relative h-full overflow-hidden">
                  <PortraitCanvas
                    traits={p.traits}
                    appearance={cardFemaleAppearance}
                    colors={resolved}
                    style={renderStyle}
                    viewAngle="front"
                    guides={DEFAULT_MINI_GUIDES}
                    customConfig={customConfig}
                    animate={animateCards}
                    compact
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-2 py-0.5 flex justify-end">
                    <span className="text-[10px] font-medium text-yellow-300">♀ Female 3D</span>
                  </div>
                </div>
              </div>
            ) : displayMode === 'photo' ? (
              <div className="grid grid-cols-2 aspect-[8/5] w-full border-b border-black/10 dark:border-white/10 overflow-hidden bg-neutral-100 dark:bg-neutral-950">
                <div className="relative h-full overflow-hidden border-r border-black/15 dark:border-white/10">
                  <PhenotypePlateImage
                    profile={p}
                    sex="male"
                    customSrc={realPhotos.male.isCustom ? realPhotos.male.src : undefined}
                    alt={realPhotos.male.alt}
                  />
                  {realPhotos.male.isCustom && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-2 py-1">
                      <span className="text-[10px] font-medium text-stone-200">♂ Male Photo</span>
                    </div>
                  )}
                </div>
                <div className="relative h-full overflow-hidden">
                  <PhenotypePlateImage
                    profile={p}
                    sex="female"
                    customSrc={realPhotos.female.isCustom ? realPhotos.female.src : undefined}
                    alt={realPhotos.female.alt}
                  />
                  {realPhotos.female.isCustom && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-2 py-1 flex justify-end">
                      <span className="text-[10px] font-medium text-stone-200">♀ Female Photo</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 aspect-[8/5] w-full border-b border-black/10 dark:border-white/10 overflow-hidden bg-neutral-100 dark:bg-neutral-950">
                <div className="relative h-full overflow-hidden border-r border-black/15 dark:border-white/10">
                  <PortraitCanvas
                    traits={p.traits}
                    appearance={cardMaleAppearance}
                    colors={resolved}
                    style={renderStyle}
                    viewAngle="front"
                    guides={DEFAULT_MINI_GUIDES}
                    customConfig={customConfig}
                    animate={animateCards}
                    compact
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-2 py-1">
                    <span className="text-[10px] font-medium text-yellow-300">♂ Male</span>
                  </div>
                </div>
                <div className="relative h-full overflow-hidden">
                  <PortraitCanvas
                    traits={p.traits}
                    appearance={cardFemaleAppearance}
                    colors={resolved}
                    style={renderStyle}
                    viewAngle="front"
                    guides={DEFAULT_MINI_GUIDES}
                    customConfig={customConfig}
                    animate={animateCards}
                    compact
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-2 py-1 flex justify-end">
                    <span className="text-[10px] font-medium text-yellow-300">♀ Female</span>
                  </div>
                </div>
              </div>
            )
          ) : (() => {
            const activeSex = sexFilter === 'male' ? 'male' : 'female';
            const activePhoto = activeSex === 'male' ? realPhotos.male : realPhotos.female;
            const activeAppearance = activeSex === 'male' ? cardMaleAppearance : cardFemaleAppearance;
            const sexPrefix = activeSex === 'male' ? '♂ Male' : '♀ Female';

            return displayMode === 'dual' ? (
              <div className="grid grid-cols-2 aspect-[8/5] w-full border-b border-black/10 dark:border-white/10 overflow-hidden bg-neutral-100 dark:bg-neutral-950">
                <div className="relative h-full overflow-hidden border-r border-black/15 dark:border-white/10">
                  <PhenotypePlateImage
                    profile={p}
                    sex={activeSex}
                    customSrc={activePhoto.isCustom ? activePhoto.src : undefined}
                    alt={activePhoto.alt}
                  />
                  {activePhoto.isCustom && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-2 py-1">
                      <span className="text-[10px] font-medium text-stone-200">{sexPrefix} Photo</span>
                    </div>
                  )}
                </div>
                <div className="relative h-full overflow-hidden">
                  <PortraitCanvas
                    traits={p.traits}
                    appearance={activeAppearance}
                    colors={resolved}
                    style={renderStyle}
                    viewAngle="front"
                    guides={DEFAULT_MINI_GUIDES}
                    customConfig={customConfig}
                    animate={animateCards}
                    compact
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-2 py-1 flex justify-end">
                    <span className="text-[10px] font-medium text-yellow-300">
                      {sexPrefix} {animateCards ? '3D' : 'Portrait'}
                    </span>
                  </div>
                </div>
              </div>
            ) : displayMode === 'photo' ? (
              <div className="relative aspect-[4/5] w-full border-b border-black/10 dark:border-white/10 overflow-hidden bg-neutral-100 dark:bg-neutral-950">
                <PhenotypePlateImage
                  profile={p}
                  sex={activeSex}
                  customSrc={activePhoto.isCustom ? activePhoto.src : undefined}
                  alt={activePhoto.alt}
                />
                {activePhoto.isCustom && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-3 py-1.5">
                    <span className="text-[11px] font-medium text-stone-200">{sexPrefix} · {activePhoto.regionLabel}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="relative aspect-[4/5] w-full border-b border-black/10 dark:border-white/10 overflow-hidden bg-neutral-100 dark:bg-neutral-950">
                <PortraitCanvas
                  traits={p.traits}
                  appearance={activeAppearance}
                  colors={resolved}
                  style={renderStyle}
                  viewAngle="front"
                  guides={DEFAULT_MINI_GUIDES}
                  customConfig={customConfig}
                  animate={animateCards}
                  compact
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-3 py-1.5">
                  <span className="text-[11px] font-medium text-yellow-300">{sexPrefix} 3D</span>
                </div>
              </div>
            );
          })()}

          <div className="p-4 space-y-2 flex-1 flex flex-col">
            <p className="text-[11px] font-medium font-mono-num" style={{ color: 'var(--pp-secondary)' }}>
              {officialClass.macroGroupCode}.{officialClass.branchRank + 1} {officialClass.macroGroupName} › {officialClass.branchName} · {p.subgroup}
            </p>
            <h2 className="text-base font-semibold leading-snug">{p.name}</h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 flex-1">
              {p.summary}
            </p>
            {cardFamous.length > 0 && (
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                Famous ref: {cardFamous.map((f) => f.name).join(', ')}
              </p>
            )}
            <p className="pt-1 text-[10px] font-mono-num text-neutral-500 dark:text-neutral-400 tabular-nums truncate">
              CI {p.traits.cephalicIndex} · FW {p.traits.facialWidth} · NW {p.traits.nasalWidth} · ML {p.traits.cheekboneProminence} · JW {p.traits.jawAngularity}
            </p>
            <div className="pt-1 flex items-center justify-between text-[11px] font-mono-num text-neutral-500 dark:text-neutral-400">
              <span>{p.macroRegion} · {p.cephalicLabel.split(' ')[0]}</span>
              <div className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: p.skinHex }} />
                <span className="w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: p.hairHex }} />
                <span className="w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: p.eyeHex }} />
              </div>
            </div>
          </div>
        </button>

        <div className="px-4 py-2.5 border-t border-black/10 dark:border-white/10 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAddToMixture(p)}
            className="flex-1 min-h-[38px] px-2 py-1.5 text-xs font-medium border border-black/10 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <Plus className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--pp-secondary)' }} />
            <span>Mix</span>
          </button>
          <button
            type="button"
            onClick={() => toggleCompareId(p.id)}
            aria-pressed={compareIds.includes(p.id)}
            title="Pin to Side-by-Side Comparison"
            className={`min-h-[38px] px-2.5 py-1.5 text-xs font-medium border flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
              compareIds.includes(p.id)
                ? 'border-yellow-500 bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 font-semibold'
                : 'border-black/10 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 text-neutral-600 dark:text-neutral-300'
            }`}
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            {compareIds.includes(p.id) ? (
              <Check className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <GitCompareArrows className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{compareIds.includes(p.id) ? 'Pinned' : 'Compare'}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectForDrawing(p)}
            className="flex-1 min-h-[38px] px-2 py-1.5 text-xs font-semibold text-white flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
            style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
          >
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span>Draw</span>
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            PhenoAtlas Reference · {ALL_PHENOTYPES.length} Global Morphotypes · Textbook &amp; Journal Plates + Animated Portraits
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-balance">
            PhenoAtlas: Complete Global Human Phenotypes
          </h1>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex gap-2.5 w-full lg:w-auto">
          <div className="relative sm:col-span-2 lg:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search phenotype, taxon, country, famous figure..."
              className="w-full min-h-[42px] pl-9 pr-3 text-sm bg-white dark:bg-[#131317] border border-black/15 dark:border-white/15 focus:outline-none focus:border-yellow-500"
              style={{ borderRadius: 'var(--pp-radius)' }}
            />
          </div>

          <select
            aria-label="Filter by official race classification"
            value={branchFilter !== 'All' ? `branch:${macroGroupFilter}:${branchFilter}` : macroGroupFilter !== 'All' ? `group:${macroGroupFilter}` : 'All'}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'All') {
                setMacroGroupFilter('All');
                setBranchFilter('All');
              } else if (val.startsWith('group:')) {
                setMacroGroupFilter(val.slice(6) as OfficialMacroGroupId);
                setBranchFilter('All');
              } else if (val.startsWith('branch:')) {
                const [, gId, bId] = val.split(':');
                setMacroGroupFilter(gId as OfficialMacroGroupId);
                setBranchFilter(bId);
              }
            }}
            className="min-h-[42px] px-3 text-xs font-medium bg-white dark:bg-[#131317] border border-black/15 dark:border-white/15"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <option value="All">All Official Classes (1. Capoid – 6. Amerindian)</option>
            {OFFICIAL_CLASSIFICATION_TREE.map((group) => (
              <optgroup key={group.id} label={`${group.code}. ${group.name}`} className="bg-white dark:bg-neutral-900">
                <option value={`group:${group.id}`}>
                  All {group.code}. {group.name} ({macroGroupCounts[group.id]})
                </option>
                {group.branches.map((br) => (
                  <option key={br.id} value={`branch:${group.id}:${br.id}`}>
                    {group.code}.{br.orderIndex + 1} {br.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <select
            aria-label="Filter by cephalic index"
            value={cephalicFilter}
            onChange={(e) => setCephalicFilter(e.target.value as typeof cephalicFilter)}
            className="min-h-[42px] px-3 text-xs font-medium bg-white dark:bg-[#131317] border border-black/15 dark:border-white/15"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <option value="All">All Cranial Shapes</option>
            <option value="Dolicho">Dolichocephalic (Long)</option>
            <option value="Meso">Mesocephalic (Medium)</option>
            <option value="Brachy">Brachycephalic (Broad)</option>
          </select>

          <select
            aria-label="Sort phenotypes"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as typeof sortMode)}
            className="min-h-[42px] px-3 text-xs font-medium bg-white dark:bg-[#131317] border border-black/15 dark:border-white/15"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <option value="official">Sort: Official Classification</option>
            <option value="name">Sort: Name (A–Z)</option>
            <option value="cephalic">Sort: Dolicho → Brachy</option>
          </select>
        </div>
      </div>

      {/* Display & Media Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10" style={{ borderRadius: 'var(--pp-radius)' }}>
            {(
              [
                { id: 'dual', label: 'Dual: Textbook + Animated' },
                { id: 'animated', label: 'Animated Portraits' },
                { id: 'photo', label: 'Textbook & Journal Plates' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setDisplayMode(mode.id)}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  displayMode === mode.id
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-black font-semibold'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
                style={{ borderRadius: 'calc(var(--pp-radius) - 2px)' }}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10" style={{ borderRadius: 'var(--pp-radius)' }}>
            {(
              [
                { id: 'both', label: '♂ & ♀ Both' },
                { id: 'male', label: '♂ Male' },
                { id: 'female', label: '♀ Female' },
              ] as const
            ).map((sexOpt) => (
              <button
                key={sexOpt.id}
                type="button"
                onClick={() => setSexFilter(sexOpt.id)}
                className={`px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  sexFilter === sexOpt.id
                    ? 'bg-red-600 text-white font-semibold'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
                style={{ borderRadius: 'calc(var(--pp-radius) - 2px)' }}
              >
                {sexOpt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Adaptable device performance mode"
            value={customConfig.performanceMode ?? 'auto'}
            onChange={(e) => onChangePerformanceMode?.(e.target.value as PerformanceMode)}
            className="min-h-[36px] px-2.5 text-xs font-medium bg-white dark:bg-[#131317] border border-black/15 dark:border-white/15"
            style={{ borderRadius: 'var(--pp-radius)' }}
            title={`Active tier: ${perf.label} (${perf.hardwareHint})`}
          >
            <option value="auto">Device Mode: Auto ({perf.tier === 'lite' ? 'Lite' : perf.tier === 'balanced' ? 'Balanced' : 'High'})</option>
            <option value="high">Device Mode: High Quality</option>
            <option value="balanced">Device Mode: Balanced</option>
            <option value="lite">Device Mode: Low-Spec (Lite)</option>
          </select>

          <select
            aria-label="Animated portrait render style"
            value={renderStyle}
            onChange={(e) => setRenderStyle(e.target.value as DrawingStyle)}
            className="min-h-[36px] px-2.5 text-xs font-medium bg-white dark:bg-[#131317] border border-black/15 dark:border-white/15"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <option value="zepeto">Face Model: ZEPETO 3D Portrait</option>
            <option value="atelier">Face Model: Medical Atlas</option>
            <option value="anime">Face Model: Japanese Anime</option>
            <option value="manhwa">Face Model: Korean Manhwa</option>
            <option value="manhua">Face Model: Chinese Manhua</option>
            <option value="comic">Face Model: Western Comic</option>
            <option value="disney">Face Model: Disney Animation</option>
            <option value="cartoonNetwork">Face Model: Cartoon Network 2D</option>
            <option value="nickelodeon">Face Model: Nickelodeon Toon</option>
            <option value="indie">Face Model: Indie Animation</option>
            <option value="chibi">Face Model: Chibi / SD</option>
          </select>

          <button
            type="button"
            onClick={() => setAnimateCards((v) => !v)}
            className="min-h-[36px] px-3 text-xs font-medium border border-black/15 dark:border-white/15 bg-white dark:bg-[#131317] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            {animateCards && perf.allowAtlasCardAnimation ? (
              <Pause className="w-3.5 h-3.5" style={{ color: 'var(--pp-accent)' }} />
            ) : (
              <Play className="w-3.5 h-3.5" style={{ color: 'var(--pp-secondary)' }} />
            )}
            <span>
              {perf.tier === 'lite'
                ? 'Lite Static'
                : animateCards
                ? 'Live Motion: ON'
                : 'Live Motion: OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowDetailedFilters((v) => !v)}
            aria-expanded={showDetailedFilters}
            className={`min-h-[36px] px-3 text-xs font-medium border flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              showDetailedFilters || activeDetailedCount > 0
                ? 'border-yellow-500 bg-yellow-500/10 text-neutral-900 dark:text-white font-semibold'
                : 'border-black/15 dark:border-white/15 bg-white dark:bg-[#131317] hover:border-yellow-500'
            }`}
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: 'var(--pp-secondary)' }} />
            <span>
              Detailed Filters{activeDetailedCount > 0 ? ` (${activeDetailedCount})` : ''}
            </span>
            {showDetailedFilters ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setShowEduGuide((v) => !v)}
            aria-expanded={showEduGuide}
            className="min-h-[36px] px-3 text-xs font-medium border border-black/15 dark:border-white/15 bg-white dark:bg-[#131317] flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:border-yellow-500"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--pp-secondary)' }} />
            <span>Anthropometry Guide</span>
            {showEduGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {showDetailedFilters && (
        <section
          aria-label="Detailed Anthropometric and Morphological Filters"
          className="p-4 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-3"
          style={{ borderRadius: 'var(--pp-radius)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 dark:border-white/10 pb-2">
            <div>
              <h2 className="text-xs font-bold tracking-tight">
                Detailed Morphological &amp; Trait Filtering
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Narrow down the {ALL_PHENOTYPES.length} global morphotypes by nasal form, pigmentation, hair curl, eyelid fold, facial contour, and reference availability.
              </p>
            </div>
            {activeDetailedCount > 0 && (
              <button
                type="button"
                onClick={clearDetailedFilters}
                className="min-h-[32px] px-2.5 text-[11px] font-semibold border border-black/15 dark:border-white/15 hover:border-red-500 cursor-pointer whitespace-nowrap"
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                Clear Detailed ({activeDetailedCount})
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5">
            <label className="space-y-1 text-[11px]">
              <span className="font-medium text-neutral-500 dark:text-neutral-400 block">Nasal Index</span>
              <select
                value={nasalFilter}
                onChange={(e) => setNasalFilter(e.target.value as typeof nasalFilter)}
                className="w-full min-h-[38px] px-2.5 text-xs bg-white dark:bg-[#18181d] border border-black/15 dark:border-white/15"
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                <option value="All">All Nasal Shapes</option>
                <option value="Lepto">Leptorrhine (Narrow)</option>
                <option value="Meso">Mesorrhine (Medium)</option>
                <option value="Platy">Platyrrhine (Broad)</option>
              </select>
            </label>

            <label className="space-y-1 text-[11px]">
              <span className="font-medium text-neutral-500 dark:text-neutral-400 block">Skin Pigmentation</span>
              <select
                value={skinToneFilter}
                onChange={(e) => setSkinToneFilter(e.target.value as typeof skinToneFilter)}
                className="w-full min-h-[38px] px-2.5 text-xs bg-white dark:bg-[#18181d] border border-black/15 dark:border-white/15"
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                <option value="All">All Skin Tones</option>
                <option value="Fair">Fair / Pale (0–26)</option>
                <option value="LightOlive">Light / Olive (27–48)</option>
                <option value="MediumTan">Medium / Tan (49–68)</option>
                <option value="Deep">Deep / Dark (69–100)</option>
              </select>
            </label>

            <label className="space-y-1 text-[11px]">
              <span className="font-medium text-neutral-500 dark:text-neutral-400 block">Hair Texture</span>
              <select
                value={hairTextureFilter}
                onChange={(e) => setHairTextureFilter(e.target.value as typeof hairTextureFilter)}
                className="w-full min-h-[38px] px-2.5 text-xs bg-white dark:bg-[#18181d] border border-black/15 dark:border-white/15"
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                <option value="All">All Hair Textures</option>
                <option value="Straight">Straight (0–28)</option>
                <option value="Wavy">Wavy (29–58)</option>
                <option value="Curly">Curly / Spiral (59–100)</option>
              </select>
            </label>

            <label className="space-y-1 text-[11px]">
              <span className="font-medium text-neutral-500 dark:text-neutral-400 block">Epicanthic / Eyelid</span>
              <select
                value={epicanthicFilter}
                onChange={(e) => setEpicanthicFilter(e.target.value as typeof epicanthicFilter)}
                className="w-full min-h-[38px] px-2.5 text-xs bg-white dark:bg-[#18181d] border border-black/15 dark:border-white/15"
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                <option value="All">All Eye Folds</option>
                <option value="Absent">Open / Double Lid (0–24)</option>
                <option value="Partial">Tapered / Partial (25–54)</option>
                <option value="Prominent">Prominent Fold (55–100)</option>
              </select>
            </label>

            <label className="space-y-1 text-[11px]">
              <span className="font-medium text-neutral-500 dark:text-neutral-400 block">Jaw &amp; Malar Contour</span>
              <select
                value={contourFilter}
                onChange={(e) => setContourFilter(e.target.value as typeof contourFilter)}
                className="w-full min-h-[38px] px-2.5 text-xs bg-white dark:bg-[#18181d] border border-black/15 dark:border-white/15"
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                <option value="All">All Facial Contours</option>
                <option value="Gracile">Gracile / Slender</option>
                <option value="Balanced">Balanced / Intermediate</option>
                <option value="AngularBroad">Robust / Angular Malar</option>
              </select>
            </label>

            <label className="space-y-1 text-[11px]">
              <span className="font-medium text-neutral-500 dark:text-neutral-400 block">Famous Reference</span>
              <select
                value={famousOnlyFilter}
                onChange={(e) => setFamousOnlyFilter(e.target.value as typeof famousOnlyFilter)}
                className="w-full min-h-[38px] px-2.5 text-xs bg-white dark:bg-[#18181d] border border-black/15 dark:border-white/15"
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                <option value="All">All Morphotypes</option>
                <option value="WithFamous">With Famous Person Match</option>
              </select>
            </label>
          </div>
        </section>
      )}

      {showEduGuide && (
        <section
          aria-label="Educational Anthropometry and Classification Guide"
          className="p-4 md:p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-4"
          style={{ borderRadius: 'var(--pp-radius)' }}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black/10 dark:border-white/10 pb-2.5">
            <h2 className="text-sm font-bold tracking-tight">
              Educational Anthropometry &amp; Craniofacial Reference Guide
            </h2>
            <span className="text-xs font-mono-num text-neutral-500 dark:text-neutral-400">
              6 Official Macro-Groups · {ALL_PHENOTYPES.length} Global Morphotypes · Art &amp; Reference Scale (0–100)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="space-y-1.5">
              <p className="font-semibold text-neutral-900 dark:text-white">
                Cephalic Index (<span className="font-mono-num">CI</span>)
              </p>
              <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Ratio of maximum cranial breadth to length. Low values (<span className="font-mono-num">0–40</span>) indicate <strong className="font-medium text-neutral-900 dark:text-stone-200">Dolichocephalic</strong> long skulls; mid (<span className="font-mono-num">41–69</span>) <strong className="font-medium text-neutral-900 dark:text-stone-200">Mesocephalic</strong>; high (<span className="font-mono-num">70–100</span>) <strong className="font-medium text-neutral-900 dark:text-stone-200">Brachycephalic</strong> broad vaults.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-neutral-900 dark:text-white">
                Facial &amp; Jaw Landmarks (<span className="font-mono-num">FW · JW · ML</span>)
              </p>
              <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Bizygomatic breadth (<span className="font-mono-num">FW</span>), bigonial mandible angle (<span className="font-mono-num">JW</span>), and malar cheekbone flare (<span className="font-mono-num">ML</span>) distinguish narrow <strong className="font-medium text-neutral-900 dark:text-stone-200">Leptoprosopic</strong> contours from wide <strong className="font-medium text-neutral-900 dark:text-stone-200">Euryprosopic</strong> arches.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-neutral-900 dark:text-white">
                Nasal &amp; Orbital Geometry (<span className="font-mono-num">NW</span>)
              </p>
              <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Nasal index ranges from narrow high-bridged <strong className="font-medium text-neutral-900 dark:text-stone-200">Leptorrhine</strong> (<span className="font-mono-num">NW &lt; 42</span>) through medium <strong className="font-medium text-neutral-900 dark:text-stone-200">Mesorrhine</strong> to wide alar <strong className="font-medium text-neutral-900 dark:text-stone-200">Platyrrhine</strong> (<span className="font-mono-num">NW &gt; 65</span>), alongside palpebral aperture and epicanthic fold expression.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-neutral-900 dark:text-white">
                ZEPETO Study &amp; Comparison
              </p>
              <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Pin any two morphotypes with <strong className="font-medium text-neutral-900 dark:text-stone-200">Compare</strong> to inspect all 18 proportional traits and ZEPETO-styled proportions side by side, or send any entry to <strong className="font-medium text-neutral-900 dark:text-stone-200">PhenoMix</strong> for blended heritage studies.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Official 6-Branch Classification Tabs */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setMacroGroupFilter('All');
              setBranchFilter('All');
            }}
            className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
              macroGroupFilter === 'All'
                ? 'bg-red-600 text-white border-transparent font-semibold'
                : 'border-black/10 dark:border-white/10 text-neutral-600 dark:text-neutral-300 hover:border-black/25 dark:hover:border-white/25'
            }`}
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            All Official Groups (6)
          </button>
          {OFFICIAL_CLASSIFICATION_TREE.map((group) => {
            const active = macroGroupFilter === group.id;
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => {
                  setMacroGroupFilter(group.id);
                  setBranchFilter('All');
                }}
                className={`min-h-[38px] px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-red-600 text-white border-transparent font-semibold'
                    : 'border-black/10 dark:border-white/10 text-neutral-600 dark:text-neutral-300 hover:border-black/25 dark:hover:border-white/25'
                }`}
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                {group.code}. {group.name} ({macroGroupCounts[group.id]})
              </button>
            );
          })}
        </div>

        {activeMacroSpec && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setBranchFilter('All')}
              className={`min-h-[34px] px-3 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                branchFilter === 'All'
                  ? 'text-black border-transparent font-semibold'
                  : 'border-black/10 dark:border-white/10 text-neutral-600 dark:text-neutral-300'
              }`}
              style={{
                backgroundColor: branchFilter === 'All' ? 'var(--pp-secondary)' : undefined,
                borderRadius: 'var(--pp-radius)',
              }}
            >
              All {activeMacroSpec.name} Branches
            </button>
            {activeMacroSpec.branches.map((br) => {
              const active = branchFilter === br.id;
              return (
                <button
                  key={br.id}
                  type="button"
                  onClick={() => setBranchFilter(br.id)}
                  className={`min-h-[34px] px-3 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                    active
                      ? 'text-black border-transparent font-semibold'
                      : 'border-black/10 dark:border-white/10 text-neutral-600 dark:text-neutral-300 hover:border-yellow-500'
                  }`}
                  style={{
                    backgroundColor: active ? 'var(--pp-secondary)' : undefined,
                    borderRadius: 'var(--pp-radius)',
                  }}
                >
                  {activeMacroSpec.code}.{br.orderIndex + 1} {br.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Macro-Region Filter Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['All', ...MACRO_REGIONS] as const).map((region) => {
            const active = regionFilter === region;
            return (
              <button
                key={region}
                type="button"
                onClick={() => setRegionFilter(region)}
                className={`min-h-[34px] px-3 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'text-black border-transparent font-semibold'
                    : 'border-black/10 dark:border-white/10 text-neutral-600 dark:text-neutral-300 hover:border-black/25 dark:hover:border-white/25'
                }`}
                style={{
                  backgroundColor: active ? 'var(--pp-secondary)' : undefined,
                  borderRadius: 'var(--pp-radius)',
                }}
              >
                {region === 'All' ? 'All World Regions' : region}
              </button>
            );
          })}
        </div>
      </div>

      {compareIds.length > 0 && (() => {
        const pinnedProfiles = compareIds
          .map((id) => ALL_PHENOTYPES.find((item) => item.id === id))
          .filter((item): item is PhenotypeProfile => Boolean(item));
        return (
          <div
            className="p-3 border border-yellow-500/40 bg-yellow-500/5 flex flex-wrap items-center justify-between gap-3"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <GitCompareArrows className="w-4 h-4 shrink-0" style={{ color: 'var(--pp-secondary)' }} />
              <span className="font-semibold">Phenotype Comparison ({pinnedProfiles.length}/2):</span>
              {pinnedProfiles.map((item, idx) => (
                <span key={item.id} className="inline-flex items-center gap-1 font-medium">
                  {idx > 0 && <span className="text-neutral-400 px-1">vs</span>}
                  <span>{item.name}</span>
                  <button
                    type="button"
                    onClick={() => toggleCompareId(item.id)}
                    aria-label={`Remove ${item.name} from comparison`}
                    className="p-0.5 hover:text-red-500 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {pinnedProfiles.length === 1 && (
                <span className="text-neutral-500 dark:text-neutral-400">
                  · Select one more phenotype card to compare side by side
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="min-h-[34px] px-2.5 text-xs border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                Clear
              </button>
              <button
                type="button"
                disabled={pinnedProfiles.length < 2}
                onClick={() => setCompareModalOpen(true)}
                className="min-h-[34px] px-3.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
              >
                <GitCompareArrows className="w-3.5 h-3.5" />
                <span>Compare Side-by-Side</span>
              </button>
            </div>
          </div>
        );
      })()}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 font-mono-num">
        <span>
          Showing {visibleFiltered.length} of {filtered.length} matching ({ALL_PHENOTYPES.length} total) · Ordered by{' '}
          {sortMode === 'official'
            ? 'Official Classification (1. Capoid → 6. Amerindian)'
            : sortMode === 'name'
            ? 'Name (A–Z)'
            : 'Cephalic Index'}
        </span>
        <span>
          {perf.label} · Batch {perf.atlasBatchSize} · {perf.maxDpr}x DPR
        </span>
      </div>

      {filtered.length === 0 ? (
        <div
          className="py-16 text-center space-y-2 border border-black/10 dark:border-white/10"
          style={{ borderRadius: 'var(--pp-radius)' }}
        >
          <p className="text-sm font-medium">No phenotypes match your filter criteria.</p>
          <button
            type="button"
            onClick={() => {
              setMacroGroupFilter('All');
              setBranchFilter('All');
              setRegionFilter('All');
              setCephalicFilter('All');
              clearDetailedFilters();
              setQuery('');
            }}
            className="text-xs font-semibold underline cursor-pointer"
            style={{ color: 'var(--pp-accent)' }}
          >
            Reset PhenoAtlas Filters
          </button>
        </div>
      ) : groupedByOfficialTree ? (
        <div className="space-y-10">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {groupedByOfficialTree.map(({ group, totalCount }) => (
              <a
                key={group.id}
                href={`#official-group-${group.code}`}
                className="px-2.5 py-1 text-[11px] font-mono-num whitespace-nowrap shrink-0 border border-black/10 dark:border-white/10 hover:border-yellow-500 text-neutral-700 dark:text-neutral-300"
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                {group.code}. {group.name} ({totalCount})
              </a>
            ))}
          </div>

          {groupedByOfficialTree.map(({ group, totalCount, branches }) => {
            const firstTaxon = branches[0]?.items[0]?.officialTaxon;
            const famousInGroup = firstTaxon ? getFamousPeopleForTaxon(firstTaxon) : [];
            return (
              <section key={group.id} id={`official-group-${group.code}`} className="space-y-5 scroll-mt-20">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black/15 dark:border-white/15 pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="px-2.5 py-0.5 text-xs font-mono-num font-bold text-white"
                      style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
                    >
                      {group.code}. {group.name}
                    </span>
                    <span className="text-xs font-mono-num text-neutral-500 dark:text-neutral-400">
                      {totalCount} morphotypes
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">{group.desc}</p>
                </div>

                {famousInGroup.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {famousInGroup.slice(0, 4).map((person) => (
                      <div
                        key={person.id}
                        className="flex items-center gap-2.5 p-2 border border-black/10 dark:border-white/10 bg-white/70 dark:bg-[#131317]"
                        style={{ borderRadius: 'var(--pp-radius)' }}
                      >
                        <FamousPersonAvatar person={person} className="w-11 h-13" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{person.name}</p>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                            {person.occupation} · {person.origin}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {branches.map(({ branch, items }) => (
                  <div key={branch.id} className="space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-black/10 dark:border-white/10 pb-1.5">
                      <h3 className="text-sm font-semibold tracking-tight flex items-center gap-2">
                        <span className="font-mono-num text-xs" style={{ color: 'var(--pp-secondary)' }}>
                          {group.code}.{branch.orderIndex + 1}
                        </span>
                        <span>{branch.name}</span>
                        <span className="text-xs font-normal font-mono-num text-neutral-500 dark:text-neutral-400">
                          ({items.length})
                        </span>
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {items.map(renderCard)}
                    </div>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {visibleFiltered.map(renderCard)}
        </div>
      )}

      {visibleFiltered.length < filtered.length && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + perf.atlasBatchSize)}
            className="min-h-[42px] px-5 py-2 text-xs font-semibold text-black cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--pp-secondary)', borderRadius: 'var(--pp-radius)' }}
          >
            Load Next {Math.min(perf.atlasBatchSize, filtered.length - visibleFiltered.length)} Phenotypes ({filtered.length - visibleFiltered.length} remaining)
          </button>
          <button
            type="button"
            onClick={() => setVisibleLimit(filtered.length)}
            className="min-h-[42px] px-4 py-2 text-xs font-medium border border-black/15 dark:border-white/15 hover:border-yellow-500 cursor-pointer whitespace-nowrap"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            Show All {filtered.length}
          </button>
        </div>
      )}

      {selectedProfile && (() => {
        const modalPhotos = getRealPhotosForPhenotype(selectedProfile, customPhotos);
        const hasCustomMale = Boolean(customPhotos[`${selectedProfile.id}:male`] || customPhotos[selectedProfile.id]);
        const hasCustomFemale = Boolean(customPhotos[`${selectedProfile.id}:female`]);
        const modalPalette = resolveAppearancePalette(
          {
            skinHex: selectedProfile.skinHex,
            hairHex: selectedProfile.hairHex,
            eyeHex: selectedProfile.eyeHex,
          },
          atlasBaseAppearance,
        );

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <div
              className="w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-[#faf9f6] dark:bg-[#131317] text-neutral-900 dark:text-stone-100 border border-black/15 dark:border-white/15"
              style={{ borderRadius: 'var(--pp-radius)' }}
              role="dialog"
              aria-modal="true"
              aria-label={selectedProfile.name}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-5 py-4 border-b border-black/10 dark:border-white/10 bg-[#faf9f6]/95 dark:bg-[#131317]/95 backdrop-blur-md">
                <div className="min-w-0">
                  {(() => {
                    const cls = classifyPhenotypeOfficial(selectedProfile);
                    return (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                        {cls.macroGroupCode}.{cls.branchRank + 1} {cls.macroGroupName} › {cls.branchName} · {selectedProfile.macroRegion} · {selectedProfile.subgroup}
                      </p>
                    );
                  })()}
                  <h2 className="text-xl font-bold truncate">{selectedProfile.name} — Male &amp; Female Reference</h2>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(() => {
                    const currentIdx = filtered.findIndex((item) => item.id === selectedProfile.id);
                    if (currentIdx === -1) return null;
                    const prevItem = currentIdx > 0 ? filtered[currentIdx - 1] : null;
                    const nextItem = currentIdx < filtered.length - 1 ? filtered[currentIdx + 1] : null;
                    return (
                      <>
                        <button
                          type="button"
                          disabled={!prevItem}
                          onClick={() => prevItem && setSelectedProfile(prevItem)}
                          className="min-h-[38px] px-2.5 text-xs font-medium border border-black/15 dark:border-white/15 hover:border-yellow-500 disabled:opacity-35 flex items-center gap-1 cursor-pointer"
                          style={{ borderRadius: 'var(--pp-radius)' }}
                          title={prevItem ? `Previous: ${prevItem.name}` : 'First item'}
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Prev</span>
                        </button>
                        <span className="text-[11px] font-mono-num text-neutral-500 px-1">
                          {currentIdx + 1}/{filtered.length}
                        </span>
                        <button
                          type="button"
                          disabled={!nextItem}
                          onClick={() => nextItem && setSelectedProfile(nextItem)}
                          className="min-h-[38px] px-2.5 text-xs font-medium border border-black/15 dark:border-white/15 hover:border-yellow-500 disabled:opacity-35 flex items-center gap-1 cursor-pointer"
                          style={{ borderRadius: 'var(--pp-radius)' }}
                          title={nextItem ? `Next: ${nextItem.name}` : 'Last item'}
                        >
                          <span className="hidden sm:inline">Next</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => setSelectedProfile(null)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    aria-label="Close phenotype profile"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-5 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 space-y-3">
                  {/* Male & Female Real-Life Plates + Male & Female 50:50 Animated Portraits */}
                  <div className="grid grid-cols-2 gap-3">
                    <div
                      className="relative aspect-[4/5] border border-black/10 dark:border-white/10 overflow-hidden bg-neutral-950"
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      <PhenotypePlateImage
                        profile={selectedProfile}
                        sex="male"
                        customSrc={hasCustomMale ? modalPhotos.male.src : undefined}
                        alt={modalPhotos.male.alt}
                        eager
                      />
                      {hasCustomMale && (
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent px-2.5 py-2">
                          <p className="text-[11px] font-semibold text-white">♂ Male Custom Reference</p>
                          <p className="text-[10px] text-stone-300 truncate">{modalPhotos.male.sourceNote}</p>
                        </div>
                      )}
                    </div>

                    <div
                      className="relative aspect-[4/5] border border-black/10 dark:border-white/10 overflow-hidden bg-neutral-950"
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      <PhenotypePlateImage
                        profile={selectedProfile}
                        sex="female"
                        customSrc={hasCustomFemale ? modalPhotos.female.src : undefined}
                        alt={modalPhotos.female.alt}
                        eager
                      />
                      {hasCustomFemale && (
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent px-2.5 py-2">
                          <p className="text-[11px] font-semibold text-white">♀ Female Custom Reference</p>
                          <p className="text-[10px] text-stone-300 truncate">{modalPhotos.female.sourceNote}</p>
                        </div>
                      )}
                    </div>

                    <div
                      className={`relative aspect-[4/5] border overflow-hidden bg-neutral-950 ${
                        modalSaveSex === 'male'
                          ? 'border-yellow-500'
                          : 'border-black/10 dark:border-white/10'
                      }`}
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      <PortraitCanvas
                        ref={modalSaveSex === 'male' ? modalCanvasRef : undefined}
                        traits={selectedProfile.traits}
                        appearance={getPhenotypeAppearance(selectedProfile, 'male')}
                        colors={modalPalette}
                        style={renderStyle}
                        viewAngle={modalViewAngle}
                        guides={{
                          cranialSphere: modalGuides,
                          thirdsAndFifths: modalGuides,
                          calipers: false,
                          landmarkPins: false,
                          jawPlanes: false,
                          subsurfacePlanes: true,
                        }}
                        customConfig={customConfig}
                        animate={modalAnimate}
                        compact
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent px-2.5 py-2">
                        <p className="text-[11px] font-semibold text-yellow-300">
                          ♂ Male {modalAnimate ? 'Animated' : 'Static'}
                        </p>
                        <p className="text-[10px] text-stone-300 truncate">
                          {getPhenotypeAppearance(selectedProfile, 'male').hairstyle}
                        </p>
                      </div>
                    </div>

                    <div
                      className={`relative aspect-[4/5] border overflow-hidden bg-neutral-950 ${
                        modalSaveSex === 'female'
                          ? 'border-yellow-500'
                          : 'border-black/10 dark:border-white/10'
                      }`}
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      <PortraitCanvas
                        ref={modalSaveSex === 'female' ? modalCanvasRef : undefined}
                        traits={selectedProfile.traits}
                        appearance={getPhenotypeAppearance(selectedProfile, 'female')}
                        colors={modalPalette}
                        style={renderStyle}
                        viewAngle={modalViewAngle}
                        guides={{
                          cranialSphere: modalGuides,
                          thirdsAndFifths: modalGuides,
                          calipers: false,
                          landmarkPins: false,
                          jawPlanes: false,
                          subsurfacePlanes: true,
                        }}
                        customConfig={customConfig}
                        animate={modalAnimate}
                        compact
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent px-2.5 py-2">
                        <p className="text-[11px] font-semibold text-yellow-300">
                          ♀ Female {modalAnimate ? 'Animated' : 'Static'}
                        </p>
                        <p className="text-[10px] text-stone-300 truncate">
                          {getPhenotypeAppearance(selectedProfile, 'female').hairstyle}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Modal Angle, Save Sex & Animation Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1 bg-black/5 dark:bg-white/5 p-1 rounded-md">
                      {(
                        [
                          { id: 'dual', label: 'Dual' },
                          { id: 'front', label: 'Front' },
                          { id: 'threeQuarter', label: '3/4 L' },
                          { id: 'threeQuarterRight', label: '3/4 R' },
                          { id: 'profile', label: 'Prof L' },
                          { id: 'profileRight', label: 'Prof R' },
                        ] as { id: ViewAngle; label: string }[]
                      ).map((ang) => (
                        <button
                          key={ang.id}
                          type="button"
                          onClick={() => setModalViewAngle(ang.id)}
                          className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                            modalViewAngle === ang.id
                              ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                              : 'text-neutral-500 dark:text-neutral-400'
                          }`}
                        >
                          {ang.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setModalGuides((v) => !v)}
                        className={`px-2.5 py-1.5 text-[11px] font-semibold border rounded cursor-pointer whitespace-nowrap ${
                          modalGuides
                            ? 'border-yellow-500/70 text-yellow-500 bg-yellow-500/10'
                            : 'border-black/15 dark:border-white/15 text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        {modalGuides ? 'Guides: ON' : 'Guides: OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setModalAnimate((v) => !v)}
                        className="px-2.5 py-1.5 text-[11px] font-semibold border border-black/15 dark:border-white/15 rounded flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        {modalAnimate ? (
                          <Pause className="w-3 h-3" style={{ color: 'var(--pp-accent)' }} />
                        ) : (
                          <Play className="w-3 h-3" style={{ color: 'var(--pp-secondary)' }} />
                        )}
                        <span>{modalAnimate ? 'Pause' : 'Play'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Photo Override & Save Reference Controls */}
                  <div className="space-y-2">
                    <input
                      ref={customPhotoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        handleUploadRealPhoto(`${selectedProfile.id}:${uploadTargetSex}`, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setUploadTargetSex('male');
                            customPhotoInputRef.current?.click();
                          }}
                          className="flex-1 min-h-[36px] px-2.5 text-xs font-medium border border-black/15 dark:border-white/15 hover:border-yellow-500 flex items-center justify-center gap-1.5 cursor-pointer"
                          style={{ borderRadius: 'var(--pp-radius)' }}
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>Upload ♂ Photo</span>
                        </button>
                        {hasCustomMale && (
                          <button
                            type="button"
                            onClick={() => {
                              saveCustomPhotoOverride(`${selectedProfile.id}:male`, null);
                              saveCustomPhotoOverride(selectedProfile.id, null);
                            }}
                            title="Reset Male Photo"
                            className="min-h-[36px] px-2 text-xs border border-black/15 dark:border-white/15 hover:text-red-500 flex items-center cursor-pointer"
                            style={{ borderRadius: 'var(--pp-radius)' }}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setUploadTargetSex('female');
                            customPhotoInputRef.current?.click();
                          }}
                          className="flex-1 min-h-[36px] px-2.5 text-xs font-medium border border-black/15 dark:border-white/15 hover:border-yellow-500 flex items-center justify-center gap-1.5 cursor-pointer"
                          style={{ borderRadius: 'var(--pp-radius)' }}
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>Upload ♀ Photo</span>
                        </button>
                        {hasCustomFemale && (
                          <button
                            type="button"
                            onClick={() => saveCustomPhotoOverride(`${selectedProfile.id}:female`, null)}
                            title="Reset Female Photo"
                            className="min-h-[36px] px-2 text-xs border border-black/15 dark:border-white/15 hover:text-red-500 flex items-center cursor-pointer"
                            style={{ borderRadius: 'var(--pp-radius)' }}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <div className="flex items-center gap-1 p-1 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10" style={{ borderRadius: 'var(--pp-radius)' }}>
                        <button
                          type="button"
                          onClick={() => setModalSaveSex('male')}
                          className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                            modalSaveSex === 'male'
                              ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                              : 'text-neutral-500'
                          }`}
                          style={{ borderRadius: 'calc(var(--pp-radius) - 2px)' }}
                        >
                          ♂ Male
                        </button>
                        <button
                          type="button"
                          onClick={() => setModalSaveSex('female')}
                          className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                            modalSaveSex === 'female'
                              ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                              : 'text-neutral-500'
                          }`}
                          style={{ borderRadius: 'calc(var(--pp-radius) - 2px)' }}
                        >
                          ♀ Female
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveSelectedPicture}
                        className="flex-1 min-h-[40px] px-3 text-xs font-semibold text-black flex items-center justify-center gap-2 cursor-pointer"
                        style={{ backgroundColor: 'var(--pp-secondary)', borderRadius: 'var(--pp-radius)' }}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          {savedFeedback
                            ? 'Saved Picture PNG!'
                            : `Save ${modalSaveSex === 'male' ? '♂ Male' : '♀ Female'} Picture`}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6 space-y-4">
                  <p className="text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                    {selectedProfile.summary}
                  </p>

                  <dl className="grid grid-cols-2 gap-3 text-xs border-y border-black/10 dark:border-white/10 py-3">
                    <div>
                      <dt className="text-neutral-500">Official Classification</dt>
                      <dd className="font-medium mt-0.5">{formatOfficialClassLabel(selectedProfile)}</dd>
                    </div>
                    <div>
                      <dt className="text-neutral-500">Distribution</dt>
                      <dd className="font-medium mt-0.5">{selectedProfile.distribution}</dd>
                    </div>
                    <div>
                      <dt className="text-neutral-500">Cephalic Index</dt>
                      <dd className="font-medium font-mono-num mt-0.5">{selectedProfile.cephalicLabel}</dd>
                    </div>
                    <div>
                      <dt className="text-neutral-500">Nasal &amp; Hair</dt>
                      <dd className="font-medium mt-0.5">
                        {selectedProfile.nasalLabel} · {selectedProfile.hairTextureLabel}
                      </dd>
                    </div>
                  </dl>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                      Character Drawing Cues
                    </h3>
                    <ul className="space-y-1.5 text-xs text-neutral-700 dark:text-neutral-300">
                      {selectedProfile.drawingCues.map((cue, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="font-mono-num font-semibold" style={{ color: 'var(--pp-secondary)' }}>
                            0{idx + 1}.
                          </span>
                          <span>{cue}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {(() => {
                    const modalFamous = getFamousPeopleForPhenotype(selectedProfile, 4);
                    if (modalFamous.length === 0) return null;
                    return (
                      <div className="space-y-2">
                        <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                          Photos of Famous People · {selectedProfile.name}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {modalFamous.map((person) => (
                            <div
                              key={person.id}
                              className="flex items-start gap-2.5 p-2.5 border border-black/10 dark:border-white/10 bg-white/70 dark:bg-black/25"
                              style={{ borderRadius: 'var(--pp-radius)' }}
                            >
                              <FamousPersonAvatar person={person} className="w-12 h-14" />
                              <div className="min-w-0 space-y-0.5">
                                <p className="text-xs font-semibold truncate">{person.name}</p>
                                <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                                  {person.occupation} · {person.origin}
                                </p>
                                <p className="text-[11px] text-neutral-600 dark:text-neutral-300 line-clamp-2 leading-snug">
                                  {person.traitNote}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {selectedProfile.relatedIds.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block">
                        Transitional / Neighboring Phenotypes
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {selectedProfile.relatedIds.map((rid) => {
                          const rel = ALL_PHENOTYPES.find((item) => item.id === rid);
                          if (!rel) return null;
                          return (
                            <button
                              key={rid}
                              type="button"
                              onClick={() => setSelectedProfile(rel)}
                              className="text-xs px-2.5 py-1 border border-black/15 dark:border-white/15 hover:border-yellow-500 cursor-pointer"
                              style={{ borderRadius: 'var(--pp-radius)' }}
                            >
                              {rel.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        onAddToMixture(selectedProfile);
                        setSelectedProfile(null);
                      }}
                      className="flex-1 min-h-[44px] px-4 py-2 text-xs font-semibold border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center gap-2 cursor-pointer"
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      <Layers className="w-4 h-4" style={{ color: 'var(--pp-secondary)' }} />
                      <span>Add to PhenoMix</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectForDrawing(selectedProfile);
                        setSelectedProfile(null);
                      }}
                      className="flex-1 min-h-[44px] px-4 py-2 text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
                      style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
                    >
                      <Palette className="w-4 h-4" />
                      <span>Open in Drawing Studio</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
      {compareModalOpen && compareIds.length === 2 && (() => {
        const profA = ALL_PHENOTYPES.find((item) => item.id === compareIds[0]);
        const profB = ALL_PHENOTYPES.find((item) => item.id === compareIds[1]);
        if (!profA || !profB) return null;

        const palA = resolveAppearancePalette(
          { skinHex: profA.skinHex, hairHex: profA.hairHex, eyeHex: profA.eyeHex },
          atlasBaseAppearance,
        );
        const palB = resolveAppearancePalette(
          { skinHex: profB.skinHex, hairHex: profB.hairHex, eyeHex: profB.eyeHex },
          atlasBaseAppearance,
        );
        const traitRows: { key: keyof PhenotypeProfile['traits']; label: string }[] = [
          { key: 'cephalicIndex', label: 'Cephalic Index (Dolicho ↔ Brachy)' },
          { key: 'facialWidth', label: 'Facial Breadth (Bizygomatic)' },
          { key: 'cheekboneProminence', label: 'Malar / Cheekbone Prominence' },
          { key: 'jawAngularity', label: 'Gonial Jaw Angularity' },
          { key: 'chinProjection', label: 'Chin Projection' },
          { key: 'browRidge', label: 'Supraorbital Brow Ridge' },
          { key: 'eyeAperture', label: 'Palpebral Eye Aperture' },
          { key: 'canthalTilt', label: 'Canthal Tilt' },
          { key: 'epicanthicFold', label: 'Epicanthic Fold' },
          { key: 'interocularDistance', label: 'Interocular Spacing' },
          { key: 'nasalBridgeHeight', label: 'Nasal Bridge Height' },
          { key: 'nasalBridgeCurve', label: 'Nasal Dorsum Curve' },
          { key: 'nasalWidth', label: 'Nasal Alar Width' },
          { key: 'nasalTipTilt', label: 'Nasal Tip Tilt' },
          { key: 'lipFullness', label: 'Vermilion Lip Fullness' },
          { key: 'prognathism', label: 'Facial Prognathism' },
          { key: 'hairCurl', label: 'Hair Curl Texture' },
          { key: 'skinToneIndex', label: 'Skin Melanin Index' },
        ];

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <div
              className="w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-[#faf9f6] dark:bg-[#131317] text-neutral-900 dark:text-stone-100 border border-black/15 dark:border-white/15"
              style={{ borderRadius: 'var(--pp-radius)' }}
              role="dialog"
              aria-modal="true"
              aria-label={`Compare ${profA.name} and ${profB.name}`}
            >
              <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-black/10 dark:border-white/10 bg-[#faf9f6]/95 dark:bg-[#131317]/95 backdrop-blur-md">
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Side-by-Side Craniofacial &amp; Anthropometric Comparison
                  </p>
                  <h2 className="text-lg font-bold">
                    {profA.name} <span className="text-neutral-400 font-normal">vs</span> {profB.name}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 p-1 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10" style={{ borderRadius: 'var(--pp-radius)' }}>
                    <button
                      type="button"
                      onClick={() => setCompareSex('male')}
                      className={`px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        compareSex === 'male'
                          ? 'bg-neutral-900 text-white dark:bg-white dark:text-black font-semibold'
                          : 'text-neutral-500'
                      }`}
                      style={{ borderRadius: 'calc(var(--pp-radius) - 2px)' }}
                    >
                      ♂ Male
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareSex('female')}
                      className={`px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        compareSex === 'female'
                          ? 'bg-neutral-900 text-white dark:bg-white dark:text-black font-semibold'
                          : 'text-neutral-500'
                      }`}
                      style={{ borderRadius: 'calc(var(--pp-radius) - 2px)' }}
                    >
                      ♀ Female
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCompareModalOpen(false)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    aria-label="Close comparison"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-5 md:p-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { prof: profA, pal: palA, slot: 'A' },
                    { prof: profB, pal: palB, slot: 'B' },
                  ].map(({ prof, pal, slot }) => (
                    <div
                      key={prof.id}
                      className="border border-black/10 dark:border-white/10 overflow-hidden bg-white dark:bg-black/20"
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      <div className="aspect-[4/5] bg-neutral-100 dark:bg-neutral-950 relative">
                        <PortraitCanvas
                          traits={prof.traits}
                          appearance={getPhenotypeAppearance(prof, compareSex)}
                          colors={pal}
                          style={renderStyle}
                          viewAngle="front"
                          guides={DEFAULT_MINI_GUIDES}
                          customConfig={customConfig}
                          animate={animateCards}
                          compact
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent px-3 py-2">
                          <p className="text-xs font-bold text-white">
                            {slot}: {prof.name}
                          </p>
                          <p className="text-[11px] text-stone-300">
                            {formatOfficialClassLabel(prof)} · {prof.macroRegion}
                          </p>
                        </div>
                      </div>
                      <div className="p-3 space-y-1.5 text-xs">
                        <p className="text-neutral-600 dark:text-neutral-400">{prof.distribution}</p>
                        <p className="font-mono-num text-[11px] text-neutral-500">
                          {prof.cephalicLabel} · {prof.facialLabel} · {prof.nasalLabel}
                        </p>
                        <div className="flex items-center gap-2 pt-1">
                          <span className="w-4 h-4 rounded-full border border-black/20 dark:border-white/20" style={{ backgroundColor: prof.skinHex }} title={`Skin ${prof.skinHex}`} />
                          <span className="w-4 h-4 rounded-full border border-black/20 dark:border-white/20" style={{ backgroundColor: prof.hairHex }} title={`Hair ${prof.hairHex}`} />
                          <span className="w-4 h-4 rounded-full border border-black/20 dark:border-white/20" style={{ backgroundColor: prof.eyeHex }} title={`Eye ${prof.eyeHex}`} />
                          <span className="font-mono-num text-[10px] text-neutral-500">
                            {prof.skinHex} · {prof.hairHex} · {prof.eyeHex}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="overflow-x-auto border border-black/10 dark:border-white/10" style={{ borderRadius: 'var(--pp-radius)' }}>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-black/5 dark:bg-white/5 border-b border-black/10 dark:border-white/10">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Morphometric Trait</th>
                        <th className="py-2.5 px-3 font-semibold text-right font-mono-num">{profA.name}</th>
                        <th className="py-2.5 px-3 font-semibold text-right font-mono-num">{profB.name}</th>
                        <th className="py-2.5 px-3 font-semibold text-right font-mono-num">Δ (B − A)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/10 dark:divide-white/10">
                      {traitRows.map((row) => {
                        const valA = profA.traits[row.key];
                        const valB = profB.traits[row.key];
                        const delta = valB - valA;
                        return (
                          <tr key={row.key} className="hover:bg-black/2 dark:hover:bg-white/2">
                            <td className="py-2 px-3 text-neutral-700 dark:text-neutral-300">{row.label}</td>
                            <td className="py-2 px-3 text-right font-mono-num tabular-nums">{valA}</td>
                            <td className="py-2 px-3 text-right font-mono-num tabular-nums">{valB}</td>
                            <td
                              className={`py-2 px-3 text-right font-mono-num tabular-nums font-semibold ${
                                Math.abs(delta) >= 18
                                  ? 'text-yellow-600 dark:text-yellow-400'
                                  : 'text-neutral-500 dark:text-neutral-400'
                              }`}
                            >
                              {delta > 0 ? `+${delta}` : delta}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
