import { jsPDF } from 'jspdf';
import { formatOfficialClassLabel } from '../data/officialClassification';
import { getPhenotypeById, TRAIT_METADATA } from '../data/phenotypes';
import type {
  AvatarAppearance,
  DrawingStyle,
  MixtureEntry,
  MorphoTraits,
  UploadedPhoto,
} from '../types/phenopicky';

export interface ReferenceReportInput {
  title: string;
  notes?: string;
  mixture: MixtureEntry[];
  traits: MorphoTraits;
  appearance: AvatarAppearance;
  palette: {
    skinHex: string;
    hairHex: string;
    eyeHex: string;
    lipHex: string;
  };
  style: DrawingStyle;
  mixtureSummary: string;
  hairTextureSummary?: string;
  blendSource?: 'hybrid' | 'photos' | 'phenotypes';
  photos?: UploadedPhoto[];
  portraitDataUrl?: string | null;
}

export interface ReferenceMixtureComponent {
  phenotypeId: string;
  name: string;
  officialTaxon: string;
  macroRegion: string;
  subgroup: string;
  distribution: string;
  rawWeight: number;
  normalizedPct: number;
}

export interface CategorizedTraitEntry {
  key: keyof MorphoTraits;
  label: string;
  category: 'Cranial & Jaw' | 'Eyes & Brow' | 'Nose & Mouth' | 'Pigment & Hair';
  value: number;
  lowAnchor: string;
  highAnchor: string;
  interpretation: string;
}

export interface ReferenceReportPayload {
  schemaVersion: string;
  generatedAt: string;
  reportTitle: string;
  source: string;
  renderingStyle: DrawingStyle;
  summary: {
    mixtureLabel: string;
    cephalicIndexApprox: number;
    cephalicClass: string;
    facialIndexClass: string;
    nasalIndexClass: string;
    hairTextureSummary: string;
    notes: string;
  };
  mixtureBreakdown: ReferenceMixtureComponent[];
  pigmentationPalette: {
    skinHex: string;
    hairHex: string;
    eyeHex: string;
    lipHex: string;
  };
  morphologicalTraits: {
    raw: MorphoTraits;
    categorized: CategorizedTraitEntry[];
  };
  appearanceConfiguration: AvatarAppearance;
  referencePhotoSummary: {
    count: number;
    blendSource: string;
    items: {
      label: string;
      angle: UploadedPhoto['angle'];
      source: UploadedPhoto['source'];
      mixWeight: number;
    }[];
  };
}

function sanitizeBaseFilename(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'phenomix-reference'
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [120, 120, 128];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return [120, 120, 128];
  return [r, g, b];
}

function interpretTraitValue(value: number, lowAnchor: string, highAnchor: string): string {
  if (value <= 25) return `Marked ${lowAnchor}`;
  if (value <= 42) return `Moderate ${lowAnchor}`;
  if (value >= 75) return `Marked ${highAnchor}`;
  if (value >= 58) return `Moderate ${highAnchor}`;
  return 'Balanced / Intermediate';
}

export function computeCraniofacialClassifications(traits: MorphoTraits) {
  const cephalicIndexApprox = Math.round(70 + (traits.cephalicIndex / 100) * 18);
  const cephalicClass =
    cephalicIndexApprox < 75
      ? 'Dolichocephalic'
      : cephalicIndexApprox >= 81
      ? 'Brachycephalic'
      : 'Mesocephalic';
  const facialIndexClass =
    traits.facialWidth >= 66
      ? 'Euryprosopic'
      : traits.facialWidth <= 45
      ? 'Leptoprosopic'
      : 'Mesoprosopic';
  const nasalIndexClass =
    traits.nasalWidth >= 68
      ? 'Platyrrhine'
      : traits.nasalWidth <= 44
      ? 'Leptorrhine'
      : 'Mesorrhine';

  return {
    cephalicIndexApprox,
    cephalicClass,
    facialIndexClass,
    nasalIndexClass,
  };
}

