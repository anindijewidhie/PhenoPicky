import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Download,
  Equal,
  FileJson,
  FileText,
  Globe,
  ImagePlus,
  Images,
  Layers,
  Loader2,
  Lock,
  Palette,
  PenLine,
  Percent,
  Play,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Shuffle,
  Sparkles,
  Square,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { resolveAppearancePaletteWithZepeto } from '../data/palettes';
import {
  OFFICIAL_CLASSIFICATION_TREE,
  classifyPhenotypeOfficial,
  compareOfficialClassification,
  formatOfficialClassLabel,
  formatOfficialCode,
  getOfficialBranchCatalog,
  type OfficialMacroGroupId,
} from '../data/officialClassification';
import {
  ALL_PHENOTYPES,
  MACRO_REGIONS,
  TRAIT_METADATA,
  blendPhenotypes,
  getPhenotypeById,
} from '../data/phenotypes';
import type {
  AnalysisResult,
  AvatarAppearance,
  CustomStudioConfig,
  DrawingStyle,
  GuideOverlays,
  MacroRegion,
  MixtureEntry,
  MorphoTraits,
  SavedCharacter,
  UploadedPhoto,
  ViewAngle,
} from '../types/phenopicky';
import {
  type AdmixtureSuggestionResult,
  suggestAdmixtureFromDescription,
} from '../utils/admixtureSuggestor';
import { detectFacePoseFromDataUrl } from '../utils/facePose';
import {
  type ExportImageFormat,
  type ShareCardMetadata,
  saveImageToFile,
} from '../utils/shareAndExport';
import {
  type ReferenceReportInput,
  downloadReferenceReportJson,
  downloadReferenceReportPdf,
} from '../utils/referenceReportExport';
import { AppearanceControls } from './AppearanceControls';
import { NumericSlider } from './NumericSlider';
import { PortraitCanvas, type PortraitCanvasHandle } from './PortraitCanvas';
import { ShareExportModal } from './ShareExportModal';

interface MixtureLabViewProps {
  mixture: MixtureEntry[];
  traits: MorphoTraits;
  appearance: AvatarAppearance;
  colors: { skinHex: string; hairHex: string; eyeHex: string };
  style: DrawingStyle;
  photos: UploadedPhoto[];
  savedCharacters: SavedCharacter[];
  onMixtureChange: (nextMix: MixtureEntry[], autoApplyBlend?: boolean) => void;
  onTraitsChange: (next: MorphoTraits) => void;
  onAppearanceChange: (next: AvatarAppearance) => void;
  onColorsChange: (next: { skinHex: string; hairHex: string; eyeHex: string }) => void;
  onPhotosChange: React.Dispatch<React.SetStateAction<UploadedPhoto[]>>;
  onSaveCharacter: (name: string, notes: string, thumbDataUrl?: string) => void;
  onLoadCharacter: (char: SavedCharacter) => void;
  onDeleteCharacter: (id: string) => void;
  onSavePicture: (title: string, dataUrl: string, summary: string) => void;
  onOpenGallery: () => void;
  onOpenDrawingStudio: () => void;
  defaultCelebName?: string | null;
  onRandomizeCeleb?: () => void;
  customConfig: CustomStudioConfig;
  onToggleLiveAnimation: () => void;
}

const MIX_GUIDES: GuideOverlays = {
  cranialSphere: false,
  thirdsAndFifths: false,
  calipers: false,
  landmarkPins: false,
  jawPlanes: false,
  subsurfacePlanes: true,
};

const QUICK_BLENDS: { label: string; entries: MixtureEntry[] }[] = [
  {
    label: 'East Asian Heartlands',
    entries: [
      { phenotypeId: 'huanghoid', weight: 40 },
      { phenotypeId: 'changkiangid', weight: 40 },
      { phenotypeId: 'manchu-korean', weight: 20 },
    ],
  },
  {
    label: 'South Asian Plains',
    entries: [
      { phenotypeId: 'north-indid', weight: 40 },
      { phenotypeId: 'gracile-indid', weight: 35 },
      { phenotypeId: 'bengalid', weight: 25 },
    ],
  },
  {
    label: 'Southeast Asian Maritime',
    entries: [
      { phenotypeId: 'deutero-malay', weight: 55 },
      { phenotypeId: 'annamid', weight: 25 },
      { phenotypeId: 'chukiangid', weight: 20 },
    ],
  },
  {
    label: 'European Core',
    entries: [
      { phenotypeId: 'alpinid', weight: 40 },
      { phenotypeId: 'north-atlantid', weight: 35 },
      { phenotypeId: 'gracile-mediterranid', weight: 25 },
    ],
  },
  {
    label: 'Eastern Euro-Pontic',
    entries: [
      { phenotypeId: 'east-europid', weight: 45 },
      { phenotypeId: 'gracile-mediterranid', weight: 30 },
      { phenotypeId: 'pontid', weight: 25 },
    ],
  },
  {
    label: 'MENA & Nile Levant',
    entries: [
      { phenotypeId: 'arabid', weight: 45 },
      { phenotypeId: 'egyptid', weight: 35 },
      { phenotypeId: 'gracile-mediterranid', weight: 20 },
    ],
  },
  {
    label: 'Sub-Saharan Africa',
    entries: [
      { phenotypeId: 'north-bantuid', weight: 40 },
      { phenotypeId: 'congolesid', weight: 35 },
      { phenotypeId: 'sudanid', weight: 25 },
    ],
  },
  {
    label: 'Horn & Red Sea',
    entries: [
      { phenotypeId: 'ethiopid', weight: 55 },
      { phenotypeId: 'arabid', weight: 25 },
      { phenotypeId: 'north-bantuid', weight: 20 },
    ],
  },
  {
    label: 'Latin American Mestizo',
    entries: [
      { phenotypeId: 'gracile-mediterranid', weight: 45 },
      { phenotypeId: 'isthmid', weight: 35 },
      { phenotypeId: 'central-andid', weight: 20 },
    ],
  },
  {
    label: 'Atlantic Cosmopolitan',
    entries: [
      { phenotypeId: 'north-atlantid', weight: 40 },
      { phenotypeId: 'sudanid', weight: 25 },
      { phenotypeId: 'gracile-mediterranid', weight: 20 },
      { phenotypeId: 'isthmid', weight: 15 },
    ],
  },
];

const MOST_COMMON_WORLD_PHENOTYPES: {
  id: string;
  label: string;
  regionHint: string;
}[] = [
  { id: 'huanghoid', label: 'Huanghoid', regionHint: 'North & East China' },
  { id: 'changkiangid', label: 'Changkiangid', regionHint: 'Central Yangtze' },
  { id: 'chukiangid', label: 'Chukiangid', regionHint: 'South China' },
  { id: 'manchu-korean', label: 'Manchu-Korean', regionHint: 'Korea & NE Asia' },
  { id: 'north-indid', label: 'North Indid', regionHint: 'Northern South Asia' },
  { id: 'gracile-indid', label: 'Gracile Indid', regionHint: 'India & Pakistan' },
  { id: 'indo-brachid', label: 'Indo-Brachid', regionHint: 'West & Central India' },
  { id: 'bengalid', label: 'Bengalid', regionHint: 'Bengal & East India' },
  { id: 'deutero-malay', label: 'Deutero-Malayid', regionHint: 'Maritime SE Asia' },
  { id: 'annamid', label: 'Annamid', regionHint: 'Mainland SE Asia' },
  { id: 'gracile-mediterranid', label: 'Gracile Mediterranid', regionHint: 'Southern Europe' },
  { id: 'alpinid', label: 'Alpinid', regionHint: 'Central & West Europe' },
  { id: 'north-atlantid', label: 'North Atlantid', regionHint: 'Northwest Europe' },
  { id: 'east-europid', label: 'East Europid', regionHint: 'Eastern Europe' },
  { id: 'arabid', label: 'Arabid', regionHint: 'Arabia & Levant' },
  { id: 'egyptid', label: 'Egyptid', regionHint: 'Nile & North Africa' },
  { id: 'sudanid', label: 'Sudanid', regionHint: 'West & Central Sahel' },
  { id: 'congolesid', label: 'Congolesid', regionHint: 'Central Africa' },
  { id: 'north-bantuid', label: 'North Bantuid', regionHint: 'East & Southern Africa' },
  { id: 'ethiopid', label: 'Ethiopid', regionHint: 'Horn of Africa' },
  { id: 'isthmid', label: 'Isthmid', regionHint: 'Mesoamerica' },
  { id: 'central-andid', label: 'Central Andid', regionHint: 'Andean South America' },
];

