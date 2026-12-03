import {
  EYE_BASE_COLORS,
  GENERAL_UNDERTONE_SHIFTS,
  HAIR_BASE_COLORS,
  MAC_SKIN_DEPTHS,
  SKIN_UNDERTONE_LIST,
  SKIN_UNDERTONE_SHIFTS,
  rgbToHex,
} from '../data/palettes';
import type { AvatarAppearance, ScannerLandmarks } from '../types/phenopicky';

export interface ExtractedPhotoPalette {
  skinHex: string;
  hairHex: string;
  eyeHex: string;
  skinDepth: string;
  skinUndertone: string;
  hairPreset: string;
  hairUndertone: 'Warm' | 'Neutral' | 'Cool';
  eyePreset: string;
  eyeUndertone: 'Warm' | 'Neutral' | 'Cool';
  analyzedAt: string;
}

interface RgbSample {
  r: number;
  g: number;
  b: number;
}

function clampByte(n: number): number {
  return Math.min(255, Math.max(0, Math.round(n)));
}

function perceptualDist(a: RgbSample, b: RgbSample): number {
  const rMean = (a.r + b.r) * 0.5;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  const wr = 2 + rMean / 256;
  const wg = 4;
  const wb = 2 + (255 - rMean) / 256;
  return Math.sqrt(wr * dr * dr + wg * dg * dg + wb * db * db);
}

function rgbDist(a: RgbSample, b: RgbSample): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function luminance(c: RgbSample): number {
  return c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
}

function chroma(c: RgbSample): number {
  return Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
}