export function buildReferenceReportPayload(input: ReferenceReportInput): ReferenceReportPayload {
  const totalWeight = input.mixture.reduce((sum, entry) => sum + Math.max(0, entry.weight), 0) || 1;
  const mixtureBreakdown: ReferenceMixtureComponent[] = input.mixture.map((entry) => {
    const profile = getPhenotypeById(entry.phenotypeId);
    return {
      phenotypeId: entry.phenotypeId,
      name: profile?.name || entry.phenotypeId,
      officialTaxon: profile ? formatOfficialClassLabel(profile) : 'Custom',
      macroRegion: profile?.macroRegion || 'Custom',
      subgroup: profile?.subgroup || 'Custom',
      distribution: profile?.distribution || 'Custom blend component',
      rawWeight: entry.weight,
      normalizedPct: Math.round((Math.max(0, entry.weight) / totalWeight) * 1000) / 10,
    };
  });

  const classes = computeCraniofacialClassifications(input.traits);

  const categorized: CategorizedTraitEntry[] = TRAIT_METADATA.map((meta) => {
    const val = Math.round(input.traits[meta.key]);
    return {
      key: meta.key,
      label: meta.label,
      category: meta.category,
      value: val,
      lowAnchor: meta.lowLabel,
      highAnchor: meta.highLabel,
      interpretation: interpretTraitValue(val, meta.lowLabel, meta.highLabel),
    };
  });

  const hairSummary =
    input.hairTextureSummary ||
    (input.traits.hairCurl >= 75
      ? 'Tightly Coiled / Spiraled'
      : input.traits.hairCurl >= 50
      ? 'Wavy to Curly'
      : input.traits.hairCurl >= 25
      ? 'Slight Wave'
      : 'Straight / Sleek');

  return {
    schemaVersion: '1.0.0',
    generatedAt: new Date().toISOString(),
    reportTitle: input.title.trim() || 'PhenoMix Morphological Reference',
    source: 'PhenoPicky · PhenoMix Analysis & Morphological Reference Export',
    renderingStyle: input.style,
    summary: {
      mixtureLabel: input.mixtureSummary,
      cephalicIndexApprox: classes.cephalicIndexApprox,
      cephalicClass: classes.cephalicClass,
      facialIndexClass: classes.facialIndexClass,
      nasalIndexClass: classes.nasalIndexClass,
      hairTextureSummary: hairSummary,
      notes: input.notes?.trim() || '',
    },
    mixtureBreakdown,
    pigmentationPalette: {
      skinHex: input.palette.skinHex.toUpperCase(),
      hairHex: input.palette.hairHex.toUpperCase(),
      eyeHex: input.palette.eyeHex.toUpperCase(),
      lipHex: input.palette.lipHex.toUpperCase(),
    },
    morphologicalTraits: {
      raw: { ...input.traits },
      categorized,
    },
    appearanceConfiguration: { ...input.appearance },
    referencePhotoSummary: {
      count: input.photos?.length || 0,
      blendSource: input.blendSource || 'phenotypes',
      items: (input.photos || []).map((p) => ({
        label: p.label,
        angle: p.angle,
        source: p.source,
        mixWeight: p.mixWeight,
      })),
    },
  };
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadReferenceReportJson(input: ReferenceReportInput): {
  filename: string;
  payload: ReferenceReportPayload;
} {
  const payload = buildReferenceReportPayload(input);
  const safeBase = sanitizeBaseFilename(payload.reportTitle);
  const filename = `${safeBase}-reference-report.json`;
  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(blob, filename);
  return { filename, payload };
}

async function measureImageDimensions(
  dataUrl: string,
): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width || 1000,
        height: img.naturalHeight || img.height || 700,
      });
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

const STYLE_DISPLAY_NAMES: Record<DrawingStyle, string> = {
  zepeto: 'ZEPETO 3D Portrait',
  atelier: 'Medical Atlas (Loomis)',
  anime: 'Japanese Anime',
  manhwa: 'Korean Manhwa / Webtoon',
  manhua: 'Chinese Manhua / Donghua',
  comic: 'Western Comic',
  disney: 'Disney Feature Animation',
  cartoonNetwork: 'Cartoon Network 2D',
  nickelodeon: 'Nickelodeon Toon',
  indie: 'Indie Animation',
  chibi: 'Chibi / Deformation',
};