async function extractPaletteFromDataUrl(
  dataUrl: string,
): Promise<{ skin: string; hair: string; eye: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const off = document.createElement('canvas');
      off.width = 96;
      off.height = 96;
      const ctx = off.getContext('2d');
      if (!ctx) {
        resolve({ skin: '#d6a37e', hair: '#261b16', eye: '#382418' });
        return;
      }
      ctx.drawImage(img, 0, 0, 96, 96);
      const data = ctx.getImageData(0, 0, 96, 96).data;
      let sR = 0, sG = 0, sB = 0, sC = 0;
      let hR = 0, hG = 0, hB = 0, hC = 0;
      let eR = 0, eG = 0, eB = 0, eC = 0;

      for (let y = 32; y < 68; y++) {
        for (let x = 32; x < 64; x++) {
          const i = (y * 96 + x) * 4;
          sR += data[i]; sG += data[i + 1]; sB += data[i + 2]; sC++;
        }
      }
      for (let y = 4; y < 22; y++) {
        for (let x = 24; x < 72; x++) {
          const i = (y * 96 + x) * 4;
          hR += data[i]; hG += data[i + 1]; hB += data[i + 2]; hC++;
        }
      }
      for (let y = 38; y < 48; y++) {
        for (let x = 30; x < 66; x++) {
          const i = (y * 96 + x) * 4;
          const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
          if (lum < 145) {
            eR += data[i]; eG += data[i + 1]; eB += data[i + 2]; eC++;
          }
        }
      }
      const toHex = (r: number, g: number, b: number) =>
        '#' +
        [r, g, b]
          .map((n) => Math.min(255, Math.max(0, Math.round(n))).toString(16).padStart(2, '0'))
          .join('');

      resolve({
        skin: sC ? toHex(sR / sC, sG / sC, sB / sC) : '#d6a37e',
        hair: hC ? toHex(hR / hC, hG / hC, hB / hC) : '#261b16',
        eye: eC ? toHex(eR / eC, eG / eC, eB / eC) : '#382418',
      });
    };
    img.onerror = () => resolve({ skin: '#d6a37e', hair: '#261b16', eye: '#382418' });
    img.src = dataUrl;
  });
}