function dominantClusterRgb(samples: RgbSample[], bucketSize = 18, fallback: RgbSample): RgbSample {
  if (samples.length === 0) return fallback;
  const buckets = new Map<string, { sumR: number; sumG: number; sumB: number; count: number }>();

  for (const s of samples) {
    const kr = Math.floor(s.r / bucketSize);
    const kg = Math.floor(s.g / bucketSize);
    const kb = Math.floor(s.b / bucketSize);
    const key = `${kr},${kg},${kb}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.sumR += s.r;
      existing.sumG += s.g;
      existing.sumB += s.b;
      existing.count += 1;
    } else {
      buckets.set(key, { sumR: s.r, sumG: s.g, sumB: s.b, count: 1 });
    }
  }

  let best: { sumR: number; sumG: number; sumB: number; count: number } | null = null;
  for (const bucket of buckets.values()) {
    if (!best || bucket.count > best.count) {
      best = bucket;
    }
  }
  if (!best || best.count === 0) return fallback;

  return {
    r: clampByte(best.sumR / best.count),
    g: clampByte(best.sumG / best.count),
    b: clampByte(best.sumB / best.count),
  };
}

function matchSkinPreset(rgb: RgbSample): { skinDepth: string; skinUndertone: string } {
  let bestDepth = '06';
  let bestUndertone = 'Neutral';
  let bestScore = Infinity;

  for (const [depth, base] of Object.entries(MAC_SKIN_DEPTHS)) {
    for (const undertone of SKIN_UNDERTONE_LIST) {
      const shift = SKIN_UNDERTONE_SHIFTS[undertone] || SKIN_UNDERTONE_SHIFTS.Neutral;
      const candidate: RgbSample = {
        r: clampByte(base.r + shift.r),
        g: clampByte(base.g + shift.g),
        b: clampByte(base.b + shift.b),
      };
      const dist = perceptualDist(rgb, candidate);
      if (dist < bestScore) {
        bestScore = dist;
        bestDepth = depth;
        bestUndertone = undertone;
      }
    }
  }

  return { skinDepth: bestDepth, skinUndertone: bestUndertone };
}

function matchHairPreset(rgb: RgbSample): {
  hairPreset: string;
  hairUndertone: 'Warm' | 'Neutral' | 'Cool';
} {
  let bestPreset = 'Brown - Dark';
  let bestUndertone: 'Warm' | 'Neutral' | 'Cool' = 'Neutral';
  let bestScore = Infinity;
  const undertones: ('Warm' | 'Neutral' | 'Cool')[] = ['Warm', 'Neutral', 'Cool'];

  for (const [preset, base] of Object.entries(HAIR_BASE_COLORS)) {
    for (const undertone of undertones) {
      const shift = GENERAL_UNDERTONE_SHIFTS[undertone];
      const candidate: RgbSample = {
        r: clampByte(base.r + shift.r),
        g: clampByte(base.g + shift.g),
        b: clampByte(base.b + shift.b),
      };
      const dist = perceptualDist(rgb, candidate);
      if (dist < bestScore) {
        bestScore = dist;
        bestPreset = preset;
        bestUndertone = undertone;
      }
    }
  }

  return { hairPreset: bestPreset, hairUndertone: bestUndertone };
}

function matchEyePreset(rgb: RgbSample): {
  eyePreset: string;
  eyeUndertone: 'Warm' | 'Neutral' | 'Cool';
} {
  let bestPreset = 'Brown - Dark';
  let bestUndertone: 'Warm' | 'Neutral' | 'Cool' = 'Neutral';
  let bestScore = Infinity;
  const undertones: ('Warm' | 'Neutral' | 'Cool')[] = ['Warm', 'Neutral', 'Cool'];

  for (const [preset, base] of Object.entries(EYE_BASE_COLORS)) {
    for (const undertone of undertones) {
      const effectiveUnder = preset === 'Amber' ? 'Warm' : undertone;
      const shift = GENERAL_UNDERTONE_SHIFTS[effectiveUnder];
      const candidate: RgbSample = {
        r: clampByte(base.r + shift.r),
        g: clampByte(base.g + shift.g),
        b: clampByte(base.b + shift.b),
      };
      const dist = perceptualDist(rgb, candidate);
      if (dist < bestScore) {
        bestScore = dist;
        bestPreset = preset;
        bestUndertone = undertone;
      }
    }
  }

  return { eyePreset: bestPreset, eyeUndertone: bestUndertone };
}

export async function extractDominantPhotoPalette(
  dataUrl: string,
  options?: {
    landmarks?: ScannerLandmarks;
    poseCenter?: { cxNorm: number; cyNorm: number };
  },
): Promise<ExtractedPhotoPalette> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const W = 160;
      const H = 120;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas 2D context unavailable'));
        return;
      }

      // Frame identically to FaceScannerView 4:3 canvas so landmark coordinates align 1:1
      const scale = Math.min(W / img.width, H / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const ox = (W - dw) / 2;
      const oy = (H - dh) / 2;
      ctx.drawImage(img, ox, oy, dw, dh);

      const pixels = ctx.getImageData(0, 0, W, H).data;
      const getPx = (px: number, py: number): RgbSample | null => {
        const ix = Math.round(px);
        const iy = Math.round(py);
        if (ix < ox + 1 || ix >= ox + dw - 1 || iy < oy + 1 || iy >= oy + dh - 1) return null;
        const idx = (iy * W + ix) * 4;
        if (pixels[idx + 3] < 128) return null;
        return { r: pixels[idx], g: pixels[idx + 1], b: pixels[idx + 2] };
      };

      const sampleBox = (
        cxNorm: number,
        cyNorm: number,
        rxNorm: number,
        ryNorm: number,
      ): RgbSample[] => {
        const out: RgbSample[] = [];
        const x0 = Math.floor((cxNorm - rxNorm) * W);
        const x1 = Math.ceil((cxNorm + rxNorm) * W);
        const y0 = Math.floor((cyNorm - ryNorm) * H);
        const y1 = Math.ceil((cyNorm + ryNorm) * H);
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const p = getPx(x, y);
            if (p) out.push(p);
          }
        }
        return out;
      };

      // Estimate background color from top corners inside drawn image frame
      const cornerSamples: RgbSample[] = [];
      for (let dy = 2; dy < 10; dy++) {
        for (let dx = 2; dx < 10; dx++) {
          const leftCorner = getPx(ox + dx, oy + dy);
          const rightCorner = getPx(ox + dw - 1 - dx, oy + dy);
          if (leftCorner) cornerSamples.push(leftCorner);
          if (rightCorner) cornerSamples.push(rightCorner);
        }
      }
      const bgRgb = dominantClusterRgb(cornerSamples, 22, { r: 220, g: 220, b: 220 });

      const lm = options?.landmarks;
      const cx = options?.poseCenter?.cxNorm ?? 0.5;
      const cy = options?.poseCenter?.cyNorm ?? 0.46;

      // 1. Skin sampling (forehead + left & right cheeks)
      const rawSkin: RgbSample[] = lm
        ? [
            ...sampleBox(lm.leftCheek.x, lm.leftCheek.y, 0.045, 0.045),
            ...sampleBox(lm.rightCheek.x, lm.rightCheek.y, 0.045, 0.045),
            ...sampleBox(lm.forehead.x, lm.forehead.y + 0.04, 0.05, 0.03),
          ]
        : [
            ...sampleBox(cx - 0.075, cy + 0.03, 0.045, 0.05),
            ...sampleBox(cx + 0.075, cy + 0.03, 0.045, 0.05),
            ...sampleBox(cx, cy - 0.09, 0.055, 0.035),
          ];

      const filteredSkin = rawSkin.filter((p) => {
        const lum = luminance(p);
        return lum >= 32 && lum <= 242 && p.r >= p.b * 0.9 && p.r >= p.g * 0.85;
      });
      const skinRgb = dominantClusterRgb(
        filteredSkin.length >= 10 ? filteredSkin : rawSkin,
        14,
        { r: 205, g: 158, b: 126 },
      );

      // 2. Hair sampling (crown & upper temporal perimeter above forehead)
      const foreheadX = lm ? lm.forehead.x : cx;
      const foreheadY = lm ? lm.forehead.y : cy - 0.16;
      const rawHair: RgbSample[] = [
        ...sampleBox(foreheadX, Math.max(0.06, foreheadY - 0.085), 0.13, 0.065),
        ...sampleBox(foreheadX - 0.14, Math.max(0.12, foreheadY + 0.04), 0.04, 0.07),
        ...sampleBox(foreheadX + 0.14, Math.max(0.12, foreheadY + 0.04), 0.04, 0.07),
      ];

      const nonBgHair = rawHair.filter((p) => {
        const notBg = cornerSamples.length < 6 || rgbDist(p, bgRgb) > 28;
        const notSkin = rgbDist(p, skinRgb) > 30;
        return notBg && notSkin;
      });
      const hairFallbackPool = rawHair.filter((p) => rgbDist(p, skinRgb) > 24);
      const hairRgb = dominantClusterRgb(
        nonBgHair.length >= 12
          ? nonBgHair
          : hairFallbackPool.length >= 8
          ? hairFallbackPool
          : rawHair,
        18,
        { r: 44, g: 31, b: 25 },
      );

      // 3. Eye / Iris sampling (left & right eye regions, excluding bright sclera & pure black pupil)
      const eyeLeftX = lm ? lm.leftEye.x : cx - 0.075;
      const eyeLeftY = lm ? lm.leftEye.y : cy - 0.035;
      const eyeRightX = lm ? lm.rightEye.x : cx + 0.075;
      const eyeRightY = lm ? lm.rightEye.y : cy - 0.035;

      const rawEyes: RgbSample[] = [
        ...sampleBox(eyeLeftX, eyeLeftY, 0.032, 0.022),
        ...sampleBox(eyeRightX, eyeRightY, 0.032, 0.022),
      ];
      const skinLum = luminance(skinRgb);
      const irisPixels = rawEyes.filter((p) => {
        const lum = luminance(p);
        const chr = chroma(p);
        const isScleraOrGlare = lum > 175 && chr < 28;
        const isPureBlack = lum < 12;
        const isIrisOrDark = rgbDist(p, skinRgb) > 24 || lum < skinLum * 0.72;
        return !isScleraOrGlare && !isPureBlack && isIrisOrDark;
      });
      const eyeRgb = dominantClusterRgb(
        irisPixels.length >= 5 ? irisPixels : rawEyes.filter((p) => luminance(p) < 165),
        16,
        { r: 72, g: 46, b: 30 },
      );

      const skinMatch = matchSkinPreset(skinRgb);
      const hairMatch = matchHairPreset(hairRgb);
      const eyeMatch = matchEyePreset(eyeRgb);

      resolve({
        skinHex: rgbToHex(skinRgb.r, skinRgb.g, skinRgb.b),
        hairHex: rgbToHex(hairRgb.r, hairRgb.g, hairRgb.b),
        eyeHex: rgbToHex(eyeRgb.r, eyeRgb.g, eyeRgb.b),
        skinDepth: skinMatch.skinDepth,
        skinUndertone: skinMatch.skinUndertone,
        hairPreset: hairMatch.hairPreset,
        hairUndertone: hairMatch.hairUndertone,
        eyePreset: eyeMatch.eyePreset,
        eyeUndertone: eyeMatch.eyeUndertone,
        analyzedAt: new Date().toISOString(),
      });
    };
    img.onerror = () => reject(new Error('Failed to load image for color analysis'));
    img.src = dataUrl;
  });
}

export function buildAppearancePatchFromPalette(
  current: AvatarAppearance,
  extracted: ExtractedPhotoPalette,
  mode: 'presets' | 'exact',
): AvatarAppearance {
  if (mode === 'exact') {
    return {
      ...current,
      skinDepth: 'auto',
      skinUndertone: 'Neutral',
      hairPreset: 'auto',
      hairUndertone: 'Neutral',
      eyePreset: 'auto',
      eyeUndertone: 'Neutral',
      lipPreset: 'auto',
      lipUndertone: 'Neutral',
    };
  }
  return {
    ...current,
    skinDepth: extracted.skinDepth,
    skinUndertone: extracted.skinUndertone,
    hairPreset: extracted.hairPreset,
    hairUndertone: extracted.hairUndertone,
    eyePreset: extracted.eyePreset,
    eyeUndertone: extracted.eyeUndertone,
    lipPreset: 'auto',
    lipUndertone: 'Neutral',
  };
}