export async function downloadReferenceReportPdf(input: ReferenceReportInput): Promise<{
  filename: string;
  pageCount: number;
}> {
  const payload = buildReferenceReportPayload(input);
  const safeBase = sanitizeBaseFilename(payload.reportTitle);
  const filename = `${safeBase}-reference-report.pdf`;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = 210;
  const pageH = 297;
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 14;

  // Top Accent Rule (Crimson + Gold editorial line)
  doc.setFillColor(220, 38, 38);
  doc.rect(0, 0, pageW * 0.6, 2.2, 'F');
  doc.setFillColor(234, 179, 8);
  doc.rect(pageW * 0.6, 0, pageW * 0.4, 2.2, 'F');

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(17, 24, 39);
  doc.text(payload.reportTitle, margin, y);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const dateDisplay = new Date(payload.generatedAt).toLocaleString();
  doc.text(`Generated: ${dateDisplay}`, pageW - margin, y, { align: 'right' });

  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `PhenoPicky Professional Reference Sheet  ·  Model: ${STYLE_DISPLAY_NAMES[payload.renderingStyle]}`,
    margin,
    y,
  );

  y += 4;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(margin, y, pageW - margin, y);
  y += 6;

  // Overview Band: Portrait Snapshot (left) + Anthropometric Indices & Swatches (right)
  const bandStartY = y;
  const leftColW = input.portraitDataUrl ? 74 : 0;
  const gap = input.portraitDataUrl ? 7 : 0;
  const rightColX = margin + leftColW + gap;
  const rightColW = contentW - leftColW - gap;
  let leftBottomY = bandStartY;

  if (input.portraitDataUrl) {
    const boxW = leftColW;
    const boxH = 54;
    doc.setFillColor(12, 12, 16);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, bandStartY, boxW, boxH, 2, 2, 'FD');

    const dims = await measureImageDimensions(input.portraitDataUrl);
    if (dims) {
      const scale = Math.min((boxW - 2) / dims.width, (boxH - 2) / dims.height);
      const drawW = dims.width * scale;
      const drawH = dims.height * scale;
      const drawX = margin + (boxW - drawW) / 2;
      const drawY = bandStartY + (boxH - drawH) / 2;
      const imgFormat = input.portraitDataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(input.portraitDataUrl, imgFormat, drawX, drawY, drawW, drawH);
    }
    leftBottomY = bandStartY + boxH;
  }

  let ry = bandStartY + 1;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(17, 24, 39);
  doc.text('Mixture Analysis & Craniofacial Telemetry', rightColX, ry);
  ry += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const mixLines = doc.splitTextToSize(`Composite: ${payload.summary.mixtureLabel}`, rightColW);
  doc.text(mixLines, rightColX, ry);
  ry += mixLines.length * 4.2 + 2;

  // 3 Craniofacial Index Cards
  const cardGap = 2.5;
  const cardW = (rightColW - cardGap * 2) / 3;
  const cardH = 14.5;
  const indexCards = [
    {
      label: 'CEPHALIC INDEX',
      value: `~${payload.summary.cephalicIndexApprox}`,
      sub: payload.summary.cephalicClass,
    },
    {
      label: 'FACIAL INDEX',
      value: payload.summary.facialIndexClass,
      sub: 'Bizygomatic width',
    },
    {
      label: 'NASAL CLASS',
      value: payload.summary.nasalIndexClass,
      sub: 'Alar width index',
    },
  ];
  indexCards.forEach((card, i) => {
    const cx = rightColX + i * (cardW + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(cx, ry, cardW, cardH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, cx + 2.5, ry + 4.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(card.value, cx + 2.5, ry + 9.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(card.sub, cx + 2.5, ry + 12.8);
  });
  ry += cardH + 4;

  // Pigmentation Palette Swatches
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Pigmentation Palette (Resolved Hex)', rightColX, ry);
  ry += 2.8;

  const swatches = [
    { label: 'Skin', hex: payload.pigmentationPalette.skinHex },
    { label: 'Hair', hex: payload.pigmentationPalette.hairHex },
    { label: 'Eyes', hex: payload.pigmentationPalette.eyeHex },
    { label: 'Lips', hex: payload.pigmentationPalette.lipHex },
  ];
  const swW = rightColW / 4;
  swatches.forEach((sw, i) => {
    const sx = rightColX + i * swW;
    const [r, g, b] = hexToRgb(sw.hex);
    doc.setFillColor(r, g, b);
    doc.setDrawColor(148, 163, 184);
    doc.roundedRect(sx, ry, 6.5, 6.5, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text(sw.label, sx + 8.2, ry + 2.8);

    doc.setFont('courier', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(sw.hex, sx + 8.2, ry + 6.0);
  });
  ry += 9.5;

  if (payload.summary.notes) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const noteLines = doc.splitTextToSize(`Notes: ${payload.summary.notes}`, rightColW);
    doc.text(noteLines, rightColX, ry);
    ry += noteLines.length * 4;
  }

  y = Math.max(leftBottomY, ry) + 7;

  // Section 1: Phenotype Mixture Breakdown Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('1. Phenotype Admixture Breakdown', margin, y);
  y += 3.5;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentW, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text('Phenotype', margin + 2.5, y + 4.4);
  doc.text('Official Taxon', margin + 52, y + 4.4);
  doc.text('Macro-Region', margin + 104, y + 4.4);
  doc.text('Raw Wt', margin + 148, y + 4.4, { align: 'right' });
  doc.text('Share (%)', margin + contentW - 2.5, y + 4.4, { align: 'right' });
  y += 6.5;

  payload.mixtureBreakdown.forEach((comp, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentW, 7, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 7, pageW - margin, y + 7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(comp.name.slice(0, 28), margin + 2.5, y + 4.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(comp.officialTaxon.slice(0, 28), margin + 52, y + 4.8);
    doc.text(comp.macroRegion.slice(0, 24), margin + 104, y + 4.8);

    doc.setFont('courier', 'normal');
    doc.text(`${comp.rawWeight}`, margin + 148, y + 4.8, { align: 'right' });

    doc.setFont('courier', 'bold');
    doc.setTextColor(185, 28, 28);
    doc.text(`${comp.normalizedPct.toFixed(1)}%`, margin + contentW - 2.5, y + 4.8, {
      align: 'right',
    });

    y += 7;
  });

  y += 7;

  // Section 2: Morphological Traits Matrix (18 Traits across 4 categories)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('2. Quantitative Morphological Traits (0–100 Scale)', margin, y);
  y += 5;

  const categories: (
    | 'Cranial & Jaw'
    | 'Eyes & Brow'
    | 'Nose & Mouth'
    | 'Pigment & Hair'
  )[] = ['Cranial & Jaw', 'Eyes & Brow', 'Nose & Mouth', 'Pigment & Hair'];

  const colW = (contentW - 6) / 2;

  categories.forEach((cat) => {
    const items = payload.morphologicalTraits.categorized.filter((t) => t.category === cat);
    const rowsNeeded = Math.ceil(items.length / 2);
    const blockHeight = 7 + rowsNeeded * 12.5 + 3;

    if (y + blockHeight > pageH - 22) {
      doc.addPage();
      y = 18;
    }

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentW, 5.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(cat.toUpperCase(), margin + 2.5, y + 4.1);
    y += 7.5;

    for (let i = 0; i < items.length; i += 2) {
      const pair = [items[i], items[i + 1]];
      pair.forEach((item, colIdx) => {
        if (!item) return;
        const tx = margin + colIdx * (colW + 6);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(item.label, tx, y);

        doc.setFont('courier', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(180, 83, 9);
        doc.text(`${item.value} / 100`, tx + colW, y, { align: 'right' });

        // Slider Bar
        const barY = y + 2;
        doc.setFillColor(226, 232, 240);
        doc.roundedRect(tx, barY, colW, 2.2, 1, 1, 'F');
        doc.setFillColor(220, 38, 38);
        doc.roundedRect(tx, barY, Math.max(2, (colW * item.value) / 100), 2.2, 1, 1, 'F');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text(`${item.lowAnchor}  —  ${item.highAnchor}`, tx, y + 7.2);
      });
      y += 12.2;
    }
    y += 2;
  });

  // Section 3: Stylized Anatomy & Styling Parameters
  const stylingHeight = 36;
  if (y + stylingHeight > pageH - 20) {
    doc.addPage();
    y = 18;
  } else {
    y += 2;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('3. Stylized Anatomy & Grooming Configuration', margin, y);
  y += 4.5;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentW, 25, 1.5, 1.5, 'FD');

  const app = payload.appearanceConfiguration;
  const specPairs: [string, string][] = [
    ['Presentation', app.gender],
    ['Face Contour', app.faceShape],
    ['Eyelid Structure', app.eyelidShape],
    ['Eye Geometry', app.eyeShape],
    ['Brow Profile', app.browShape],
    ['Nasal Profile', app.noseShape],
    ['Lip Form', app.lipShape],
    ['Ear Morphology', app.earShape],
    ['Hairstyle', app.hairstyle],
    ['Hair Params', `Length ${app.hairLength}% · Vol ${app.hairVolume}% · Bangs ${app.hairBangs}%`],
    ['Hair Texture', payload.summary.hairTextureSummary],
    [
      'Ref Photos',
      payload.referencePhotoSummary.count > 0
        ? `${payload.referencePhotoSummary.count} attached (${payload.referencePhotoSummary.blendSource})`
        : 'None (Pure phenotype blend)',
    ],
  ];

  const specColW = contentW / 2 - 4;
  specPairs.forEach(([k, v], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = margin + 3 + col * (specColW + 4);
    const sy = y + 4.5 + row * 3.8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`${k}:`, sx, sy);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(v.slice(0, 42), sx + 27, sy);
  });

  // Add consistent page footer across all pages
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'PhenoPicky Morphological Reference Document — Intended for artistic, anthropological illustration & character design study.',
      margin,
      pageH - 7.5,
    );
    doc.setFont('courier', 'normal');
    doc.text(`Page ${p} / ${pageCount}`, pageW - margin, pageH - 7.5, { align: 'right' });
  }

  const pdfBlob = doc.output('blob');
  triggerBlobDownload(pdfBlob, filename);
  return { filename, pageCount };
}
