import {
  drawFrontHead,
  drawProfileHead,
  computeZepetoIdleAnim,
} from '../components/PortraitCanvas';
import {
  HAIRSTYLE_CATALOG,
  resolveAppearancePalette,
  shadeHexColor,
} from '../data/palettes';
import { classifyPhenotypeOfficial } from '../data/officialClassification';
import type {
  AvatarAppearance,
  GuideOverlays,
  HairstylePreset,
  PhenotypeProfile,
  TopPreset,
} from '../types/phenopicky';

const plateCache = new Map<string, string>();
const PLATE_CACHE_VERSION = 'anthro-book-v4';

const PLATE_GUIDES: GuideOverlays = {
  cranialSphere: false,
  thirdsAndFifths: false,
  calipers: false,
  landmarkPins: false,
  jawPlanes: false,
  subsurfacePlanes: true,
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickHairstyleForPlate(
  profile: PhenotypeProfile,
  sex: 'male' | 'female',
  seed: number,
): { hairstyle: HairstylePreset; length: number } {
  const curl = profile.traits.hairCurl;

  if (sex === 'male') {
    const coiledCuts: HairstylePreset[] = [
      'Tapered Afro Fade',
      'Voluminous Curls / Afro',
      'Buzzcut / Shaved',
      '360 Waves / Low Taper',
      'Two-Strand Twists / Locs',
    ];
    const wavyCuts: HairstylePreset[] = [
      'Classic Businessman Taper',
      'Side-Swept Gentleman Sweep',
      'Bro Flow / Medium Surfer Sweep',
      'French Crop (Textured)',
      'Shoulder-Length Loose Curls',
    ];
    const straightCuts: HairstylePreset[] = [
      'Classic Side Part / Fade',
      'Classic Businessman Taper',
      'Side-Swept Gentleman Sweep',
      'Ivy League Crew Cut',
      'Executive Comb-Over / Hard Part',
      'Caesar Cut (Micro Fringe)',
    ];

    const pool = curl >= 72 ? coiledCuts : curl >= 42 ? wavyCuts : straightCuts;
    const chosen = pool[seed % pool.length];
    const meta = HAIRSTYLE_CATALOG.find((h) => h.id === chosen);
    return { hairstyle: chosen, length: Math.min(meta?.defaultLength ?? 22, 34) };
  }

  const femaleCoiledCuts: HairstylePreset[] = [
    'Voluminous Curls / Afro',
    'Twin Afro Puffs',
    'Cornrows / Stitch Braids',
    'Two-Strand Twists / Locs',
    'Botticelli Spring Ringlets',
  ];
  const femaleWavyCuts: HairstylePreset[] = [
    'Low Chignon / Sleek Bun',
    'Textured Wavy Bob',
    'Shoulder-Length Loose Curls',
    'Crown Milkmaid Braids',
  ];
  const femaleStraightCuts: HairstylePreset[] = [
    'Low Chignon / Sleek Bun',
    'Sleek Low Ponytail',
    'Crown Milkmaid Braids',
    'Blunt Chin-Length Bob',
    'Sleek Long Straight',
  ];

  const pool = curl >= 72 ? femaleCoiledCuts : curl >= 42 ? femaleWavyCuts : femaleStraightCuts;
  const chosen = pool[seed % pool.length];
  const meta = HAIRSTYLE_CATALOG.find((h) => h.id === chosen);
  return { hairstyle: chosen, length: meta?.defaultLength ?? 58 };
}

function pickTextbookAttire(sex: 'male' | 'female', seed: number): { topStyle: TopPreset; topColor: string } {
  const tops: TopPreset[] =
    sex === 'male'
      ? ['Classic Button-Down Shirt', 'Cosy Turtleneck', 'Classic Crewneck Tee']
      : ['Cosy Turtleneck', 'Classic Crewneck Tee', 'Scoop Neck Blouse'];
  const colors = ['#2b2622', '#342e28', '#3c3630', '#252321', '#423b34'];
  return {
    topStyle: tops[(seed >>> 3) % tops.length],
    topColor: colors[(seed >>> 6) % colors.length],
  };
}

function applyArchivalPhotogravureGrade(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
) {
  const rx = Math.max(0, Math.floor(x));
  const ry = Math.max(0, Math.floor(y));
  const rw = Math.max(1, Math.floor(w));
  const rh = Math.max(1, Math.floor(h));
  const img = ctx.getImageData(rx, ry, rw, rh);
  const d = img.data;
  const len = d.length;
  let rng = (seed ^ 0x9e3779b9) >>> 0;

  for (let i = 0; i < len; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];

    // Orthochromatic physical-anthropology plate luminance with gentle contrast curve
    const lumRaw = 0.299 * r + 0.587 * g + 0.114 * b;
    const lumNorm = lumRaw / 255;
    const contrasted = Math.max(0, Math.min(255, ((lumNorm - 0.5) * 1.13 + 0.5) * 255));

    // Warm silver-gelatin / sepia-toned book photogravure ramp
    const sepR = Math.min(255, contrasted * 1.035 + 8);
    const sepG = Math.min(255, contrasted * 0.96 + 3);
    const sepB = Math.max(0, contrasted * 0.82 - 3);

    // Subtle film/halftone grain
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    const grain = ((rng >>> 24) & 7) - 3.5;

    // 80% archival photogravure monochrome + 20% original chrominance so natural skin/eye/hair variation holds
    d[i] = Math.max(0, Math.min(255, sepR * 0.8 + r * 0.2 + grain));
    d[i + 1] = Math.max(0, Math.min(255, sepG * 0.8 + g * 0.2 + grain));
    d[i + 2] = Math.max(0, Math.min(255, sepB * 0.8 + b * 0.2 + grain));
  }

  ctx.putImageData(img, rx, ry);
}