function blendHexList(items: { hex: string; weight: number }[]): string {
  let r = 0, g = 0, b = 0, tot = 0;
  items.forEach(({ hex, weight }) => {
    if (weight <= 0) return;
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return;
    r += parseInt(clean.slice(0, 2), 16) * weight;
    g += parseInt(clean.slice(2, 4), 16) * weight;
    b += parseInt(clean.slice(4, 6), 16) * weight;
    tot += weight;
  });
  if (!tot) return '#d6a37e';
  return (
    '#' +
    [r / tot, g / tot, b / tot]
      .map((n) => Math.min(255, Math.max(0, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
  );
}

async function compressImageFileToDataUrl(
  file: File,
): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 1024;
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
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.88), mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const MAX_SUGGESTOR_IMAGES = 8;

export function MixtureLabView({
  mixture,
  traits,
  appearance,
  colors,
  style,
  photos,
  savedCharacters,
  onMixtureChange,
  onTraitsChange,
  onAppearanceChange,
  onColorsChange,
  onPhotosChange,
  onSaveCharacter,
  onLoadCharacter,
  onDeleteCharacter,
  onSavePicture,
  onOpenGallery,
  onOpenDrawingStudio,
  defaultCelebName,
  onRandomizeCeleb,
  customConfig,
  onToggleLiveAnimation,
}: MixtureLabViewProps) {
  const canvasRef = useRef<PortraitCanvasHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activePhenoMixMenu, setActivePhenoMixMenu] = useState<'selector' | 'suggestor'>('selector');
  const [suggestSourceMode, setSuggestSourceMode] = useState<'files' | 'websites' | 'description'>('files');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  const [viewAngle, setViewAngle] = useState<ViewAngle>('dual');
  const [blendSource, setBlendSource] = useState<'hybrid' | 'photos' | 'phenotypes'>('hybrid');
  const [photoDisplayMode, setPhotoDisplayMode] = useState<'side' | 'overlay'>('side');
  const [photoOpacity, setPhotoOpacity] = useState(85);
  const [webUrl, setWebUrl] = useState('');
  const [webLoading, setWebLoading] = useState(false);
  const [suggestAnalyzing, setSuggestAnalyzing] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);

  const [lockedIds, setLockedIds] = useState<Record<string, boolean>>({});
  const [phenotypeQuery, setPhenotypeQuery] = useState('');
  const [selectorRegion, setSelectorRegion] = useState<'All' | MacroRegion>('All');
  const [selectorClassFilter, setSelectorClassFilter] = useState<string>('All');
  const [admixturePrompt, setAdmixturePrompt] = useState('');
  const [admixtureSuggestion, setAdmixtureSuggestion] =
    useState<AdmixtureSuggestionResult | null>(null);
  const [exportFormat, setExportFormat] = useState<ExportImageFormat>('image/png');
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [sharePortraitUrl, setSharePortraitUrl] = useState<string | null>(null);

  const [traitCategory, setTraitCategory] = useState<
    'Cranial & Jaw' | 'Eyes & Brow' | 'Nose & Mouth' | 'Pigment & Hair'
  >('Cranial & Jaw');
  const [addPhenotypeId, setAddPhenotypeId] = useState<string>(ALL_PHENOTYPES[1].id);
  const [commonPickMode, setCommonPickMode] = useState<'add' | 'solo'>('add');
  const [characterName, setCharacterName] = useState('');
  const [characterNotes, setCharacterNotes] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const blendedSummary = useMemo(() => blendPhenotypes(mixture), [mixture]);
  const totalWeight = useMemo(
    () => mixture.reduce((s, item) => s + item.weight, 0) || 1,
    [mixture],
  );

  // Normalized breakdown for telemetry bar & share card
  const breakdown = useMemo(
    () =>
      mixture.map((entry) => {
        const profile = getPhenotypeById(entry.phenotypeId);
        return {
          id: entry.phenotypeId,
          name: profile?.name || entry.phenotypeId,
          taxon: profile ? formatOfficialClassLabel(profile) : 'Custom',
          pct: Math.round((entry.weight / totalWeight) * 100),
        };
      }),
    [mixture, totalWeight],
  );

  const officialBranchCatalog = useMemo(() => getOfficialBranchCatalog(), []);

  const filteredSelectorCatalog = useMemo(() => {
    const q = phenotypeQuery.trim().toLowerCase();
    return ALL_PHENOTYPES.filter((p) => {
      const cls = classifyPhenotypeOfficial(p);
      let classMatch = true;
      if (selectorClassFilter.startsWith('group:')) {
        classMatch = cls.macroGroupId === (selectorClassFilter.slice(6) as OfficialMacroGroupId);
      } else if (selectorClassFilter.startsWith('branch:')) {
        classMatch = cls.branchId === selectorClassFilter.slice(7);
      }
      const regionMatch = selectorRegion === 'All' || p.macroRegion === selectorRegion;
      if (!classMatch || !regionMatch) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        cls.macroGroupName.toLowerCase().includes(q) ||
        cls.branchName.toLowerCase().includes(q) ||
        p.officialTaxon.toLowerCase().includes(q) ||
        p.subgroup.toLowerCase().includes(q) ||
        p.distribution.toLowerCase().includes(q) ||
        p.macroRegion.toLowerCase().includes(q)
      );
    }).sort(compareOfficialClassification);
  }, [phenotypeQuery, selectorRegion, selectorClassFilter]);

  const quickSearchMatches = useMemo(() => {
    if (!phenotypeQuery.trim() && selectorRegion === 'All' && selectorClassFilter === 'All') return [];
    return filteredSelectorCatalog.slice(0, 8);
  }, [filteredSelectorCatalog, phenotypeQuery, selectorRegion, selectorClassFilter]);

  useEffect(() => {
    if (
      filteredSelectorCatalog.length > 0 &&
      !filteredSelectorCatalog.some((p) => p.id === addPhenotypeId)
    ) {
      setAddPhenotypeId(filteredSelectorCatalog[0].id);
    }
  }, [filteredSelectorCatalog, addPhenotypeId]);

  // Combine photo-extracted palettes if photos are present and blendSource !== 'phenotypes'
  const effectiveBaseColors = useMemo(() => {
    const photosWithPal = photos.filter((p) => p.extractedPalette);
    if (photosWithPal.length === 0 || blendSource === 'phenotypes') {
      return colors;
    }
    const photoSkin = blendHexList(
      photosWithPal.map((p) => ({ hex: p.extractedPalette!.skin, weight: p.mixWeight })),
    );
    const photoHair = blendHexList(
      photosWithPal.map((p) => ({ hex: p.extractedPalette!.hair, weight: p.mixWeight })),
    );
    const photoEye = blendHexList(
      photosWithPal.map((p) => ({ hex: p.extractedPalette!.eye, weight: p.mixWeight })),
    );
    if (blendSource === 'photos') {
      return { skinHex: photoSkin, hairHex: photoHair, eyeHex: photoEye };
    }
    return {
      skinHex: blendHexList([{ hex: colors.skinHex, weight: 0.4 }, { hex: photoSkin, weight: 0.6 }]),
      hairHex: blendHexList([{ hex: colors.hairHex, weight: 0.4 }, { hex: photoHair, weight: 0.6 }]),
      eyeHex: blendHexList([{ hex: colors.eyeHex, weight: 0.4 }, { hex: photoEye, weight: 0.6 }]),
    };
  }, [colors, photos, blendSource]);

  const resolvedPalette = useMemo(
    () =>
      resolveAppearancePaletteWithZepeto(
        effectiveBaseColors,
        appearance,
        style === 'zepeto' && customConfig.zepetoMode !== false,
      ),
    [effectiveBaseColors, appearance, style, customConfig.zepetoMode],
  );

  const cranioTelemetry = useMemo(() => {
    const ciApprox = Math.round(70 + (traits.cephalicIndex / 100) * 18);
    const facialClass =
      traits.facialWidth >= 66
        ? 'Euryprosopic'
        : traits.facialWidth <= 45
        ? 'Leptoprosopic'
        : 'Mesoprosopic';
    const nasalClass =
      traits.nasalWidth >= 68
        ? 'Platyrrhine'
        : traits.nasalWidth <= 44
        ? 'Leptorrhine'
        : 'Mesorrhine';
    return { ciApprox, facialClass, nasalClass };
  }, [traits]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3200);
  };

  const handleWeightChange = (index: number, nextWeight: number) => {
    const updated = mixture.map((item, idx) =>
      idx === index ? { ...item, weight: Math.max(0, Math.min(100, nextWeight)) } : item,
    );
    onMixtureChange(updated, true);
  };

  const handleNormalizeWeights = () => {
    if (!mixture.length) return;
    const sum = mixture.reduce((s, m) => s + m.weight, 0);
    if (sum <= 0) {
      handleEqualizeWeights();
      return;
    }
    let running = 0;
    const normalized = mixture.map((m, idx) => {
      if (idx === mixture.length - 1) {
        return { ...m, weight: Math.max(0, 100 - running) };
      }
      const w = Math.round((m.weight / sum) * 100);
      running += w;
      return { ...m, weight: w };
    });
    onMixtureChange(normalized, true);
    showToast('Normalized mixture weights to exact 100%.');
  };

  const handleEqualizeWeights = () => {
    if (!mixture.length) return;
    const base = Math.floor(100 / mixture.length);
    const rem = 100 - base * mixture.length;
    const equalized = mixture.map((m, idx) => ({
      ...m,
      weight: base + (idx < rem ? 1 : 0),
    }));
    onMixtureChange(equalized, true);
    showToast(`Equalized across ${mixture.length} phenotype component(s).`);
  };

  const toggleLock = (phenotypeId: string) => {
    setLockedIds((prev) => ({ ...prev, [phenotypeId]: !prev[phenotypeId] }));
  };

  const handleAddPhenotypeById = (id: string) => {
    if (mixture.some((m) => m.phenotypeId === id)) {
      showToast('This phenotype is already in your PhenoMix blend.');
      return;
    }
    if (mixture.length >= 5) {
      const updated = [...mixture.slice(0, 4), { phenotypeId: id, weight: 25 }];
      onMixtureChange(updated, true);
      setPhenotypeQuery('');
      showToast('Replaced last slot (5/5 max) with selected phenotype.');
      return;
    }
    onMixtureChange([...mixture, { phenotypeId: id, weight: 25 }], true);
    setPhenotypeQuery('');
  };

  const handleSetSinglePhenotypeById = (id: string) => {
    onMixtureChange([{ phenotypeId: id, weight: 100 }], true);
    setPhenotypeQuery('');
    const prof = getPhenotypeById(id);
    if (prof) showToast(`Selected ${prof.name} (100%).`);
  };

  const handleAddComponent = () => {
    handleAddPhenotypeById(addPhenotypeId);
  };

  const handleSuggestAdmixture = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSuggestError(null);
    if (!admixturePrompt.trim()) {
      setSuggestError('Write a description of your desired admixture first.');
      return;
    }
    const result = suggestAdmixtureFromDescription(admixturePrompt);
    setAdmixtureSuggestion(result);
  };

  const handleSuggestFromImages = async () => {
    if (photos.length === 0) {
      setSuggestError('Upload at least one image from files or websites first.');
      return;
    }
    setSuggestAnalyzing(true);
    setSuggestError(null);
    try {
      const catalogSummary = ALL_PHENOTYPES.map((p) => ({
        id: p.id,
        name: p.name,
        region: p.macroRegion,
      }));
      const res = await fetch('/api/analyze-phenotypes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images: photos.map((p) => ({
            dataUrl: p.dataUrl,
            mimeType: p.mimeType,
            angle: p.angle,
          })),
          catalogSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze uploaded images.');
      }
      const analysis = data as AnalysisResult;
      const validIds = new Set(ALL_PHENOTYPES.map((p) => p.id));
      const matched = (analysis.detectedPhenotypes || [])
        .filter((d) => validIds.has(d.phenotypeId) && d.confidencePct > 0)
        .slice(0, 5);

      const rawMix: MixtureEntry[] =
        matched.length > 0
          ? matched.map((m) => ({
              phenotypeId: m.phenotypeId,
              weight: Math.max(1, Math.round(m.confidencePct)),
            }))
          : [{ phenotypeId: ALL_PHENOTYPES[0].id, weight: 100 }];

      const sum = rawMix.reduce((acc, item) => acc + item.weight, 0) || 1;
      let running = 0;
      const normalizedMix = rawMix.map((item, idx) => {
        if (idx === rawMix.length - 1) {
          return { ...item, weight: Math.max(1, 100 - running) };
        }
        const w = Math.max(1, Math.round((item.weight / sum) * 100));
        running += w;
        return { ...item, weight: w };
      });

      const appearancePatch: Partial<AvatarAppearance> = {};
      const shapeLower = (analysis.faceShapeLabel || '').toLowerCase();
      if (shapeLower.includes('round')) appearancePatch.faceShape = 'Round';
      else if (shapeLower.includes('square')) appearancePatch.faceShape = 'Square';
      else if (shapeLower.includes('heart') || shapeLower.includes('v-line')) appearancePatch.faceShape = 'Heart / V-Line';
      else if (shapeLower.includes('diamond')) appearancePatch.faceShape = 'Diamond';
      else if (shapeLower.includes('oblong') || shapeLower.includes('long')) appearancePatch.faceShape = 'Oblong';
      else if (shapeLower.includes('oval')) appearancePatch.faceShape = 'Oval';

      const cues = [
        ...matched.map((m) => `${m.name}: ${m.visualCues}`),
        ...(analysis.multiPhotoNotes ? [analysis.multiPhotoNotes] : []),
      ].slice(0, 5);

      const fallbackBlend = blendPhenotypes(normalizedMix);
      setAdmixtureSuggestion({
        mixture: normalizedMix,
        traits: analysis.traits || fallbackBlend.traits,
        colors: {
          skinHex: analysis.skinHex || fallbackBlend.skinHex,
          hairHex: analysis.hairHex || fallbackBlend.hairHex,
          eyeHex: analysis.eyeHex || fallbackBlend.eyeHex,
        },
        appearancePatch,
        rationale:
          analysis.artisticSummary ||
          `Multi-image admixture inferred from ${photos.length} uploaded image${photos.length > 1 ? 's' : ''}.`,
        matchedCues: cues,
        source: 'ai',
      });
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : 'Unable to suggest admixture from images.');
    } finally {
      setSuggestAnalyzing(false);
    }
  };

  const handleApplySuggestion = (result: AdmixtureSuggestionResult, switchToSelector = false) => {
    onMixtureChange(result.mixture, false);
    onTraitsChange(result.traits);
    onColorsChange(result.colors);
    if (Object.keys(result.appearancePatch).length > 0) {
      onAppearanceChange({
        ...appearance,
        ...result.appearancePatch,
      });
    }
    if (switchToSelector) {
      setActivePhenoMixMenu('selector');
    }
    showToast(
      result.source === 'ai'
        ? 'Applied multi-image PhenoMix suggestion to canvas!'
        : 'Applied written admixture suggestion to canvas!',
    );
  };

  const handleRemoveComponent = (index: number) => {
    if (mixture.length <= 1) return;
    onMixtureChange(
      mixture.filter((_, idx) => idx !== index),
      true,
    );
  };

  const handleRandomMix = () => {
    const lockedEntries = mixture.filter((m) => lockedIds[m.phenotypeId]);
    const lockedSum = lockedEntries.reduce((s, m) => s + m.weight, 0);
    const targetSlots = Math.max(lockedEntries.length + 1, 2 + Math.floor(Math.random() * 2));
    const openCount = Math.min(5 - lockedEntries.length, Math.max(1, targetSlots - lockedEntries.length));
    const available = ALL_PHENOTYPES.filter((p) => !lockedIds[p.id]);
    const picked = [...available].sort(() => Math.random() - 0.5).slice(0, openCount);
    const remainingWeight = Math.max(15, 100 - lockedSum);
    const rawWeights = picked.map(() => 20 + Math.floor(Math.random() * 60));
    const rawSum = rawWeights.reduce((a, b) => a + b, 0) || 1;
    const generated: MixtureEntry[] = picked.map((p, i) => ({
      phenotypeId: p.id,
      weight: Math.max(5, Math.round((rawWeights[i] / rawSum) * remainingWeight)),
    }));
    onMixtureChange([...lockedEntries, ...generated], true);
  };

  const handlePhotoFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setSuggestError(null);
    const remaining = Math.max(0, MAX_SUGGESTOR_IMAGES - photos.length);
    if (remaining === 0) {
      setSuggestError(`Maximum of ${MAX_SUGGESTOR_IMAGES} images reached. Remove one to add more.`);
      return;
    }
    const list = Array.from(files).slice(0, remaining);
    const added: UploadedPhoto[] = [];

    for (const file of list) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const compressed = await compressImageFileToDataUrl(file);
        const [pal, detected] = await Promise.all([
          extractPaletteFromDataUrl(compressed.dataUrl),
          detectFacePoseFromDataUrl(compressed.dataUrl),
        ]);
        added.push({
          id: `mix-file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          source: 'file',
          angle: Math.abs(detected.yaw) >= 65 ? 'Side Profile' : Math.abs(detected.yaw) >= 20 ? '3/4 View' : 'Front',
          dataUrl: compressed.dataUrl,
          mimeType: compressed.mimeType,
          label: file.name.replace(/\.[^/.]+$/, '').slice(0, 16) || 'File Photo',
          mixWeight: 50,
          extractedPalette: pal,
          detectedPose: {
            yaw: detected.yaw,
            pitch: detected.pitch,
            roll: detected.roll,
            cxNorm: detected.cxNorm,
            cyNorm: detected.cyNorm,
            label: detected.label,
          },
        });
      } catch {
        // skip unreadable image file
      }
    }
    if (added.length) {
      onPhotosChange((prev) => [...prev, ...added].slice(0, MAX_SUGGESTOR_IMAGES));
      showToast(`Added ${added.length} image${added.length > 1 ? 's' : ''} from files to Suggestor.`);
    } else {
      setSuggestError('No supported image files (JPEG, PNG, WebP) were found.');
    }
  };

  const handleAddWebPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuggestError(null);
    const rawUrls = webUrl
      .split(/[\n,\s]+/)
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//i.test(u));

    if (rawUrls.length === 0) {
      setSuggestError('Enter one or more valid http/https image or webpage URLs.');
      return;
    }
    const remaining = Math.max(0, MAX_SUGGESTOR_IMAGES - photos.length);
    if (remaining === 0) {
      setSuggestError(`Maximum of ${MAX_SUGGESTOR_IMAGES} images reached. Remove one to add more.`);
      return;
    }

    const urlsToFetch = rawUrls.slice(0, remaining);
    setWebLoading(true);
    const imported: UploadedPhoto[] = [];
    const errors: string[] = [];

    try {
      const results = await Promise.all(
        urlsToFetch.map(async (targetUrl, idx) => {
          try {
            const res = await fetch('/api/fetch-image', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ url: targetUrl }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to load URL');
            const [pal, detected] = await Promise.all([
              extractPaletteFromDataUrl(data.dataUrl),
              detectFacePoseFromDataUrl(data.dataUrl),
            ]);
            let hostLabel = `Web Ref ${photos.length + idx + 1}`;
            try {
              hostLabel = new URL(targetUrl).hostname.replace(/^www\./, '').slice(0, 16);
            } catch {
              // ignore
            }
            imported.push({
              id: `mix-web-${Date.now()}-${idx}`,
              source: 'web',
              angle: Math.abs(detected.yaw) >= 65 ? 'Side Profile' : Math.abs(detected.yaw) >= 20 ? '3/4 View' : 'Front',
              dataUrl: data.dataUrl,
              mimeType: data.mimeType || 'image/jpeg',
              label: hostLabel,
              mixWeight: 50,
              extractedPalette: pal,
              detectedPose: {
                yaw: detected.yaw,
                pitch: detected.pitch,
                roll: detected.roll,
                cxNorm: detected.cxNorm,
                cyNorm: detected.cyNorm,
                label: detected.label,
              },
            });
          } catch (err) {
            errors.push(`${targetUrl.slice(0, 32)}…: ${err instanceof Error ? err.message : 'Failed'}`);
          }
        }),
      );
      void results;

      if (imported.length > 0) {
        onPhotosChange((prev) => [...prev, ...imported].slice(0, MAX_SUGGESTOR_IMAGES));
        setWebUrl('');
        showToast(`Imported ${imported.length} web image${imported.length > 1 ? 's' : ''} to Suggestor.`);
      }
      if (errors.length > 0) {
        setSuggestError(errors.join(' | '));
      }
    } finally {
      setWebLoading(false);
    }
  };

  const handleSavePictureNow = async () => {
    const pngDataUrl = canvasRef.current?.toDataURL('image/png', 2);
    if (!pngDataUrl) return;
    const title = characterName.trim() || `PhenoMix ${blendedSummary.summaryLabel.slice(0, 28)}`;
    onSavePicture(title, pngDataUrl, blendedSummary.summaryLabel);
    try {
      const filename = await saveImageToFile(pngDataUrl, title, exportFormat);
      showToast(`Saved ${filename} & added to Saved Pictures!`);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        showToast('Added to Saved Pictures!');
      }
    }
  };

  const handleOpenShareModal = () => {
    const pngDataUrl = canvasRef.current?.toDataURL('image/png', 2);
    if (!pngDataUrl) return;
    setSharePortraitUrl(pngDataUrl);
    setShareModalOpen(true);
  };

  const buildReferenceReportInput = (includePortrait: boolean): ReferenceReportInput => ({
    title: characterName.trim() || `PhenoMix ${blendedSummary.summaryLabel.slice(0, 36)}`,
    notes: characterNotes.trim(),
    mixture,
    traits,
    appearance,
    palette: resolvedPalette,
    style,
    mixtureSummary: blendedSummary.summaryLabel,
    blendSource,
    photos,
    portraitDataUrl: includePortrait ? canvasRef.current?.toDataURL('image/png', 2) || null : null,
  });

  const handleExportReferencePdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const { filename, pageCount } = await downloadReferenceReportPdf(
        buildReferenceReportInput(true),
      );
      showToast(`Exported ${filename} (${pageCount} page${pageCount > 1 ? 's' : ''}) for reference.`);
    } catch {
      showToast('Failed to generate PDF reference report.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportReferenceJson = () => {
    const { filename } = downloadReferenceReportJson(buildReferenceReportInput(false));
    showToast(`Exported ${filename} (mixture analysis & 18 morphological traits).`);
  };

  const shareCardMeta: ShareCardMetadata = useMemo(
    () => ({
      title: characterName.trim() || 'PhenoMix Custom Character',
      mixtureSummary: blendedSummary.summaryLabel,
      breakdown,
      palette: resolvedPalette,
      traits,
      subtitle: `${appearance.gender} · ${appearance.hairstyle} · Built on PhenoPicky (${ALL_PHENOTYPES.length} Global Phenotypes)`,
    }),
    [characterName, blendedSummary.summaryLabel, breakdown, resolvedPalette, traits, appearance.gender, appearance.hairstyle],
  );

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = characterName.trim() || `Character ${savedCharacters.length + 1}`;
    const thumb = canvasRef.current?.toDataURL('image/jpeg', 1) || undefined;
    onSaveCharacter(cleanName, characterNotes.trim(), thumb);
    setCharacterName('');
    setCharacterNotes('');
    showToast(`Saved "${cleanName}" to Sketchbook.`);
  };

  const visibleTraits = TRAIT_METADATA.filter((t) => t.category === traitCategory);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            PhenoMix Engine · {ALL_PHENOTYPES.length} Global Phenotypes
            {defaultCelebName ? ` · Default: ${defaultCelebName}` : ' · File & Social Export'}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-balance">
            PhenoMix Heritage &amp; ZEPETO Customizer
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onRandomizeCeleb && (
            <button
              type="button"
              onClick={onRandomizeCeleb}
              className="min-h-[40px] px-3.5 py-2 text-xs font-medium border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <Shuffle className="w-3.5 h-3.5" style={{ color: 'var(--pp-accent)' }} />
              <span>Random Celeb</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleRandomMix}
            className="min-h-[40px] px-3.5 py-2 text-xs font-medium border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <Shuffle className="w-3.5 h-3.5" style={{ color: 'var(--pp-secondary)' }} />
            <span>Random Mix</span>
          </button>
          <button
            type="button"
            onClick={onOpenGallery}
            className="min-h-[40px] px-3.5 py-2 text-xs font-medium border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-1.5 cursor-pointer"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <Images className="w-3.5 h-3.5" />
            <span>Saved Pictures</span>
          </button>

          <select
            aria-label="PhenoMix file export format"
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value as ExportImageFormat)}
            className="min-h-[40px] px-2.5 text-xs bg-white dark:bg-[#131317] border border-black/15 dark:border-white/15"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <option value="image/png">PNG</option>
            <option value="image/jpeg">JPEG</option>
            <option value="image/webp">WebP</option>
          </select>

          <button
            type="button"
            onClick={handleSavePictureNow}
            className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-black flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--pp-secondary)', borderRadius: 'var(--pp-radius)' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save File</span>
          </button>

          <button
            type="button"
            onClick={handleOpenShareModal}
            className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share / Card</span>
          </button>

          <button
            type="button"
            onClick={onOpenDrawingStudio}
            className="min-h-[40px] px-3.5 py-2 text-xs font-semibold border border-black/15 dark:border-white/15 hover:border-yellow-500 flex items-center gap-1.5 cursor-pointer"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <Palette className="w-3.5 h-3.5" style={{ color: 'var(--pp-accent)' }} />
            <span>Art Guide</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className="px-4 py-2.5 text-xs font-semibold border border-yellow-500/60 bg-yellow-500/10 text-yellow-500"
          style={{ borderRadius: 'var(--pp-radius)' }}
        >
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live ZEPETO 3D Avatar Preview, Blend Telemetry, Multi-Photo Admixture, & Sketchbook */}
        <div className="lg:col-span-6 space-y-5 lg:sticky lg:top-20">
          <div
            className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] overflow-hidden"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <div className="px-4 py-3 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold truncate max-w-[240px]">
                {blendedSummary.summaryLabel}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleLiveAnimation}
                  className="px-2.5 py-1 text-[11px] font-semibold border border-black/15 dark:border-white/15 rounded-md flex items-center gap-1 cursor-pointer"
                >
                  {customConfig.liveAnimation ? (
                    <Square className="w-3 h-3" style={{ color: 'var(--pp-accent)' }} />
                  ) : (
                    <Play className="w-3 h-3" style={{ color: 'var(--pp-secondary)' }} />
                  )}
                  <span>Anim: {customConfig.liveAnimation ? 'ON' : 'OFF'}</span>
                </button>
                <div className="flex flex-wrap items-center gap-1 bg-black/5 dark:bg-white/5 p-0.5 rounded-md">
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
                      onClick={() => setViewAngle(ang.id)}
                      className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                        viewAngle === ang.id
                          ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                          : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {ang.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="aspect-[16/11] w-full">
              <PortraitCanvas
                ref={canvasRef}
                traits={traits}
                appearance={appearance}
                colors={resolvedPalette}
                style={style}
                viewAngle={viewAngle}
                guides={MIX_GUIDES}
                customConfig={customConfig}
                refPhotos={photos}
                photoDisplayMode={photoDisplayMode}
                photoOpacity={photoOpacity}
                animate
                zepetoMapped={style === 'zepeto' && customConfig.zepetoMode !== false}
              />
            </div>

            {/* PhenoMix Ancestry Bar & Craniofacial Blend Telemetry */}
            <div className="px-4 py-3 border-t border-black/10 dark:border-white/10 space-y-2.5 bg-black/[0.02] dark:bg-white/[0.02]">
              <div className="h-2 w-full rounded-full overflow-hidden flex bg-black/10 dark:bg-white/10">
                {breakdown.map((b, idx) => (
                  <div
                    key={b.id}
                    title={`${b.name}: ${b.pct}%`}
                    style={{
                      width: `${Math.max(2, b.pct)}%`,
                      backgroundColor:
                        idx % 3 === 0
                          ? 'var(--pp-accent)'
                          : idx % 3 === 1
                          ? 'var(--pp-secondary)'
                          : '#78716c',
                    }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="px-2.5 py-1.5 rounded bg-black/5 dark:bg-white/5">
                  <span className="text-neutral-500 block">Cephalic Index</span>
                  <span className="font-mono-num font-bold">~{cranioTelemetry.ciApprox}</span>
                </div>
                <div className="px-2.5 py-1.5 rounded bg-black/5 dark:bg-white/5">
                  <span className="text-neutral-500 block">Facial Index</span>
                  <span className="font-semibold">{cranioTelemetry.facialClass}</span>
                </div>
                <div className="px-2.5 py-1.5 rounded bg-black/5 dark:bg-white/5">
                  <span className="text-neutral-500 block">Nasal Class</span>
                  <span className="font-semibold">{cranioTelemetry.nasalClass}</span>
                </div>
              </div>
            </div>

            {/* Editable Direct Hex Swatches */}
            <div className="p-3.5 border-t border-black/10 dark:border-white/10 grid grid-cols-4 gap-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="color"
                  value={resolvedPalette.skinHex}
                  onChange={(e) => onColorsChange({ ...colors, skinHex: e.target.value })}
                  className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer shrink-0"
                />
                <span className="truncate text-[11px]">Skin</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="color"
                  value={resolvedPalette.hairHex}
                  onChange={(e) => onColorsChange({ ...colors, hairHex: e.target.value })}
                  className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer shrink-0"
                />
                <span className="truncate text-[11px]">Hair</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="color"
                  value={resolvedPalette.eyeHex}
                  onChange={(e) => onColorsChange({ ...colors, eyeHex: e.target.value })}
                  className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer shrink-0"
                />
                <span className="truncate text-[11px]">Eyes</span>
              </label>
              <div className="flex items-center gap-2">
                <span
                  className="w-6 h-6 rounded border border-white/20 shrink-0"
                  style={{ backgroundColor: resolvedPalette.lipHex }}
                />
                <span className="truncate text-[11px]">Lips</span>
              </div>
            </div>

            {/* Professional Reference Export (PDF & JSON) */}
            <div className="px-3.5 py-3 border-t border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold">Professional Reference Report</p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Mixture breakdown, craniofacial indices &amp; all 18 traits
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={handleExportReferencePdf}
                  className="min-h-[40px] px-3 py-1.5 text-xs font-semibold border border-black/15 dark:border-white/15 hover:border-yellow-500 bg-white dark:bg-[#19191f] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  style={{ borderRadius: 'var(--pp-radius)' }}
                  title="Download formatted A4 PDF report with portrait and trait telemetry"
                >
                  {exportingPdf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--pp-accent)' }} />
                  )}
                  <span>{exportingPdf ? 'Exporting...' : 'Download PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportReferenceJson}
                  className="min-h-[40px] px-3 py-1.5 text-xs font-semibold border border-black/15 dark:border-white/15 hover:border-yellow-500 bg-white dark:bg-[#19191f] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  style={{ borderRadius: 'var(--pp-radius)' }}
                  title="Download structured JSON of mixture weights, palette, and 18 morphological traits"
                >
                  <FileJson className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--pp-secondary)' }} />
                  <span>Download JSON</span>
                </button>
              </div>
            </div>
          </div>

          {/* Compact Reference Photo Canvas Comparison Bar (photos are managed in PhenoMix Suggestor) */}
          <div
            className="p-4 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-3 text-xs"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold" style={{ color: 'var(--pp-secondary)' }}>
                  Reference Photo Comparison ({photos.length}/{MAX_SUGGESTOR_IMAGES})
                </h2>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {photos.length > 0
                    ? 'Compare uploaded Suggestor photos side-by-side or morphed on the live canvas.'
                    : 'Upload multiple images from files or websites in the PhenoMix Suggestor menu.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActivePhenoMixMenu('suggestor');
                    setSuggestSourceMode('files');
                  }}
                  className="min-h-[34px] px-3 font-semibold text-black flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--pp-secondary)', borderRadius: 'var(--pp-radius)' }}
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{photos.length > 0 ? 'Manage in Suggestor' : 'Upload in Suggestor'}</span>
                </button>
                {photos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onPhotosChange([])}
                    className="min-h-[34px] px-2.5 border border-black/15 dark:border-white/15 text-neutral-500 hover:text-red-500 cursor-pointer"
                    style={{ borderRadius: 'var(--pp-radius)' }}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {photos.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-black/10 dark:border-white/10">
                <label className="space-y-1">
                  <span className="text-[11px] text-neutral-500 block">Blend Source</span>
                  <select
                    value={blendSource}
                    onChange={(e) => setBlendSource(e.target.value as typeof blendSource)}
                    className="w-full px-2 py-1.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded"
                  >
                    <option value="hybrid" className="bg-white dark:bg-neutral-900">Photos + Phenotypes</option>
                    <option value="photos" className="bg-white dark:bg-neutral-900">Photos Only</option>
                    <option value="phenotypes" className="bg-white dark:bg-neutral-900">Phenotypes Only</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-neutral-500 block">Display Mode</span>
                  <select
                    value={photoDisplayMode}
                    onChange={(e) => setPhotoDisplayMode(e.target.value as typeof photoDisplayMode)}
                    className="w-full px-2 py-1.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded"
                  >
                    <option value="side" className="bg-white dark:bg-neutral-900">Photo Collage</option>
                    <option value="overlay" className="bg-white dark:bg-neutral-900">Ghost Morph</option>
                  </select>
                </label>
                <div>
                  <NumericSlider
                    label="Opacity"
                    value={photoOpacity}
                    min={15}
                    max={100}
                    suffix="%"
                    yellow
                    compact
                    onChange={setPhotoOpacity}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Save Character Preset */}
          <form
            onSubmit={handleSavePreset}
            className="p-4 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-3"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <h2 className="text-sm font-semibold">Save PhenoMix Character to Sketchbook</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={characterName}
                onChange={(e) => setCharacterName(e.target.value)}
                placeholder="Character name (e.g. Sora)"
                className="flex-1 min-h-[40px] px-3 text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-lg focus:outline-none focus:border-yellow-500"
              />
              <button
                type="submit"
                className="min-h-[40px] px-4 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer shrink-0"
                style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Save Preset</span>
              </button>
            </div>
            <input
              type="text"
              value={characterNotes}
              onChange={(e) => setCharacterNotes(e.target.value)}
              placeholder="Optional story notes..."
              className="w-full min-h-[36px] px-3 text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-lg focus:outline-none focus:border-yellow-500"
            />
          </form>

          {savedCharacters.length > 0 && (
            <div
              className="p-4 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-3"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <h2 className="text-sm font-semibold">Saved Characters ({savedCharacters.length})</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {savedCharacters.map((char) => (
                  <div
                    key={char.id}
                    className="p-2.5 border border-black/10 dark:border-white/10 flex items-center justify-between gap-2.5"
                    style={{ borderRadius: 'var(--pp-radius)' }}
                  >
                    {char.thumbnailDataUrl && (
                      <img
                        src={char.thumbnailDataUrl}
                        alt={char.name}
                        className="w-10 h-10 rounded object-cover shrink-0"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => onLoadCharacter(char)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <p className="text-xs font-semibold truncate">{char.name}</p>
                      <p className="text-[11px] text-neutral-500 truncate">
                        {blendPhenotypes(char.mixture).summaryLabel}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCharacter(char.id)}
                      className="p-1.5 text-neutral-400 hover:text-red-500 cursor-pointer shrink-0"
                      aria-label={`Delete ${char.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Separate Menus (Phenotype Selector vs PhenoMix Suggestor), Appearance & 18 Trait Sliders */}
        <div className="lg:col-span-6 space-y-5">
          {/* Separate Top-Level Menu Switcher for Selector vs Suggestor */}
          <div
            role="tablist"
            aria-label="PhenoMix Workspace Menus"
            className="grid grid-cols-2 gap-2 p-1.5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317]"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <button
              role="tab"
              aria-selected={activePhenoMixMenu === 'selector'}
              type="button"
              onClick={() => setActivePhenoMixMenu('selector')}
              className={`min-h-[44px] px-3 py-2 text-left transition-colors flex items-center gap-2.5 cursor-pointer ${
                activePhenoMixMenu === 'selector'
                  ? 'text-white font-semibold'
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-black/5 dark:hover:bg-white/5'
              }`}
              style={{
                backgroundColor: activePhenoMixMenu === 'selector' ? 'var(--pp-accent)' : undefined,
                borderRadius: 'calc(var(--pp-radius) - 2px)',
              }}
            >
              <Layers className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm leading-tight truncate">
                  Phenotype Selector ({mixture.length})
                </div>
                <div
                  className={`text-[10px] truncate ${
                    activePhenoMixMenu === 'selector' ? 'text-white/80' : 'text-neutral-500'
                  }`}
                >
                  Pick &amp; weight {ALL_PHENOTYPES.length} phenotypes
                </div>
              </div>
            </button>

            <button
              role="tab"
              aria-selected={activePhenoMixMenu === 'suggestor'}
              type="button"
              onClick={() => setActivePhenoMixMenu('suggestor')}
              className={`min-h-[44px] px-3 py-2 text-left transition-colors flex items-center gap-2.5 cursor-pointer ${
                activePhenoMixMenu === 'suggestor'
                  ? 'text-black font-semibold'
                  : 'text-neutral-600 dark:text-neutral-400 hover:bg-black/5 dark:hover:bg-white/5'
              }`}
              style={{
                backgroundColor: activePhenoMixMenu === 'suggestor' ? 'var(--pp-secondary)' : undefined,
                borderRadius: 'calc(var(--pp-radius) - 2px)',
              }}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm leading-tight truncate">
                  PhenoMix Suggestor{photos.length > 0 ? ` (${photos.length} img)` : ''}
                </div>
                <div
                  className={`text-[10px] truncate ${
                    activePhenoMixMenu === 'suggestor' ? 'text-black/75' : 'text-neutral-500'
                  }`}
                >
                  Files, websites &amp; written description
                </div>
              </div>
            </button>
          </div>

          {activePhenoMixMenu === 'suggestor' ? (
            <div
              role="tabpanel"
              aria-label="PhenoMix Suggestor"
              className="p-4 sm:p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-4"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" style={{ color: 'var(--pp-secondary)' }} />
                  <span>PhenoMix Admixture Suggestor</span>
                </h2>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Choose your suggestor source: upload multiple images from files or websites, or write an admixture description.
                </p>
              </div>

              {/* 3-Way Suggestor Source Choice: Files vs Websites vs Write Description */}
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'files',
                      label: 'From Files',
                      sub: 'Multi-image upload',
                      icon: Upload,
                    },
                    {
                      id: 'websites',
                      label: 'From Websites',
                      sub: 'Single or batch URLs',
                      icon: Globe,
                    },
                    {
                      id: 'description',
                      label: 'Write Description',
                      sub: 'Text & trait prompt',
                      icon: PenLine,
                    },
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = suggestSourceMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        setSuggestSourceMode(mode.id);
                        setSuggestError(null);
                      }}
                      className={`p-2.5 text-left border transition-colors cursor-pointer flex flex-col gap-1 ${
                        active
                          ? 'border-yellow-500 bg-yellow-500/10 text-neutral-950 dark:text-white'
                          : 'border-black/10 dark:border-white/15 text-neutral-600 dark:text-neutral-400 hover:border-black/30 dark:hover:border-white/30'
                      }`}
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        <Icon
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: active ? 'var(--pp-secondary)' : undefined }}
                        />
                        <span className="truncate">{mode.label}</span>
                      </div>
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                        {mode.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Suggestor Mode 1: Multi-Image Upload from Files */}
              {suggestSourceMode === 'files' && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFiles(true);
                  }}
                  onDragLeave={() => setIsDraggingFiles(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingFiles(false);
                    handlePhotoFiles(e.dataTransfer.files);
                  }}
                  className={`p-5 border-2 border-dashed text-center space-y-2.5 transition-colors ${
                    isDraggingFiles
                      ? 'border-yellow-500 bg-yellow-500/10'
                      : 'border-black/15 dark:border-white/15 bg-black/[0.02] dark:bg-white/[0.02]'
                  }`}
                  style={{ borderRadius: 'var(--pp-radius)' }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      handlePhotoFiles(e.target.files);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <div className="mx-auto w-10 h-10 rounded-full bg-yellow-500/15 flex items-center justify-center">
                    <ImagePlus className="w-5 h-5" style={{ color: 'var(--pp-secondary)' }} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold">
                      Drop multiple face photos here or browse from device
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Supports selecting multiple files at once ({photos.length}/{MAX_SUGGESTOR_IMAGES} queued · JPEG, PNG, WebP).
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={photos.length >= MAX_SUGGESTOR_IMAGES}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[38px] px-4 text-xs font-semibold text-black inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    style={{ backgroundColor: 'var(--pp-secondary)', borderRadius: 'var(--pp-radius)' }}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Select Multiple Image Files</span>
                  </button>
                </div>
              )}

              {/* Suggestor Mode 2: Multi-Image Import from Websites */}
              {suggestSourceMode === 'websites' && (
                <form onSubmit={handleAddWebPhoto} className="space-y-2.5">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold block">
                      Paste One or Multiple Website Image URLs ({photos.length}/{MAX_SUGGESTOR_IMAGES} queued)
                    </span>
                    <textarea
                      rows={3}
                      value={webUrl}
                      onChange={(e) => setWebUrl(e.target.value)}
                      placeholder={'https://example.com/portrait-1.jpg\nhttps://example.com/portrait-2.png\n(Supports direct image URLs or webpage URLs with preview images, one per line)'}
                      className="w-full p-2.5 text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg focus:outline-none focus:border-yellow-500 resize-y"
                    />
                  </label>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Separate multiple URLs by newline or comma to import them together.
                    </span>
                    <button
                      type="submit"
                      disabled={webLoading || !webUrl.trim() || photos.length >= MAX_SUGGESTOR_IMAGES}
                      className="min-h-[38px] px-4 text-xs font-semibold text-white flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
                      style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
                    >
                      {webLoading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Importing...</span>
                        </>
                      ) : (
                        <>
                          <Globe className="w-3.5 h-3.5" />
                          <span>Import Web Image(s)</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* Shared Queued Images & Multi-Photo AI Suggestor CTA (visible in Files & Websites modes) */}
              {(suggestSourceMode === 'files' || suggestSourceMode === 'websites') && (
                <div className="space-y-3 pt-2 border-t border-black/10 dark:border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      Uploaded Suggestor Images ({photos.length}/{MAX_SUGGESTOR_IMAGES})
                    </span>
                    {photos.length > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onPhotosChange([])}
                          className="text-[11px] text-neutral-500 hover:text-red-500 cursor-pointer"
                        >
                          Clear All
                        </button>
                        <button
                          type="button"
                          disabled={suggestAnalyzing}
                          onClick={handleSuggestFromImages}
                          className="min-h-[36px] px-3.5 text-xs font-semibold text-white flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                          style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
                        >
                          {suggestAnalyzing ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Analyzing {photos.length} Image{photos.length > 1 ? 's' : ''}...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Suggest Admixture ({photos.length} Image{photos.length > 1 ? 's' : ''})</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {photos.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {photos.map((item, idx) => (
                        <div
                          key={item.id}
                          className="p-2.5 border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 flex items-center gap-2.5 rounded-lg"
                        >
                          <img
                            src={item.dataUrl}
                            alt={item.label}
                            className="w-12 h-12 rounded object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex justify-between items-center gap-1 text-[11px] font-semibold">
                              <span className="truncate">
                                #{idx + 1} {item.label}
                              </span>
                              <span className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400 shrink-0">
                                {item.source === 'web' ? 'Web' : 'File'}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <select
                                aria-label={`Angle for ${item.label}`}
                                value={item.angle}
                                onChange={(e) => {
                                  const nextAngle = e.target.value as UploadedPhoto['angle'];
                                  onPhotosChange((prev) =>
                                    prev.map((p) => (p.id === item.id ? { ...p, angle: nextAngle } : p)),
                                  );
                                }}
                                className="px-1.5 py-0.5 text-[10px] bg-white dark:bg-neutral-900 border border-black/10 dark:border-white/15 rounded"
                              >
                                <option value="Front">Front</option>
                                <option value="3/4 View">3/4 View</option>
                                <option value="Side Profile">Side Profile</option>
                                <option value="Natural">Natural</option>
                              </select>
                            </div>
                            <NumericSlider
                              label="Weight"
                              value={item.mixWeight}
                              min={5}
                              max={100}
                              suffix="%"
                              compact
                              onChange={(val) => {
                                onPhotosChange((prev) =>
                                  prev.map((p) => (p.id === item.id ? { ...p, mixWeight: val } : p)),
                                );
                              }}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => onPhotosChange((prev) => prev.filter((p) => p.id !== item.id))}
                            className="p-1 text-neutral-400 hover:text-red-500 cursor-pointer shrink-0"
                            aria-label={`Remove ${item.label}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      No images queued yet. Add multiple images from Files or Websites (you can combine both!) and analyze them together.
                    </p>
                  )}
                </div>
              )}

              {/* Suggestor Mode 3: Written Description */}
              {suggestSourceMode === 'description' && (
                <form onSubmit={handleSuggestAdmixture} className="space-y-3">
                  <textarea
                    rows={3}
                    value={admixturePrompt}
                    onChange={(e) => setAdmixturePrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        handleSuggestAdmixture();
                      }
                    }}
                    placeholder="e.g. 50% West African Yoruba, 30% Iberian Mediterranean, 20% Andean with wavy dark hair and warm olive skin..."
                    className="w-full p-2.5 text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/15 rounded-lg focus:outline-none focus:border-yellow-500 resize-y"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        'Half Korean and half Swedish with blonde hair',
                        '50% Ethiopian, 30% Arab, 20% Mediterranean',
                        '45% Andean Quechua, 40% Spanish, 15% Nigerian',
                      ].map((sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => {
                            setAdmixturePrompt(sample);
                            setSuggestError(null);
                            setAdmixtureSuggestion(suggestAdmixtureFromDescription(sample));
                          }}
                          className="px-2 py-1 text-[10px] border border-black/10 dark:border-white/15 hover:border-yellow-500 text-neutral-600 dark:text-neutral-300 cursor-pointer"
                          style={{ borderRadius: 'var(--pp-radius)' }}
                        >
                          {sample}
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="min-h-[36px] px-3.5 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer shrink-0"
                      style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Suggest Admixture</span>
                    </button>
                  </div>
                </form>
              )}

              {suggestError && (
                <div
                  className="p-3 text-xs border border-red-500/40 bg-red-500/10 text-red-500"
                  style={{ borderRadius: 'var(--pp-radius)' }}
                >
                  {suggestError}
                </div>
              )}

              {admixtureSuggestion && (
                <div
                  className="p-3.5 border border-yellow-500/40 bg-yellow-500/5 space-y-2.5 text-xs"
                  style={{ borderRadius: 'var(--pp-radius)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-yellow-600 dark:text-yellow-400 block">
                        {admixtureSuggestion.source === 'ai'
                          ? `Multi-Image Analysis (${photos.length} Photo${photos.length > 1 ? 's' : ''})`
                          : 'Written Description Suggestion'}
                      </span>
                      <span className="font-semibold text-neutral-900 dark:text-white block">
                        {admixtureSuggestion.rationale}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {admixtureSuggestion.mixture.map((m) => {
                      const prof = getPhenotypeById(m.phenotypeId);
                      return (
                        <span
                          key={m.phenotypeId}
                          className="px-2 py-0.5 text-[11px] font-medium bg-black/5 dark:bg-white/10 rounded"
                        >
                          {prof?.name || m.phenotypeId}: <strong className="font-mono-num">{m.weight}%</strong>
                        </span>
                      );
                    })}
                  </div>
                  {admixtureSuggestion.matchedCues.length > 0 && (
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Matched cues: {admixtureSuggestion.matchedCues.join(' · ')}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleApplySuggestion(admixtureSuggestion, false)}
                      className="px-3 py-1.5 text-[11px] font-semibold text-black cursor-pointer"
                      style={{ backgroundColor: 'var(--pp-secondary)', borderRadius: 'var(--pp-radius)' }}
                    >
                      Apply Mix to Canvas
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplySuggestion(admixtureSuggestion, true)}
                      className="px-3 py-1.5 text-[11px] font-semibold border border-black/15 dark:border-white/20 hover:border-yellow-500 cursor-pointer"
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      Apply &amp; Open Selector
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* PhenoMix Admixture Weights & Phenotype Selector Menu */
            <div
              role="tabpanel"
              aria-label="Phenotype Selector"
              className="p-4 sm:p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-4"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-semibold">PhenoMix Ancestry Selector &amp; Weights</h2>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Slide or type exact percentages, lock favorite lineages, or pick from {ALL_PHENOTYPES.length} global phenotypes.
                  </p>
                </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleNormalizeWeights}
                  className="px-2.5 py-1.5 text-[11px] font-semibold border border-black/15 dark:border-white/15 hover:border-yellow-500 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  style={{ borderRadius: 'var(--pp-radius)' }}
                  title="Normalize sliders to exact 100%"
                >
                  <Percent className="w-3 h-3" style={{ color: 'var(--pp-secondary)' }} />
                  <span>Normalize 100%</span>
                </button>
                <button
                  type="button"
                  onClick={handleEqualizeWeights}
                  className="px-2.5 py-1.5 text-[11px] font-semibold border border-black/15 dark:border-white/15 hover:border-yellow-500 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  style={{ borderRadius: 'var(--pp-radius)' }}
                  title="Distribute weights evenly"
                >
                  <Equal className="w-3 h-3" style={{ color: 'var(--pp-accent)' }} />
                  <span>Equalize</span>
                </button>
              </div>
            </div>

            {/* Most Common Phenotypes in the World Selector */}
            <div className="pt-2.5 pb-1 border-t border-black/10 dark:border-white/10 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                    Most Common Phenotypes in the World
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {commonPickMode === 'add'
                      ? 'Click any widespread phenotype below to add it to your PhenoMix blend.'
                      : 'Click any widespread phenotype below to preview it at 100%.'}
                  </p>
                </div>
                <div
                  className="inline-flex items-center p-0.5 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
                  style={{ borderRadius: 'var(--pp-radius)' }}
                >
                  <button
                    type="button"
                    onClick={() => setCommonPickMode('add')}
                    className={`px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      commonPickMode === 'add'
                        ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm'
                        : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                    style={{ borderRadius: 'calc(var(--pp-radius) - 2px)' }}
                  >
                    Add to Mix
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommonPickMode('solo')}
                    className={`px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      commonPickMode === 'solo'
                        ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm'
                        : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                    style={{ borderRadius: 'calc(var(--pp-radius) - 2px)' }}
                  >
                    Solo 100%
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
                {MOST_COMMON_WORLD_PHENOTYPES.map((item) => {
                  const isInMix = mixture.some((m) => m.phenotypeId === item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        commonPickMode === 'solo'
                          ? handleSetSinglePhenotypeById(item.id)
                          : handleAddPhenotypeById(item.id)
                      }
                      className={`px-2.5 py-1.5 text-left border transition-colors cursor-pointer ${
                        isInMix
                          ? 'border-yellow-500/70 bg-yellow-500/10 text-neutral-900 dark:text-white'
                          : 'border-black/10 dark:border-white/15 hover:border-yellow-500 bg-black/[0.02] dark:bg-white/[0.02]'
                      }`}
                      style={{ borderRadius: 'var(--pp-radius)' }}
                      title={`${item.label} (${item.regionHint})`}
                    >
                      <span className="block text-[11px] font-semibold truncate">
                        {item.label}
                      </span>
                      <span className="block text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                        {item.regionHint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-1 border-t border-black/10 dark:border-white/10 space-y-1.5">
              <span className="block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                Preset Regional Blends (Most Common Phenotypes)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_BLENDS.map((preset) => {
                  const summaryTip = preset.entries
                    .map((e) => `${getPhenotypeById(e.phenotypeId)?.name ?? e.phenotypeId} ${e.weight}%`)
                    .join(' · ');
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onMixtureChange(preset.entries, true)}
                      title={summaryTip}
                      className="px-2.5 py-1 text-[11px] font-medium border border-black/10 dark:border-white/15 hover:border-yellow-500 cursor-pointer whitespace-nowrap"
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              {mixture.map((entry, idx) => {
                const profile = getPhenotypeById(entry.phenotypeId);
                const pct = Math.round((entry.weight / totalWeight) * 100);
                const isLocked = Boolean(lockedIds[entry.phenotypeId]);
                return (
                  <div
                    key={`${entry.phenotypeId}-${idx}`}
                    className={`p-3 space-y-2 border ${
                      isLocked
                        ? 'bg-yellow-500/5 border-yellow-500/40'
                        : 'bg-black/5 dark:bg-white/5 border-transparent'
                    }`}
                    style={{ borderRadius: 'var(--pp-radius)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <select
                        aria-label={`Select phenotype ${idx + 1}`}
                        value={entry.phenotypeId}
                        onChange={(e) => {
                          const next = mixture.map((item, i) =>
                            i === idx ? { ...item, phenotypeId: e.target.value } : item,
                          );
                          onMixtureChange(next, true);
                        }}
                        className="text-xs font-semibold bg-transparent border-b border-black/15 dark:border-white/15 py-1 pr-2 focus:outline-none max-w-[66%]"
                      >
                        {officialBranchCatalog.map((b) => {
                          const items = ALL_PHENOTYPES.filter(
                            (p) => classifyPhenotypeOfficial(p).branchId === b.branchId,
                          ).sort(compareOfficialClassification);
                          if (items.length === 0) return null;
                          return (
                            <optgroup key={b.branchId} label={b.label} className="bg-white dark:bg-neutral-900">
                              {items.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} ({p.subgroup})
                                </option>
                              ))}
                            </optgroup>
                          );
                        })}
                      </select>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className="text-xs font-mono-num font-semibold text-neutral-500 dark:text-neutral-400"
                          title="Normalized mix share"
                        >
                          {pct}% share
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleLock(entry.phenotypeId)}
                          className={`p-1 rounded cursor-pointer ${
                            isLocked ? 'text-yellow-500' : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-white'
                          }`}
                          title={isLocked ? 'Unlock weight during Random Mix' : 'Lock weight during Random Mix'}
                          aria-label={`Lock ${profile?.name}`}
                        >
                          {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                        {mixture.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveComponent(idx)}
                            className="p-1 text-neutral-400 hover:text-red-500 cursor-pointer"
                            aria-label={`Remove ${profile?.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <NumericSlider
                      label={`${profile?.name || entry.phenotypeId} Ratio`}
                      value={entry.weight}
                      min={0}
                      max={100}
                      suffix="%"
                      yellow={idx % 2 === 1}
                      compact
                      onChange={(val) => handleWeightChange(idx, val)}
                    />
                  </div>
                );
              })}
            </div>

            {/* Always-available Phenotype Catalog Selector */}
            <div className="space-y-2.5 pt-2 border-t border-black/10 dark:border-white/10">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="relative sm:col-span-5">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={phenotypeQuery}
                    onChange={(e) => setPhenotypeQuery(e.target.value)}
                    placeholder={`Search ${ALL_PHENOTYPES.length} phenotypes...`}
                    className="w-full min-h-[38px] pl-9 pr-3 text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-lg focus:outline-none focus:border-yellow-500"
                  />
                </div>
                <select
                  aria-label="Filter selector by official classification"
                  value={selectorClassFilter}
                  onChange={(e) => setSelectorClassFilter(e.target.value)}
                  className="sm:col-span-4 min-h-[38px] px-2.5 text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-lg"
                >
                  <option value="All" className="bg-white dark:bg-neutral-900">
                    All Official Classes (1. Capoid – 6. Amerindian)
                  </option>
                  {OFFICIAL_CLASSIFICATION_TREE.map((group) => (
                    <optgroup key={group.id} label={`${group.code}. ${group.name}`} className="bg-white dark:bg-neutral-900">
                      <option value={`group:${group.id}`} className="bg-white dark:bg-neutral-900">
                        All {group.code}. {group.name}
                      </option>
                      {group.branches.map((br) => (
                        <option key={br.id} value={`branch:${br.id}`} className="bg-white dark:bg-neutral-900">
                          {group.code}.{br.orderIndex + 1} {br.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <select
                  aria-label="Filter selector by region"
                  value={selectorRegion}
                  onChange={(e) => setSelectorRegion(e.target.value as 'All' | MacroRegion)}
                  className="sm:col-span-3 min-h-[38px] px-2.5 text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-lg"
                >
                  <option value="All" className="bg-white dark:bg-neutral-900">All World Regions</option>
                  {MACRO_REGIONS.map((reg) => (
                    <option key={reg} value={reg} className="bg-white dark:bg-neutral-900">
                      {reg}
                    </option>
                  ))}
                </select>
              </div>

              {quickSearchMatches.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {quickSearchMatches.map((match) => {
                    const cls = classifyPhenotypeOfficial(match);
                    const classCode = formatOfficialCode(match);
                    return (
                    <div
                      key={match.id}
                      className="px-2.5 py-2 text-left text-xs border border-black/10 dark:border-white/10 hover:border-yellow-500 bg-black/[0.03] dark:bg-white/[0.03] flex items-center justify-between gap-2"
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      <button
                        type="button"
                        onClick={() => handleAddPhenotypeById(match.id)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="font-semibold truncate">{match.name}</p>
                        <p className="text-[10px] text-neutral-500 truncate">
                          <span className="font-mono font-semibold text-neutral-700 dark:text-neutral-300">
                            {classCode}
                          </span>{' '}
                          · {cls.macroGroupName} › {cls.branchName} · {match.macroRegion}
                        </p>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleSetSinglePhenotypeById(match.id)}
                          className="px-1.5 py-0.5 text-[10px] font-semibold border border-black/15 dark:border-white/15 hover:border-red-500 cursor-pointer rounded"
                          title="Use only this phenotype (100%)"
                        >
                          100%
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddPhenotypeById(match.id)}
                          className="p-1 cursor-pointer"
                          title={mixture.length >= 5 ? 'Replace last slot' : 'Add to PhenoMix'}
                        >
                          <Plus className="w-3.5 h-3.5" style={{ color: 'var(--pp-secondary)' }} />
                        </button>
                      </div>
                    </div>
                  );
                  })}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  aria-label="Choose phenotype to add or set"
                  value={addPhenotypeId}
                  onChange={(e) => setAddPhenotypeId(e.target.value)}
                  className="flex-1 min-h-[40px] px-3 text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-lg"
                >
                  {officialBranchCatalog.map((b) => {
                    const items = filteredSelectorCatalog.filter(
                      (p) => classifyPhenotypeOfficial(p).branchId === b.branchId,
                    );
                    if (items.length === 0) return null;
                    return (
                      <optgroup key={b.branchId} label={b.label} className="bg-white dark:bg-neutral-900">
                        {items.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} — {p.macroRegion}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={filteredSelectorCatalog.length === 0}
                    onClick={() => handleSetSinglePhenotypeById(addPhenotypeId)}
                    className="min-h-[40px] px-3 text-xs font-semibold border border-black/15 dark:border-white/15 hover:border-yellow-500 disabled:opacity-40 cursor-pointer"
                    style={{ borderRadius: 'var(--pp-radius)' }}
                    title="Set selected phenotype to 100%"
                  >
                    Set 100%
                  </button>
                  <button
                    type="button"
                    disabled={filteredSelectorCatalog.length === 0}
                    onClick={handleAddComponent}
                    className="min-h-[40px] px-4 text-xs font-semibold border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    style={{ borderRadius: 'var(--pp-radius)' }}
                  >
                    <Plus className="w-3.5 h-3.5" style={{ color: 'var(--pp-accent)' }} />
                    <span>{mixture.length >= 5 ? 'Swap (5/5)' : `Add (${mixture.length}/5)`}</span>
                  </button>
                </div>
              </div>
            </div>
            </div>
          )}

          {/* Full Anatomy, Hairstyle & MAC Palette Studio */}
          <AppearanceControls appearance={appearance} onChange={onAppearanceChange} />

          {/* 18 Fine-Grained Craniofacial Trait Sliders */}
          <div
            className="p-4 sm:p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-4"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-semibold">Fine Craniofacial Sculptor (18 Traits)</h2>
              <button
                type="button"
                onClick={() => onMixtureChange(mixture, true)}
                className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Mix</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                ['Cranial & Jaw', 'Eyes & Brow', 'Nose & Mouth', 'Pigment & Hair'] as const
              ).map((cat) => {
                const active = traitCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setTraitCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                      active
                        ? 'text-black border-transparent font-semibold'
                        : 'border-black/10 dark:border-white/10 text-neutral-600 dark:text-neutral-400'
                    }`}
                    style={{
                      backgroundColor: active ? 'var(--pp-secondary)' : undefined,
                      borderRadius: 'var(--pp-radius)',
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className={`grid grid-cols-1 sm:grid-cols-2 ${customConfig.compactControls ? 'gap-3' : 'gap-4'}`}>
              {visibleTraits.map((meta) => (
                <NumericSlider
                  key={meta.key}
                  label={meta.label}
                  value={traits[meta.key]}
                  min={0}
                  max={100}
                  lowLabel={meta.lowLabel}
                  highLabel={meta.highLabel}
                  compact={customConfig.compactControls}
                  onChange={(val) => onTraitsChange({ ...traits, [meta.key]: val })}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <ShareExportModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        title={characterName.trim() || `PhenoMix ${blendedSummary.summaryLabel.slice(0, 28)}`}
        portraitDataUrl={sharePortraitUrl}
        cardMeta={shareCardMeta}
        referenceReport={buildReferenceReportInput(false)}
        onSavedToGallery={(savedDataUrl, cardLabel) =>
          onSavePicture(cardLabel, savedDataUrl, blendedSummary.summaryLabel)
        }
      />
    </div>
  );
}