export function getCachedUniquePlate(profileId: string, sex: 'male' | 'female'): string | null {
  return plateCache.get(`${profileId}:${sex}:${PLATE_CACHE_VERSION}`) ?? null;
}

export function renderUniquePhenotypePlate(
  profile: PhenotypeProfile,
  sex: 'male' | 'female',
  width = 320,
  height = 400,
): string {
  const key = `${profile.id}:${sex}:${PLATE_CACHE_VERSION}`;
  const existing = plateCache.get(key);
  if (existing) return existing;

  if (typeof document === 'undefined') return '';

  const seed = hashSeed(key);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const cls = classifyPhenotypeOfficial(profile);

  // 1. Aged book-leaf rag paper background
  const paperGrad = ctx.createLinearGradient(0, 0, width, height);
  paperGrad.addColorStop(0, '#efe8d8');
  paperGrad.addColorStop(0.55, '#eae1cd');
  paperGrad.addColorStop(1, '#e0d5be');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, width, height);

  const padX = Math.round(width * 0.044);
  const topPad = Math.round(height * 0.064);
  const botPad = Math.round(height * 0.11);
  const innerW = width - padX * 2;
  const innerH = height - topPad - botPad;

  // 2. Inset museum photogravure backdrop (light neutral silver-gelatin grey/sepia)
  const plateBg = ctx.createRadialGradient(
    padX + innerW * 0.5,
    topPad + innerH * 0.44,
    innerW * 0.1,
    padX + innerW * 0.5,
    topPad + innerH * 0.5,
    innerW * 0.85,
  );
  plateBg.addColorStop(0, '#e3dac8');
  plateBg.addColorStop(0.7, '#d4cab5');
  plateBg.addColorStop(1, '#bfb39b');
  ctx.fillStyle = plateBg;
  ctx.fillRect(padX, topPad, innerW, innerH);

  // Subtle darkroom backdrop gradation per pair
  ctx.strokeStyle = 'rgba(54, 42, 30, 0.16)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(padX + innerW * 0.5, topPad + 6);
  ctx.lineTo(padX + innerW * 0.5, topPad + innerH - 6);
  ctx.stroke();

  const { hairstyle, length } = pickHairstyleForPlate(profile, sex, seed);
  const { topStyle, topColor } = pickTextbookAttire(sex, seed);

  const appearance: AvatarAppearance = {
    gender: sex === 'male' ? 'Masculine' : 'Feminine',
    faceShape: 'Auto',
    earShape: 'Standard',
    browShape: sex === 'female' ? 'Natural Soft' : 'Thick / Bushy',
    eyeShape: 'Almond',
    eyelidShape: 'Auto',
    noseShape: 'Auto',
    lipShape: 'Balanced Natural',
    eyewear: 'None',
    hairstyle,
    hairLength: length,
    hairVolume: 44 + ((seed >>> 4) % 14),
    hairBangs: 0, // Expose forehead, glabella & brow ridge cleanly for anthropometric textbook study
    topStyle,
    topColor,
    topAccentColor: shadeHexColor(topColor, 0.18),
    skinDepth: 'auto',
    skinUndertone: 'Neutral',
    hairPreset: 'auto',
    hairUndertone: 'Neutral',
    eyePreset: 'auto',
    eyeUndertone: 'Neutral',
    lipPreset: 'auto',
    lipUndertone: 'Neutral',
  };

  const palette = resolveAppearancePalette(
    {
      skinHex: profile.skinHex,
      hairHex: profile.hairHex,
      eyeHex: profile.eyeHex,
    },
    appearance,
  );

  // Paired Norma frontalis + Norma lateralis in realistic 'atelier' proportion
  const facialIdx = 72 + (100 - profile.traits.facialWidth) * 0.28;
  const aspectFactor = 86 / facialIdx;
  const headH = innerH * 0.485;
  const headW = headH * 0.72 * aspectFactor;
  const malarW = headW * (0.94 + (profile.traits.cheekboneProminence - 50) * 0.0028);
  const jawW = headW * (0.68 + (profile.traits.jawAngularity - 50) * 0.0036);
  const noseW = headW * (0.2 + (profile.traits.nasalWidth - 50) * 0.0022);
  const eyeTilt = (profile.traits.canthalTilt - 50) * 0.0035;
  const anim = computeZepetoIdleAnim(0, false);

  const cyHead = topPad + innerH * 0.455;
  const cxFront = padX + innerW * 0.275;
  const cxProfile = padX + innerW * 0.745;

  ctx.save();
  ctx.beginPath();
  ctx.rect(padX, topPad, innerW, innerH);
  ctx.clip();

  // Left: Norma Frontalis (Front orthographic view)
  ctx.save();
  ctx.beginPath();
  ctx.rect(padX, topPad, innerW * 0.5, innerH);
  ctx.clip();
  drawFrontHead(
    ctx,
    cxFront,
    cyHead,
    headW,
    headH,
    malarW,
    jawW,
    noseW,
    eyeTilt,
    profile.traits,
    appearance,
    palette,
    'atelier',
    PLATE_GUIDES,
    '#6b5a47',
    '#433629',
    0,
    anim,
    { yaw: 0, pitch: 0 },
  );
  ctx.restore();

  // Right: Norma Lateralis (True left-facing anatomical profile)
  ctx.save();
  ctx.beginPath();
  ctx.rect(padX + innerW * 0.5, topPad, innerW * 0.5, innerH);
  ctx.clip();
  drawProfileHead(
    ctx,
    cxProfile,
    cyHead,
    headW,
    headH,
    malarW,
    jawW,
    noseW,
    eyeTilt,
    profile.traits,
    appearance,
    palette,
    'atelier',
    PLATE_GUIDES,
    '#6b5a47',
    '#433629',
    0,
    anim,
    { yaw: 0, pitch: 0 },
  );
  ctx.restore();

  ctx.restore();

  // 3. Calibrated horizontal anthropometric reference ticks (Vertex, Frankfort Horizontal, Gnathion)
  const topY = cyHead - headH * 0.5;
  const eyeY = cyHead - headH * 0.004;
  const noseY = cyHead + headH * 0.178;
  const botY = cyHead + headH * 0.495;

  ctx.save();
  ctx.strokeStyle = 'rgba(54, 42, 30, 0.24)';
  ctx.lineWidth = 0.75;
  ctx.setLineDash([2, 3]);
  [topY, eyeY, noseY, botY].forEach((ly) => {
    ctx.beginPath();
    ctx.moveTo(padX + 4, ly);
    ctx.lineTo(padX + innerW - 4, ly);
    ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.restore();

  // 4. Photogravure silver-gelatin archival tonal pass & subtle grain inside inset frame
  applyArchivalPhotogravureGrade(ctx, padX, topPad, innerW, innerH, seed);

  // Subtle soft vignette along inner plate perimeter
  const plateVig = ctx.createRadialGradient(
    padX + innerW * 0.5,
    topPad + innerH * 0.46,
    innerW * 0.28,
    padX + innerW * 0.5,
    topPad + innerH * 0.5,
    innerW * 0.78,
  );
  plateVig.addColorStop(0, 'rgba(0,0,0,0)');
  plateVig.addColorStop(1, 'rgba(36, 26, 18, 0.18)');
  ctx.fillStyle = plateVig;
  ctx.fillRect(padX, topPad, innerW, innerH);

  // 5. Classic textbook double-rule plate border
  ctx.strokeStyle = 'rgba(46, 35, 24, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(padX + 0.5, topPad + 0.5, innerW - 1, innerH - 1);

  ctx.strokeStyle = 'rgba(46, 35, 24, 0.25)';
  ctx.lineWidth = 0.7;
  ctx.strokeRect(padX + 3, topPad + 3, innerW - 6, innerH - 6);

  // Micro view labels inside top corners of inner plate
  ctx.fillStyle = 'rgba(44, 33, 22, 0.68)';
  ctx.font = 'italic 9px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'left';
  ctx.fillText('Norma frontalis', padX + 7, topPad + 13);
  ctx.textAlign = 'right';
  ctx.fillText('Norma lateralis', padX + innerW - 7, topPad + 13);

  // 6. Top cream book-leaf running header
  const tafelCode = `${cls.macroGroupCode}.${cls.branchRank + 1}`;
  ctx.fillStyle = 'rgba(48, 36, 24, 0.82)';
  ctx.font = '600 9.5px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'left';
  ctx.fillText(`TAFEL ${tafelCode} · ${cls.macroGroupName.toUpperCase()}`, padX, topPad - 8);
  ctx.textAlign = 'right';
  ctx.font = '600 9px Georgia, "Times New Roman", serif';
  ctx.fillText(sex === 'male' ? '♂ MAS.' : '♀ FEM.', padX + innerW, topPad - 8);

  // 7. Bottom textbook figure caption
  const figIndex = String((cls.macroGroupRank + 1) * 100 + cls.branchRank * 10 + ((seed % 8) + 1));
  ctx.fillStyle = 'rgba(34, 25, 17, 0.92)';
  ctx.font = 'bold 11.5px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `Fig. ${figIndex}. — ${profile.name} (${sex === 'male' ? '♂' : '♀'})`,
    width * 0.5,
    topPad + innerH + 17,
  );

  ctx.fillStyle = 'rgba(66, 52, 38, 0.78)';
  ctx.font = 'italic 9.5px Georgia, "Times New Roman", serif';
  ctx.fillText(
    `${cls.macroGroupName} › ${cls.branchName} · ${profile.macroRegion}`,
    width * 0.5,
    topPad + innerH + 31,
  );

  const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
  plateCache.set(key, dataUrl);
  return dataUrl;
}
