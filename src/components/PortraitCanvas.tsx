import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { parseCssColorToRgb, rgbToHex, shadeHexColor } from '../data/palettes';
import { resolvePerformanceProfile } from '../utils/devicePerformance';
import type {
  AvatarAppearance,
  CustomStudioConfig,
  DrawingStyle,
  GuideOverlays,
  MorphoTraits,
  UploadedPhoto,
  ViewAngle,
} from '../types/phenopicky';

export interface PortraitCanvasHandle {
  toDataURL: (mimeType?: 'image/png' | 'image/jpeg', scale?: number) => string | null;
}

interface PortraitCanvasProps {
  traits: MorphoTraits;
  appearance: AvatarAppearance;
  colors: { skinHex: string; hairHex: string; eyeHex: string; lipHex: string };
  style: DrawingStyle;
  viewAngle: ViewAngle;
  guides: GuideOverlays;
  customConfig: CustomStudioConfig;
  refPhotos?: UploadedPhoto[];
  photoDisplayMode?: 'side' | 'overlay';
  photoOpacity?: number;
  animate?: boolean;
  caption?: string;
  compact?: boolean;
  zepetoMapped?: boolean;
  className?: string;
}

export interface AnimFrame {
  blinkAmount: number;
  breathShiftY: number;
  headShiftX: number;
  headShiftY: number;
  headTilt: number;
  hairSwayX: number;
  eyeLookX?: number;
  eyeLookY?: number;
  smileBoost?: number;
}

export function computeZepetoIdleAnim(now: number, enabled: boolean): AnimFrame {
  if (!enabled) {
    return {
      blinkAmount: 0,
      breathShiftY: 0,
      headShiftX: 0,
      headShiftY: 0,
      headTilt: 0,
      hairSwayX: 0,
      eyeLookX: 0,
      eyeLookY: 0,
      smileBoost: 0,
    };
  }
  const t = now / 1000;
  const breath = Math.sin(t * 1.9);
  const headShiftX = Math.sin(t * 0.85) * 1.6;
  const headShiftY = breath * 1.8;
  const headTilt = Math.sin(t * 0.65) * 0.014;
  const hairSwayX = Math.sin(t * 1.35) * 2.2;

  // Natural blink cycle every ~3.8s matching reference studio animation
  const cycle = t % 3.8;
  let blinkAmount = 0;
  if (cycle > 3.55 && cycle < 3.75) {
    const p = (cycle - 3.55) / 0.2;
    blinkAmount = Math.sin(p * Math.PI);
  }

  return {
    blinkAmount,
    breathShiftY: breath * 0.75,
    headShiftX,
    headShiftY,
    headTilt,
    hairSwayX,
    eyeLookX: 0,
    eyeLookY: 0,
    smileBoost: 0,
  };
}

function cyMid(a: number, b: number) {
  return (a + b) / 2;
}

function getSkinLuminance(hex: string): number {
  const { r, g, b } = parseCssColorToRgb(hex);
  return (r * 0.299 + g * 0.587 + b * 0.114) / 255;
}

function getSkinToneSpec(skinHex: string) {
  const lum = getSkinLuminance(skinHex);
  const shadowRgba = (a: number, depth = -32) => {
    const shaded = parseCssColorToRgb(shadeHexColor(skinHex, depth));
    const r = Math.min(255, Math.round(shaded.r * 1.04 + 8));
    const g = Math.max(0, Math.round(shaded.g * 0.94));
    const b = Math.max(0, Math.round(shaded.b * 0.86));
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  };
  if (lum < 0.38) {
    // Rich golden-amber specular & berry-terracotta subsurface blush for deeper melanin tones
    return {
      highlightRgba: (a: number) => `rgba(255, 222, 184, ${a})`,
      blushRgba: (a: number) => `rgba(186, 68, 76, ${a * 1.15})`,
      shadowRgba,
      creaseColor: shadeHexColor(skinHex, -30),
      highlightBoost: 15,
      shadowDepth: -16,
    };
  }
  if (lum < 0.65) {
    // Warm coral-peach subsurface & sunlit rim for olive / tan / medium brown tones
    return {
      highlightRgba: (a: number) => `rgba(255, 244, 232, ${a})`,
      blushRgba: (a: number) => `rgba(226, 94, 92, ${a})`,
      shadowRgba,
      creaseColor: shadeHexColor(skinHex, -24),
      highlightBoost: 14,
      shadowDepth: -16,
    };
  }
  // Soft porcelain-rose glow for lighter tones
  return {
    highlightRgba: (a: number) => `rgba(255, 252, 248, ${a})`,
    blushRgba: (a: number) => `rgba(236, 102, 112, ${a})`,
    shadowRgba,
    creaseColor: shadeHexColor(skinHex, -20),
    highlightBoost: 12,
    shadowDepth: -16,
  };
}

function resolveZepetoLipHex(
  lipHex: string,
  skinHex: string,
  appearance: AvatarAppearance,
  style: DrawingStyle,
  alreadyZepetoMapped = false,
): string {
  if (style !== 'zepeto' || appearance.lipPreset !== 'auto' || alreadyZepetoMapped) {
    return lipHex;
  }
  const lum = getSkinLuminance(skinHex);
  const base = parseCssColorToRgb(lipHex);
  const isFem = appearance.gender === 'Feminine' || appearance.gender === 'Non-Binary Soft';
  const isMasc = appearance.gender === 'Masculine' || appearance.gender === 'Non-Binary Sharp';
  if (isFem) {
    // Signature ZEPETO flattering satin rose-crimson tint harmonized to skin melanin depth
    const target =
      lum < 0.38
        ? { r: 158, g: 52, b: 68 }
        : lum < 0.65
        ? { r: 192, g: 56, b: 74 }
        : { r: 210, g: 72, b: 88 };
    const mix = 0.56;
    return rgbToHex(
      base.r * (1 - mix) + target.r * mix,
      base.g * (1 - mix) + target.g * mix,
      base.b * (1 - mix) + target.b * mix,
    );
  }
  if (isMasc) {
    // Natural warm-rose matte tint without lipstick look
    return rgbToHex(
      Math.min(255, base.r * 0.96 + 8),
      base.g * 0.95 + 2,
      base.b * 0.94 + 2,
    );
  }
  return lipHex;
}

function getGenderModifiers(gender: AvatarAppearance['gender']) {
  switch (gender) {
    case 'Feminine':
      return {
        jawMult: 0.80,
        chinWidthMult: 0.80,
        browThickness: 0.78,
        browLift: 0.012,
        lashBoost: 1.54,
        lipFullness: 1.18,
        neckMult: 0.81,
        shoulderMult: 0.88,
        cheekSoftness: 1.32,
        noseMult: 0.89,
        nasolabialAlpha: 0.02,
      };
    case 'Masculine':
      return {
        jawMult: 1.10,
        chinWidthMult: 1.05,
        browThickness: 1.26,
        browLift: -0.004,
        lashBoost: 0.78,
        lipFullness: 0.9,
        neckMult: 1.13,
        shoulderMult: 1.13,
        cheekSoftness: 0.72,
        noseMult: 1.02,
        nasolabialAlpha: 0.05,
      };
    case 'Non-Binary Soft':
      return {
        jawMult: 0.90,
        chinWidthMult: 0.90,
        browThickness: 0.88,
        browLift: 0.007,
        lashBoost: 1.22,
        lipFullness: 1.08,
        neckMult: 0.89,
        shoulderMult: 0.95,
        cheekSoftness: 1.15,
        noseMult: 0.95,
        nasolabialAlpha: 0.028,
      };
    case 'Non-Binary Sharp':
      return {
        jawMult: 1.04,
        chinWidthMult: 1.0,
        browThickness: 1.12,
        browLift: 0,
        lashBoost: 0.94,
        lipFullness: 0.96,
        neckMult: 1.03,
        shoulderMult: 1.05,
        cheekSoftness: 0.84,
        noseMult: 1.0,
        nasolabialAlpha: 0.045,
      };
    default:
      return {
        jawMult: 1.0,
        chinWidthMult: 1.0,
        browThickness: 1.0,
        browLift: 0,
        lashBoost: 1.0,
        lipFullness: 1.0,
        neckMult: 1.0,
        shoulderMult: 1.0,
        cheekSoftness: 1.0,
        noseMult: 1.0,
        nasolabialAlpha: 0.04,
      };
  }
}

interface DrawingStyleSpec {
  outlineColor: (skinHex: string) => string;
  outlineWidth: number;
  secondarySketchLine: boolean;
  hairOutlineColor: (hairHex: string) => string;
  hairOutlineWidth: number;
  hairOutlineAlpha: number;
  shadingMode: 'zepeto3d' | 'atelier' | 'celSoft' | 'celHard' | 'painterly' | 'graphicFlat';
  eyeScaleW: number;
  eyeScaleH: number;
  eyeAspectMode: 'natural' | 'animeTall' | 'manhwaAlmond' | 'manhuaPhoenix' | 'disneyRound' | 'cnGeometric' | 'nickToon' | 'indieEditorial' | 'chibiBig';
}

function getDrawingStyleSpec(style: DrawingStyle): DrawingStyleSpec {
  switch (style) {
    case 'zepeto':
      return {
        outlineColor: (s) => shadeHexColor(s, -36),
        outlineWidth: 0,
        secondarySketchLine: false,
        hairOutlineColor: (h) => shadeHexColor(h, -34),
        hairOutlineWidth: 1.05,
        hairOutlineAlpha: 0.24,
        shadingMode: 'zepeto3d',
        eyeScaleW: 1.03,
        eyeScaleH: 1.03,
        eyeAspectMode: 'natural',
      };
    case 'atelier':
      return {
        outlineColor: (s) => getSkinToneSpec(s).creaseColor,
        outlineWidth: 1.15,
        secondarySketchLine: false,
        hairOutlineColor: (h) => shadeHexColor(h, -34),
        hairOutlineWidth: 1.1,
        hairOutlineAlpha: 0.28,
        shadingMode: 'atelier',
        eyeScaleW: 0.88,
        eyeScaleH: 0.88,
        eyeAspectMode: 'natural',
      };
    case 'anime':
      return {
        outlineColor: (s) => shadeHexColor(s, -52),
        outlineWidth: 1.35,
        secondarySketchLine: false,
        hairOutlineColor: (h) => shadeHexColor(h, -48),
        hairOutlineWidth: 1.35,
        hairOutlineAlpha: 0.72,
        shadingMode: 'celHard',
        eyeScaleW: 1.12,
        eyeScaleH: 1.34,
        eyeAspectMode: 'animeTall',
      };
    case 'manhwa':
      return {
        outlineColor: (s) => shadeHexColor(s, -46),
        outlineWidth: 1.25,
        secondarySketchLine: false,
        hairOutlineColor: (h) => shadeHexColor(h, -44),
        hairOutlineWidth: 1.2,
        hairOutlineAlpha: 0.58,
        shadingMode: 'celSoft',
        eyeScaleW: 1.12,
        eyeScaleH: 0.96,
        eyeAspectMode: 'manhwaAlmond',
      };
    case 'manhua':
      return {
        outlineColor: (s) => shadeHexColor(s, -44),
        outlineWidth: 1.15,
        secondarySketchLine: false,
        hairOutlineColor: (h) => shadeHexColor(h, -46),
        hairOutlineWidth: 1.15,
        hairOutlineAlpha: 0.52,
        shadingMode: 'celSoft',
        eyeScaleW: 1.14,
        eyeScaleH: 1.0,
        eyeAspectMode: 'manhuaPhoenix',
      };
    case 'comic':
      return {
        outlineColor: () => '#09090b',
        outlineWidth: 2.4,
        secondarySketchLine: false,
        hairOutlineColor: () => '#09090b',
        hairOutlineWidth: 2.1,
        hairOutlineAlpha: 0.88,
        shadingMode: 'celHard',
        eyeScaleW: 0.92,
        eyeScaleH: 0.92,
        eyeAspectMode: 'natural',
      };
    case 'disney':
      return {
        outlineColor: (s) => shadeHexColor(s, -46),
        outlineWidth: 1.55,
        secondarySketchLine: false,
        hairOutlineColor: (h) => shadeHexColor(h, -42),
        hairOutlineWidth: 1.5,
        hairOutlineAlpha: 0.62,
        shadingMode: 'celSoft',
        eyeScaleW: 1.16,
        eyeScaleH: 1.38,
        eyeAspectMode: 'disneyRound',
      };
    case 'cartoonNetwork':
      return {
        outlineColor: () => '#09090b',
        outlineWidth: 2.85,
        secondarySketchLine: false,
        hairOutlineColor: () => '#09090b',
        hairOutlineWidth: 2.65,
        hairOutlineAlpha: 0.95,
        shadingMode: 'graphicFlat',
        eyeScaleW: 1.12,
        eyeScaleH: 1.24,
        eyeAspectMode: 'cnGeometric',
      };
    case 'nickelodeon':
      return {
        outlineColor: () => '#101016',
        outlineWidth: 2.45,
        secondarySketchLine: false,
        hairOutlineColor: () => '#101016',
        hairOutlineWidth: 2.35,
        hairOutlineAlpha: 0.92,
        shadingMode: 'celHard',
        eyeScaleW: 1.18,
        eyeScaleH: 1.42,
        eyeAspectMode: 'nickToon',
      };
    case 'indie':
      return {
        outlineColor: () => '#241b18',
        outlineWidth: 1.65,
        secondarySketchLine: true,
        hairOutlineColor: () => '#241b18',
        hairOutlineWidth: 1.55,
        hairOutlineAlpha: 0.78,
        shadingMode: 'painterly',
        eyeScaleW: 0.98,
        eyeScaleH: 1.02,
        eyeAspectMode: 'indieEditorial',
      };
    case 'chibi':
    default:
      return {
        outlineColor: (s) => shadeHexColor(s, -48),
        outlineWidth: 1.75,
        secondarySketchLine: false,
        hairOutlineColor: (h) => shadeHexColor(h, -42),
        hairOutlineWidth: 1.65,
        hairOutlineAlpha: 0.76,
        shadingMode: 'celHard',
        eyeScaleW: 1.22,
        eyeScaleH: 1.46,
        eyeAspectMode: 'chibiBig',
      };
  }
}

function drawHairRibbonBow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  hairColor: string,
  accentColor = '#e11d48',
) {
  ctx.save();
  const tieColor = shadeHexColor(accentColor, 4);
  ctx.fillStyle = tieColor;
  ctx.strokeStyle = shadeHexColor(hairColor, -42);
  ctx.lineWidth = Math.max(0.8, size * 0.08);

  // Left & right ribbon loops
  [-1, 1].forEach((dir) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(
      x + dir * size * 0.85,
      y - size * 0.65,
      x + dir * size * 1.15,
      y + size * 0.35,
      x,
      y + size * 0.14,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Trailing ribbon tail
    ctx.beginPath();
    ctx.moveTo(x + dir * size * 0.1, y + size * 0.12);
    ctx.quadraticCurveTo(x + dir * size * 0.55, y + size * 0.65, x + dir * size * 0.72, y + size * 1.15);
    ctx.lineTo(x + dir * size * 0.42, y + size * 1.02);
    ctx.quadraticCurveTo(x + dir * size * 0.28, y + size * 0.58, x, y + size * 0.18);
    ctx.closePath();
    ctx.fill();
  });

  // Center knot
  ctx.fillStyle = shadeHexColor(tieColor, -12);
  ctx.beginPath();
  ctx.ellipse(x, y + size * 0.05, size * 0.24, size * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawStyleHairShine(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  rx: number,
  ry: number,
  hairColor: string,
  headW: number,
  style: DrawingStyle,
) {
  if (style === 'zepeto') {
    drawZepetoAnisotropicSheenArc(ctx, cx, y, rx, ry, hairColor, headW, 0.38, 20);
    return;
  }
  ctx.save();
  if (style === 'anime') {
    // Classic Japanese anime jagged M-shaped cel halo highlight
    ctx.strokeStyle = shadeHexColor(hairColor, 54);
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = Math.max(2.6, headW * 0.036);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const sx = cx - rx * 0.88 + t * rx * 1.76;
      const sy = y - Math.sin(t * Math.PI) * ry * 0.85 + (i % 2 === 0 ? 2.2 : -2.6);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  } else if (style === 'manhwa' || style === 'manhua') {
    // Glossy segmented Korean webtoon / Donghua highlight arc + soft glow band
    const g = ctx.createLinearGradient(cx - rx, y, cx + rx, y);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.28, shadeHexColor(hairColor, 48));
    g.addColorStop(0.5, 'rgba(255,252,248,0.88)');
    g.addColorStop(0.72, shadeHexColor(hairColor, 48));
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = g;
    ctx.globalAlpha = style === 'manhua' ? 0.62 : 0.7;
    ctx.lineWidth = Math.max(2.8, headW * 0.042);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(cx, y, rx * 0.92, Math.max(2.2, ry * 0.9), 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else if (style === 'cartoonNetwork' || style === 'nickelodeon') {
    // Crisp flat-cel graphic highlight wedge
    ctx.fillStyle = shadeHexColor(hairColor, 38);
    ctx.globalAlpha = style === 'cartoonNetwork' ? 0.65 : 0.72;
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.24, y - ry * 0.35, rx * 0.34, Math.max(2.2, headW * 0.028), -0.18, 0, Math.PI * 2);
    ctx.fill();
    if (style === 'nickelodeon') {
      ctx.beginPath();
      ctx.ellipse(cx + rx * 0.28, y - ry * 0.25, rx * 0.16, Math.max(1.8, headW * 0.022), 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'disney') {
    // Warm lush volumetric Disney shine ribbon
    ctx.strokeStyle = shadeHexColor(hairColor, 44);
    ctx.globalAlpha = 0.56;
    ctx.lineWidth = Math.max(3.2, headW * 0.052);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(cx, y, rx * 0.84, Math.max(2.6, ry * 0.95), 0, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  } else if (style === 'chibi') {
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.34, y - ry * 0.2, rx * 0.24, Math.max(2.2, headW * 0.03), -0.25, 0, Math.PI * 2);
    ctx.ellipse(cx + rx * 0.22, y - ry * 0.25, rx * 0.14, Math.max(1.8, headW * 0.024), 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = shadeHexColor(hairColor, 32);
    ctx.globalAlpha = style === 'indie' ? 0.24 : 0.28;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2.2, headW * 0.03);
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.82, y + ry * 0.18);
    ctx.quadraticCurveTo(cx, y - ry * 0.65, cx + rx * 0.82, y + ry * 0.18);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHairStrandFlow(
  ctx: CanvasRenderingContext2D,
  hairColor: string,
  strands: { x1: number; y1: number; cx: number; cy: number; x2: number; y2: number; w?: number; light?: boolean }[],
) {
  ctx.save();
  ctx.lineCap = 'round';
  strands.forEach((s, i) => {
    const isLight = s.light ?? i % 3 === 0;
    ctx.strokeStyle = shadeHexColor(hairColor, isLight ? 24 : -24);
    ctx.globalAlpha = isLight ? 0.38 : 0.44;
    ctx.lineWidth = s.w ?? (isLight ? 1.1 : 1.25);
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.quadraticCurveTo(s.cx, s.cy, s.x2, s.y2);
    ctx.stroke();
  });
  ctx.restore();
}

function drawZepetoAnisotropicSheenArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  rx: number,
  ry: number,
  hairColor: string,
  headW: number,
  alpha = 0.34,
  notchCount = 18,
  startAng = Math.PI * 1.08,
  endAng = Math.PI * 1.92,
) {
  ctx.save();
  // Soft warm-tinted crown/mid-shaft anisotropic sheen glow
  const glowGrad = ctx.createRadialGradient(cx, y - ry * 0.4, rx * 0.12, cx, y, rx * 1.1);
  glowGrad.addColorStop(0, shadeHexColor(hairColor, 46));
  glowGrad.addColorStop(0.55, shadeHexColor(hairColor, 32));
  glowGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = glowGrad;
  ctx.globalAlpha = alpha * 0.72;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3.2, headW * 0.055);
  ctx.beginPath();
  ctx.ellipse(cx, y, rx, Math.max(2.2, ry), 0, startAng, endAng);
  ctx.stroke();

  // Crisp bright silk highlight ribbon core
  ctx.strokeStyle = 'rgba(255, 250, 245, 0.92)';
  ctx.globalAlpha = alpha;
  ctx.lineWidth = Math.max(1.6, headW * 0.025);
  ctx.beginPath();
  ctx.ellipse(cx, y - Math.max(0.8, headW * 0.008), rx * 0.94, Math.max(1.8, ry * 0.92), 0, startAng + 0.05, endAng - 0.05);
  ctx.stroke();

  // Fine darker hair-part notches cutting naturally through the anisotropic highlight band
  ctx.strokeStyle = shadeHexColor(hairColor, -18);
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = Math.max(0.75, headW * 0.009);
  for (let i = 0; i < notchCount; i++) {
    const t = i / Math.max(1, notchCount - 1);
    const ang = startAng + t * (endAng - startAng);
    const nx = cx + Math.cos(ang) * rx;
    const ny = y + Math.sin(ang) * Math.max(2.2, ry);
    const notchH = Math.max(2.5, headW * 0.036) * (i % 3 === 0 ? 1.25 : 0.85);
    ctx.beginPath();
    ctx.moveTo(nx, ny - notchH);
    ctx.lineTo(nx + Math.cos(ang) * headW * 0.008, ny + notchH * 0.85);
    ctx.stroke();
  }
  ctx.restore();
}

function drawChevronBraid(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  width: number,
  hairColor: string,
  segments: number,
) {
  ctx.save();
  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const x0 = startX + (endX - startX) * t0;
    const y0 = startY + (endY - startY) * t0;
    const x1 = startX + (endX - startX) * t1;
    const y1 = startY + (endY - startY) * t1;
    const taper = 1 - t0 * 0.28;
    const hw = width * 0.5 * taper;
    const segH = Math.hypot(x1 - x0, y1 - y0);

    [-1, 1].forEach((side) => {
      const grad = ctx.createLinearGradient(x0, y0, x0 + side * hw, y1);
      grad.addColorStop(0, shadeHexColor(hairColor, side === -1 ? 10 : -8));
      grad.addColorStop(1, shadeHexColor(hairColor, -24));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(
        (x0 + x1) * 0.5 + side * hw * 0.42,
        (y0 + y1) * 0.5,
        Math.max(1.8, hw * 0.58),
        Math.max(2.2, segH * 0.68),
        side * 0.34,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    });
  }
  ctx.restore();
}

function drawCoilClusters(
  ctx: CanvasRenderingContext2D,
  points: { x: number; y: number; r: number }[],
  hairColor: string,
) {
  ctx.save();
  points.forEach((pt, idx) => {
    const g = ctx.createRadialGradient(pt.x - pt.r * 0.25, pt.y - pt.r * 0.25, pt.r * 0.1, pt.x, pt.y, pt.r);
    g.addColorStop(0, shadeHexColor(hairColor, idx % 2 === 0 ? 12 : 6));
    g.addColorStop(0.6, hairColor);
    g.addColorStop(1, shadeHexColor(hairColor, -26));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle micro-curl rim definition
    ctx.strokeStyle = shadeHexColor(hairColor, -30);
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r * 0.72, 0.4 + (idx % 3), 2.8 + (idx % 3));
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  ctx.restore();
}

export interface HeadPoseInput {
  yaw?: number;
  pitch?: number;
  roll?: number;
  zepetoMapped?: boolean;
}

export function drawHairBack(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  botY: number,
  headW: number,
  headH: number,
  hairColor: string,
  appearance: AvatarAppearance,
  swayX: number,
  hairCurl: number,
  isThreeQuarter = false,
  viewMode: 'front' | 'threeQuarter' | 'profile' = isThreeQuarter ? 'threeQuarter' : 'front',
  pitchShiftY = 0,
  yawShiftX = 0,
  style: DrawingStyle = 'zepeto',
) {
  const hs = appearance.hairstyle;
  if (hs === 'Buzzcut / Shaved' || hs === '360 Waves / Low Taper') return;

  ctx.save();
  const styleSpec = getDrawingStyleSpec(style);
  const lenFactor = appearance.hairLength / 100;
  const volFactor = Math.max(1.015, 0.93 + (appearance.hairVolume / 100) * 0.26 + (hairCurl / 100) * 0.12);
  const crownY = topY - headH * 0.056 * volFactor + Math.min(0, pitchShiftY * 0.3);
  const halfW = headW * 0.545 * volFactor;
  const isProfile = viewMode === 'profile';

  const isTailoredShort =
    hs === 'Classic Side Part / Fade' ||
    hs === 'Executive Comb-Over / Hard Part' ||
    hs === 'Side-Swept Gentleman Sweep' ||
    hs === 'Classic Businessman Taper' ||
    hs === 'Ivy League Crew Cut' ||
    hs === 'Caesar Cut (Micro Fringe)' ||
    hs === 'French Crop (Textured)' ||
    hs === 'Spiky Textured Crop' ||
    hs === 'Textured Quiff / Taper' ||
    hs === 'Modern Pompadour' ||
    hs === 'Faux Hawk / Burst Fade' ||
    hs === 'Messy Fringe / Edgar Taper' ||
    hs === 'Slicked Back Undercut' ||
    hs === 'Flat Top Hi-Top Fade' ||
    hs === 'Tapered Afro Fade' ||
    hs === 'ZEPETO Soft Down-Perm Crop';

  const effectiveLen = isTailoredShort ? lenFactor * 0.32 : lenFactor;
  const dropY =
    (hs === 'French Pixie Crop'
      ? cyMid(topY, botY) + headH * (0.14 + lenFactor * 0.3)
      : hs === 'Blunt Chin-Length Bob' || hs === 'ZEPETO Tassel Layered Bob'
      ? botY - headH * 0.02 + headH * lenFactor * 0.2
      : hs === 'Textured Wavy Bob'
      ? botY - headH * 0.01 + headH * lenFactor * 0.34
      : hs === 'Long Curtained Lob' ||
        hs === 'Bro Flow / Medium Surfer Sweep' ||
        hs === 'ZEPETO Chic Sleek Side-Tuck'
      ? botY + headH * (0.04 + lenFactor * 0.4)
      : hs === 'ZEPETO Messy Mullet Shag' || hs === 'ZEPETO Air-Bangs Wolf Cut'
      ? botY + headH * (0.1 + lenFactor * 0.52)
      : botY + headH * (0.04 + effectiveLen * 0.72)) + Math.max(0, -pitchShiftY * 0.35);

  const strokeHairSilhouette = (widthMult = 1.0) => {
    ctx.strokeStyle = styleSpec.hairOutlineColor(hairColor);
    ctx.globalAlpha = styleSpec.hairOutlineAlpha;
    ctx.lineWidth = Math.max(0.95, styleSpec.hairOutlineWidth * widthMult);
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.globalAlpha = 1;
  };

  // Tapered Men's Cuts: realistic occipital & nuchal taper behind ear (no bare occipital skin)
  if (isTailoredShort && hs !== 'Tapered Afro Fade' && hs !== 'Flat Top Hi-Top Fade') {
    if (isProfile || isThreeQuarter) {
      const napeGrad = ctx.createLinearGradient(cx, crownY, cx + headW * 0.54, botY * 0.85);
      napeGrad.addColorStop(0, shadeHexColor(hairColor, 6));
      napeGrad.addColorStop(1, shadeHexColor(hairColor, -22));
      ctx.fillStyle = napeGrad;
      ctx.beginPath();
      ctx.moveTo(cx - headW * 0.04, crownY + headH * 0.005);
      ctx.bezierCurveTo(
        cx + headW * 0.57,
        crownY + headH * 0.015,
        cx + headW * 0.59,
        cyMid(topY, botY) + headH * 0.06,
        cx + headW * 0.38,
        botY - headH * 0.14,
      );
      ctx.quadraticCurveTo(cx + headW * 0.2, botY - headH * 0.16, cx + headW * 0.08, cyMid(topY, botY));
      ctx.closePath();
      ctx.fill();
      strokeHairSilhouette(0.85);
    }
    ctx.restore();
    return;
  }

  // Flat Top Hi-Top Fade (architectural squared silhouette in 3/4 & profile back)
  if (hs === 'Flat Top Hi-Top Fade') {
    if (isProfile || isThreeQuarter) {
      ctx.fillStyle = shadeHexColor(hairColor, -12);
      ctx.beginPath();
      ctx.moveTo(cx - headW * 0.2, crownY - headH * 0.12);
      ctx.lineTo(cx + headW * 0.48, crownY - headH * 0.1);
      ctx.lineTo(cx + headW * 0.52, cyMid(topY, botY) + headH * 0.04);
      ctx.lineTo(cx + headW * 0.25, cyMid(topY, botY) + headH * 0.08);
      ctx.closePath();
      ctx.fill();
      strokeHairSilhouette(0.9);
    }
    ctx.restore();
    return;
  }

  // Man Bun / Top Knot Undercut
  if (hs === 'Man Bun / Top Knot Undercut') {
    if (isProfile || isThreeQuarter) {
      ctx.fillStyle = shadeHexColor(hairColor, -14);
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(cx - headW * 0.04, crownY + headH * 0.04);
      ctx.bezierCurveTo(cx + headW * 0.55, crownY + headH * 0.06, cx + headW * 0.56, cyMid(topY, botY), cx + headW * 0.32, botY - headH * 0.16);
      ctx.lineTo(cx + headW * 0.1, cyMid(topY, botY));
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const knotX = isProfile ? cx + headW * 0.44 : isThreeQuarter ? cx + headW * 0.34 : cx;
    const knotY = isProfile ? topY + headH * 0.16 : crownY - headH * 0.04;
    const knotR = headW * 0.145 * volFactor;
    const kg = ctx.createRadialGradient(knotX - 3, knotY - 3, 1, knotX, knotY, knotR);
    kg.addColorStop(0, shadeHexColor(hairColor, 14));
    kg.addColorStop(1, shadeHexColor(hairColor, -24));
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.arc(knotX, knotY, knotR, 0, Math.PI * 2);
    ctx.fill();
    strokeHairSilhouette(0.9);
    ctx.restore();
    return;
  }

  // ZEPETO Wispy Messy Bun (spiky fanned top bun + soft hair tie)
  if (hs === 'ZEPETO Wispy Messy Bun') {
    const bunX = isProfile ? cx + headW * 0.22 : isThreeQuarter ? cx + headW * 0.16 : cx;
    const bunY = crownY - headH * 0.045;
    const bunR = headW * 0.195 * volFactor;
    const bg = ctx.createRadialGradient(bunX - bunR * 0.2, bunY - bunR * 0.2, 2, bunX, bunY, bunR);
    bg.addColorStop(0, shadeHexColor(hairColor, 16));
    bg.addColorStop(0.65, hairColor);
    bg.addColorStop(1, shadeHexColor(hairColor, -24));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bunX, bunY, bunR, 0, Math.PI * 2);
    ctx.fill();
    strokeHairSilhouette(0.9);

    // Signature spiky fanned messy bun tips radiating from bun
    const spikeAngles = [-2.5, -2.0, -1.45, -0.9, -0.35, 0.2];
    spikeAngles.forEach((ang, idx) => {
      const sx = bunX + Math.cos(ang) * bunR * 0.65;
      const sy = bunY + Math.sin(ang) * bunR * 0.65;
      const tipX = bunX + Math.cos(ang) * bunR * (1.34 + (idx % 2) * 0.2) + swayX * 0.25;
      const tipY = bunY + Math.sin(ang) * bunR * (1.34 + (idx % 2) * 0.2);
      ctx.fillStyle = shadeHexColor(hairColor, idx % 2 === 0 ? 6 : -14);
      ctx.beginPath();
      ctx.moveTo(sx - Math.sin(ang) * bunR * 0.22, sy + Math.cos(ang) * bunR * 0.22);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(sx + Math.sin(ang) * bunR * 0.22, sy - Math.cos(ang) * bunR * 0.22);
      ctx.closePath();
      ctx.fill();
    });

    // Hair tie base ring
    ctx.strokeStyle = shadeHexColor(appearance.topAccentColor || '#e11d48', -6);
    ctx.lineWidth = Math.max(2.2, headW * 0.025);
    ctx.beginPath();
    ctx.ellipse(bunX, bunY + bunR * 0.72, bunR * 0.65, bunR * 0.22, 0, 0, Math.PI);
    ctx.stroke();

    ctx.restore();
    return;
  }

  // High Ponytail / Topknot & Sleek Low Ponytail
  if (hs === 'High Ponytail / Topknot' || hs === 'Sleek Low Ponytail') {
    const isLow = hs === 'Sleek Low Ponytail';
    const knotX = isProfile
      ? cx + headW * (isLow ? 0.52 : 0.46)
      : isThreeQuarter
      ? cx + headW * (isLow ? 0.4 : 0.34)
      : cx;
    const knotY = isLow
      ? botY - headH * 0.24
      : isProfile
      ? topY + headH * 0.12
      : crownY - headH * 0.06;
    const knotGrad = ctx.createRadialGradient(knotX - 4, knotY - 4, 2, knotX, knotY, headW * 0.18 * volFactor);
    knotGrad.addColorStop(0, shadeHexColor(hairColor, 14));
    knotGrad.addColorStop(1, shadeHexColor(hairColor, -22));
    ctx.fillStyle = knotGrad;
    ctx.beginPath();
    ctx.arc(knotX, knotY, headW * (isLow ? 0.12 : 0.175) * volFactor, 0, Math.PI * 2);
    ctx.fill();
    strokeHairSilhouette(0.85);

    if (lenFactor > 0.16) {
      const tailW = headW * (0.17 + lenFactor * 0.14) * volFactor;
      const tailDrop = isLow
        ? botY + headH * (0.24 + lenFactor * 0.56)
        : knotY + headH * (0.3 + lenFactor * 0.74);
      const tailGrad = ctx.createLinearGradient(knotX, knotY, knotX, tailDrop);
      tailGrad.addColorStop(0, shadeHexColor(hairColor, -10));
      tailGrad.addColorStop(0.5, hairColor);
      tailGrad.addColorStop(1, shadeHexColor(hairColor, -24));
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(knotX - tailW * 0.32, knotY);
      ctx.quadraticCurveTo(
        knotX + (isProfile || isThreeQuarter ? tailW * 1.45 : tailW * 0.96) + swayX,
        cyMid(knotY, tailDrop),
        knotX + (isProfile || isThreeQuarter ? tailW * 0.95 : 0) + swayX,
        tailDrop,
      );
      ctx.quadraticCurveTo(
        knotX - (isProfile || isThreeQuarter ? tailW * 0.15 : tailW * 0.96) + swayX,
        cyMid(knotY, tailDrop),
        knotX + tailW * 0.28,
        knotY,
      );
      ctx.closePath();
      ctx.fill();
      strokeHairSilhouette(0.85);

      // Visible hair band / scrunchie at tail root
      ctx.fillStyle = appearance.topAccentColor || '#e11d48';
      ctx.beginPath();
      ctx.ellipse(knotX, knotY + headH * 0.012, tailW * 0.42, headH * 0.022, isProfile ? -0.25 : 0, 0, Math.PI * 2);
      ctx.fill();

      drawHairStrandFlow(ctx, hairColor, [
        { x1: knotX, y1: knotY + 4, cx: knotX + tailW * 0.7 + swayX, cy: cyMid(knotY, tailDrop), x2: knotX + (isProfile ? tailW * 0.7 : tailW * 0.1) + swayX, y2: tailDrop - 4, light: true },
        { x1: knotX, y1: knotY + 4, cx: knotX - tailW * 0.4 + swayX, cy: cyMid(knotY, tailDrop), x2: knotX - (isProfile ? 0 : tailW * 0.25) + swayX, y2: tailDrop - 6, light: false },
      ]);
    }
    ctx.restore();
    return;
  }

  // Low Chignon / Sleek Bun & Crown Milkmaid Braids
  if (hs === 'Low Chignon / Sleek Bun' || hs === 'Crown Milkmaid Braids') {
    const bunX = isProfile ? cx + headW * 0.52 : isThreeQuarter ? cx + headW * 0.38 : cx;
    const bunY = botY - headH * 0.26;
    const bunR = headW * (0.16 + lenFactor * 0.09) * volFactor;
    const bunGrad = ctx.createRadialGradient(bunX - bunR * 0.25, bunY - bunR * 0.25, 2, bunX, bunY, bunR);
    bunGrad.addColorStop(0, shadeHexColor(hairColor, 14));
    bunGrad.addColorStop(0.65, hairColor);
    bunGrad.addColorStop(1, shadeHexColor(hairColor, -26));
    ctx.fillStyle = bunGrad;
    ctx.beginPath();
    ctx.arc(bunX, bunY, bunR, 0, Math.PI * 2);
    ctx.fill();
    strokeHairSilhouette(0.85);
    drawHairStrandFlow(ctx, hairColor, [
      { x1: bunX - bunR * 0.7, y1: bunY - bunR * 0.3, cx: bunX, cy: bunY - bunR * 0.75, x2: bunX + bunR * 0.7, y2: bunY - bunR * 0.15, light: true },
      { x1: bunX - bunR * 0.65, y1: bunY + bunR * 0.25, cx: bunX, cy: bunY + bunR * 0.65, x2: bunX + bunR * 0.65, y2: bunY + bunR * 0.2, light: false },
    ]);
    ctx.restore();
    return;
  }

  // Space Buns / Half-Up, ZEPETO Fluffy Space Loops & Twin Afro Puffs
  if (hs === 'Space Buns / Half-Up' || hs === 'ZEPETO Fluffy Space Loops' || hs === 'Twin Afro Puffs') {
    const isPuffs = hs === 'Twin Afro Puffs';
    const isLoops = hs === 'ZEPETO Fluffy Space Loops';
    const buns = isProfile ? [1] : isThreeQuarter ? [1] : [-1, 1];
    buns.forEach((dir) => {
      const bx = cx + dir * halfW * (isProfile ? 0.48 : 0.7);
      const by = crownY - headH * (isPuffs ? 0.03 : 0.015);
      const br = headW * (isPuffs ? 0.22 : 0.165) * volFactor;
      if (isPuffs) {
        const pts: { x: number; y: number; r: number }[] = [{ x: bx, y: by, r: br * 0.78 }];
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          pts.push({
            x: bx + Math.cos(ang) * br * 0.64,
            y: by + Math.sin(ang) * br * 0.64,
            r: br * 0.48,
          });
        }
        drawCoilClusters(ctx, pts, hairColor);
      } else {
        const g = ctx.createRadialGradient(bx - br * 0.2, by - br * 0.2, 2, bx, by, br);
        g.addColorStop(0, shadeHexColor(hairColor, 16));
        g.addColorStop(1, shadeHexColor(hairColor, -24));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(bx, by, br * (isLoops ? 0.92 : 1), br * (isLoops ? 1.15 : 1), dir * (isLoops ? 0.2 : 0), 0, Math.PI * 2);
        ctx.fill();
        strokeHairSilhouette(0.85);
        if (isLoops) {
          // Fanned spiky bun loop tails drooping cleanly beside ears
          ctx.fillStyle = shadeHexColor(hairColor, -10);
          ctx.beginPath();
          ctx.moveTo(bx - dir * br * 0.2, by + br * 0.45);
          ctx.quadraticCurveTo(bx + dir * br * 0.65, by + br * 1.15, bx + dir * br * 0.95 + swayX * 0.4, by + br * 1.75);
          ctx.quadraticCurveTo(bx + dir * br * 0.18, by + br * 1.25, bx - dir * br * 0.35, by + br * 0.55);
          ctx.closePath();
          ctx.fill();
        }
        // Scrunchie ring
        ctx.strokeStyle = appearance.topAccentColor || '#ec4899';
        ctx.lineWidth = Math.max(1.8, headW * 0.02);
        ctx.beginPath();
        ctx.ellipse(bx, by + br * 0.72, br * 0.62, br * 0.18, dir * 0.25, 0, Math.PI);
        ctx.stroke();
      }
    });
    if (isPuffs) {
      ctx.restore();
      return;
    }
  }

  // Twin Braids / Pigtails OR Fishtail Single Braid
  if (hs === 'Twin Braids / Pigtails' || hs === 'Fishtail Single Braid') {
    const sides = hs === 'Fishtail Single Braid' ? [1] : isProfile ? [1] : isThreeQuarter ? [1] : [-1, 1];
    sides.forEach((dir) => {
      const bx = cx + dir * (halfW * (isProfile ? 0.54 : 0.78));
      const startY = botY - headH * 0.2;
      const endY = startY + headH * (0.3 + lenFactor * 0.64);
      const segments = hs === 'Fishtail Single Braid' ? 9 + Math.round(lenFactor * 6) : 5 + Math.round(lenFactor * 5);
      const bWidth = hs === 'Fishtail Single Braid' ? headW * 0.18 * volFactor : headW * 0.14 * volFactor;
      drawChevronBraid(ctx, bx, startY, bx + swayX * 0.6, endY, bWidth, hairColor, segments);
      // Small hair elastic & tassel tip at braid end
      ctx.fillStyle = appearance.topAccentColor || '#e11d48';
      ctx.beginPath();
      ctx.ellipse(bx + swayX * 0.56, endY - headH * 0.025, bWidth * 0.36, headH * 0.015, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Goddess Box Braids / Two-Strand Twists / Cornrows hanging back strands
  if (
    hs === 'Goddess Box Braids' ||
    hs === 'Two-Strand Twists / Locs' ||
    hs === 'Cornrows / Stitch Braids'
  ) {
    const strandCount = hs === 'Goddess Box Braids' ? 12 : 10;
    const strandW = hs === 'Two-Strand Twists / Locs' ? headW * 0.062 : headW * 0.052;
    const strandDrop = botY + headH * (0.06 + lenFactor * 0.72);
    for (let i = 0; i < strandCount; i++) {
      const ratio = i / (strandCount - 1) - 0.5;
      if ((isThreeQuarter || isProfile) && ratio < (isProfile ? 0.05 : -0.2)) continue;
      const sx = cx + ratio * halfW * 1.95;
      const swayOffset = swayX * (0.4 + Math.abs(ratio));
      const segs = 6 + Math.round(lenFactor * 6);
      drawChevronBraid(
        ctx,
        sx,
        topY + headH * 0.15,
        sx + swayOffset * 0.55,
        strandDrop,
        strandW,
        i % 2 === 0 ? hairColor : shadeHexColor(hairColor, -10),
        segs,
      );
      if (hs === 'Goddess Box Braids' && lenFactor > 0.35) {
        drawCoilClusters(
          ctx,
          [{ x: sx + swayOffset * 0.58, y: strandDrop + strandW * 0.35, r: strandW * 0.58 }],
          hairColor,
        );
      }
    }
    ctx.restore();
    return;
  }

  // Afro / Natural Coils, Botticelli Spring Ringlets, Shoulder-Length Loose Curls & Tapered Afro Fade
  const isBackBunOrBraid =
    hs === 'Twin Braids / Pigtails' ||
    hs === 'Fishtail Single Braid' ||
    hs === 'Space Buns / Half-Up' ||
    hs === 'ZEPETO Fluffy Space Loops' ||
    hs === 'Half-Up Claw Clip Twist' ||
    hs === 'ZEPETO Ribbon Half-Up Waves';

  if (
    hs === 'Voluminous Curls / Afro' ||
    hs === 'Tapered Afro Fade' ||
    hs === 'Botticelli Spring Ringlets' ||
    hs === 'Shoulder-Length Loose Curls' ||
    (hairCurl > 75 && !isTailoredShort && !isBackBunOrBraid)
  ) {
    const isTaper = hs === 'Tapered Afro Fade';
    const isRinglets = hs === 'Botticelli Spring Ringlets' || hs === 'Shoulder-Length Loose Curls';
    const puffScale = isTaper ? 0.94 + lenFactor * 0.2 : isRinglets ? 1.0 + lenFactor * 0.24 : 1.04 + lenFactor * 0.34;
    ctx.fillStyle = shadeHexColor(hairColor, -18);
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cyMid(topY, botY) - headH * (isTaper ? 0.1 : isRinglets ? -0.02 : 0.04),
      halfW * (isTaper ? 0.95 : isRinglets ? 1.06 : 1.12),
      headH * (isTaper ? 0.42 : isRinglets ? 0.56 + lenFactor * 0.22 : 0.58 + lenFactor * 0.1),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    strokeHairSilhouette(0.85);

    const pts: { x: number; y: number; r: number }[] = [];
    const ringCount = isRinglets ? 28 : 24;
    for (let i = 0; i < ringCount; i++) {
      const ang = Math.PI * 0.72 + (i / (ringCount - 1)) * Math.PI * 1.56;
      if (isProfile && Math.cos(ang) < -0.1) continue;
      const jitter = ((i % 3) - 1) * 0.045;
      const dropStretch = isRinglets ? 1 + lenFactor * 0.52 : 1 + lenFactor * 0.16;
      pts.push({
        x: cx + Math.cos(ang) * halfW * (puffScale + jitter) + swayX * 0.35,
        y:
          cyMid(topY, botY) -
          headH * (isTaper ? 0.14 : isRinglets ? -0.04 : 0.04) +
          Math.sin(ang) * headH * 0.56 * volFactor * (puffScale + jitter) * dropStretch,
        r: headW * (isTaper ? 0.13 : isRinglets ? 0.145 : 0.185) * volFactor * (i % 2 === 0 ? 1.06 : 0.88),
      });
    }
    if (isRinglets && lenFactor > 0.32) {
      const cascadeSides = isProfile ? [1] : isThreeQuarter ? [1] : [-1, 1];
      cascadeSides.forEach((dir) => {
        for (let k = 0; k < 4; k++) {
          const t = k / 3;
          pts.push({
            x: cx + dir * halfW * (0.94 + Math.sin(k * 1.4) * 0.08) + swayX * (0.3 + t * 0.35),
            y: botY - headH * 0.04 + t * headH * (0.28 + lenFactor * 0.42),
            r: headW * (0.14 - t * 0.025) * volFactor,
          });
        }
      });
    }
    drawCoilClusters(ctx, pts, hairColor);
    ctx.restore();
    return;
  }

  if (
    (hs === 'Two-Block Korean Cut' || hs === 'ZEPETO Fluffy Shadow Perm' || hs === 'ZEPETO K-Idol Comma Hair') &&
    lenFactor < 0.45 &&
    !isProfile
  ) {
    // Clean subtle nape cuff peeking behind neck on Korean Two-Block / Shadow Perm / Comma Hair
    ctx.fillStyle = shadeHexColor(hairColor, -22);
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.36, botY - headH * 0.16);
    ctx.quadraticCurveTo(cx, botY - headH * 0.04, cx + headW * 0.36, botY - headH * 0.16);
    ctx.lineTo(cx + headW * 0.32, botY - headH * 0.28);
    ctx.lineTo(cx - headW * 0.32, botY - headH * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  // Half-Shaved Side Undercut (buzzed fade left side + cascading right drape)
  if (hs === 'Half-Shaved Side Undercut' && !isProfile) {
    const fadeBase = ctx.createLinearGradient(cx - halfW, crownY, cx, botY);
    fadeBase.addColorStop(0, shadeHexColor(hairColor, -4));
    fadeBase.addColorStop(1, shadeHexColor(hairColor, -20));
    ctx.fillStyle = fadeBase;
    ctx.globalAlpha = 0.84;
    ctx.beginPath();
    ctx.ellipse(cx, cyMid(topY, botY) - headH * 0.04, halfW * 0.96, headH * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    const rightGrad = ctx.createLinearGradient(cx, crownY, cx + halfW, dropY);
    rightGrad.addColorStop(0, shadeHexColor(hairColor, 12));
    rightGrad.addColorStop(1, shadeHexColor(hairColor, -24));
    ctx.fillStyle = rightGrad;
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.1, crownY);
    ctx.bezierCurveTo(cx + halfW * 1.15, crownY, cx + halfW * 1.24, botY - headH * 0.1, cx + halfW * 1.06 + swayX, dropY);
    ctx.quadraticCurveTo(cx + halfW * 0.5 + swayX * 0.5, dropY + headH * 0.03, cx + headW * 0.12, botY);
    ctx.closePath();
    ctx.fill();
    strokeHairSilhouette(0.95);
    ctx.restore();
    return;
  }

  const isWolfLayer =
    hs === 'Layered Butterfly Cut' ||
    hs === 'Wolf Cut / Shag' ||
    hs === 'ZEPETO Air-Bangs Wolf Cut' ||
    hs === 'ZEPETO Messy Mullet Shag';

  const isJellyWave = hs === 'ZEPETO Jelly Hippie Perm';

  const flareWidth =
    isWolfLayer
      ? 1.14 + lenFactor * 0.2
      : hs === 'Hollywood S-Wave Glamour' || isJellyWave
      ? 1.1 + lenFactor * 0.16
      : hs === 'Textured Wavy Bob' || hs === 'Blunt Chin-Length Bob' || hs === 'ZEPETO Tassel Layered Bob'
      ? 1.01 + lenFactor * 0.1
      : hs === 'Curtain Mullet / Mod' || hs === 'Bro Flow / Medium Surfer Sweep'
      ? 0.9 + lenFactor * 0.14
      : 0.96 + lenFactor * 0.14;

  const isCurvedBob =
    hs === 'Textured Wavy Bob' ||
    hs === 'Blunt Chin-Length Bob' ||
    hs === 'ZEPETO Tassel Layered Bob' ||
    hs === 'French Pixie Crop' ||
    hs === 'Two-Block Korean Cut' ||
    hs === 'ZEPETO Fluffy Shadow Perm' ||
    hs === 'ZEPETO K-Idol Comma Hair' ||
    (hs === 'K-Pop Curtain Fringe' && lenFactor < 0.65);

  const hairGrad = ctx.createLinearGradient(cx, crownY, cx, dropY);
  hairGrad.addColorStop(0, shadeHexColor(hairColor, 14));
  hairGrad.addColorStop(0.28, shadeHexColor(hairColor, 4));
  hairGrad.addColorStop(0.72, hairColor);
  hairGrad.addColorStop(1, shadeHexColor(hairColor, -26));
  ctx.fillStyle = hairGrad;

  const isTasselBob = hs === 'ZEPETO Tassel Layered Bob' || hs === 'Blunt Chin-Length Bob';

  ctx.beginPath();
  if (isProfile) {
    ctx.moveTo(cx - headW * 0.06, crownY);
    ctx.bezierCurveTo(
      cx + halfW * 1.18,
      crownY,
      cx + halfW * 1.24,
      cyMid(topY, botY),
      cx + halfW * (isCurvedBob ? 0.88 : 0.98 + lenFactor * 0.2) + swayX,
      dropY,
    );
    ctx.quadraticCurveTo(
      cx + halfW * 0.44 + swayX * 0.6,
      dropY + headH * 0.032,
      cx + headW * 0.12 + swayX * 0.3,
      dropY - headH * (isTasselBob ? 0.02 : 0.05),
    );
    ctx.lineTo(cx + headW * 0.04, cyMid(topY, botY) - headH * 0.04);
    ctx.closePath();
  } else {
    const leftSideW =
      hs === 'Hollywood S-Wave Glamour' || hs === 'ZEPETO Chic Sleek Side-Tuck' ? flareWidth * 0.86 : flareWidth;
    const rightSideW =
      hs === 'Hollywood S-Wave Glamour' || hs === 'ZEPETO Chic Sleek Side-Tuck' ? flareWidth * 1.12 : flareWidth;
    const tipEndXRight = cx + halfW * (isCurvedBob ? rightSideW * 0.88 : rightSideW) + swayX;
    const tipEndXLeft = cx - halfW * (isCurvedBob ? leftSideW * 0.88 : leftSideW) + swayX;

    ctx.moveTo(cx, crownY);
    if (isJellyWave) {
      // Undulating S-wave outer contour for ZEPETO Jelly Hippie Perm
      const waveSegs = 4;
      for (let w = 1; w <= waveSegs; w++) {
        const wt = w / waveSegs;
        const wy = crownY + (dropY - crownY) * wt;
        const wx = cx + halfW * (0.9 + Math.sin(wt * Math.PI * 2.4) * 0.16 + wt * 0.18) + swayX * wt;
        ctx.quadraticCurveTo(wx + halfW * 0.14, wy - headH * 0.06, wx, wy);
      }
      ctx.quadraticCurveTo(cx + swayX * 0.5, dropY + headH * 0.05, tipEndXLeft, dropY);
      for (let w = waveSegs - 1; w >= 0; w--) {
        const wt = w / waveSegs;
        const wy = crownY + (dropY - crownY) * wt;
        const wx = cx - halfW * (0.9 + Math.sin(wt * Math.PI * 2.4) * 0.16 + wt * 0.18) + swayX * wt;
        ctx.quadraticCurveTo(wx - halfW * 0.14, wy + headH * 0.05, w === 0 ? cx : wx, w === 0 ? crownY : wy);
      }
    } else {
      ctx.bezierCurveTo(
        cx + halfW * 1.14,
        crownY,
        cx + halfW * (isCurvedBob ? 1.18 : isWolfLayer ? 1.24 : hs === 'Curtain Mullet / Mod' ? 0.98 : 1.18),
        botY - headH * (isCurvedBob ? 0.18 : 0.12),
        tipEndXRight + (isWolfLayer ? headW * 0.08 : 0),
        dropY,
      );
      if (isTasselBob) {
        // Textured separated tassel bob hem notches (matching ZEPETO tassel bob silhouette)
        const notchCount = 8;
        for (let n = notchCount - 1; n >= 1; n--) {
          const nt = n / notchCount;
          const nx = tipEndXLeft + (tipEndXRight - tipEndXLeft) * nt;
          const ny = dropY + (n % 2 === 0 ? headH * 0.025 : -headH * 0.022);
          ctx.lineTo(nx, ny);
        }
        ctx.lineTo(tipEndXLeft, dropY);
      } else if (
        hs === 'Feathered Beach Waves' ||
        hs === 'Textured Wavy Bob' ||
        isWolfLayer ||
        hs === 'Hollywood S-Wave Glamour' ||
        hs === 'ZEPETO Ribbon Half-Up Waves'
      ) {
        ctx.bezierCurveTo(
          cx + halfW * 0.45 + swayX * 0.6,
          dropY + headH * 0.048,
          cx - halfW * 0.45 + swayX * 0.4,
          dropY - headH * 0.015,
          tipEndXLeft - (isWolfLayer ? headW * 0.08 : 0),
          dropY,
        );
      } else {
        ctx.quadraticCurveTo(
          cx + swayX * 0.5,
          dropY + headH * 0.034,
          tipEndXLeft,
          dropY,
        );
      }
      ctx.bezierCurveTo(
        cx - halfW * (isCurvedBob ? 1.18 : isWolfLayer ? 1.24 : hs === 'Curtain Mullet / Mod' ? 0.98 : 1.18),
        botY - headH * (isCurvedBob ? 0.18 : 0.12),
        cx - halfW * 1.14,
        crownY,
        cx,
        crownY,
      );
    }
    ctx.closePath();
  }
  ctx.fill();
  strokeHairSilhouette(1.0);

  // Flared two-tier layered wolf/butterfly shoulder wings
  if (isWolfLayer && !isProfile) {
    [-1, 1].forEach((dir) => {
      if (isThreeQuarter && dir === -1) return;
      const wingY = botY + headH * 0.04;
      ctx.fillStyle = shadeHexColor(hairColor, -12);
      ctx.beginPath();
      ctx.moveTo(cx + dir * halfW * 0.72, botY - headH * 0.16);
      ctx.quadraticCurveTo(
        cx + dir * halfW * 1.18,
        wingY - headH * 0.02,
        cx + dir * halfW * (flareWidth + 0.16) + swayX * 0.7,
        wingY + headH * 0.12,
      );
      ctx.quadraticCurveTo(
        cx + dir * halfW * 0.92,
        wingY + headH * 0.06,
        cx + dir * halfW * 0.65,
        botY - headH * 0.04,
      );
      ctx.closePath();
      ctx.fill();
    });
  }

  // Half-Up Claw Clip Twist or ZEPETO Ribbon Half-Up Waves accent on back/side
  if (hs === 'Half-Up Claw Clip Twist') {
    const clipX = isProfile ? cx + headW * 0.46 : isThreeQuarter ? cx + headW * 0.34 : cx;
    const clipY = cyMid(topY, botY) - headH * 0.02;
    ctx.fillStyle = shadeHexColor(hairColor, -20);
    ctx.beginPath();
    ctx.ellipse(clipX, clipY, headW * 0.14, headH * 0.11, 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (hs === 'ZEPETO Ribbon Half-Up Waves') {
    const bowX = isProfile ? cx + headW * 0.44 : isThreeQuarter ? cx + headW * 0.32 : cx;
    const bowY = crownY + headH * 0.2;
    drawHairRibbonBow(ctx, bowX, bowY, headW * 0.16, hairColor, appearance.topAccentColor || '#e11d48');
  }

  const backStrands: { x1: number; y1: number; cx: number; cy: number; x2: number; y2: number; w?: number; light?: boolean }[] = [];
  const isZepetoBack = style === 'zepeto';
  const count = isProfile ? (isZepetoBack ? 18 : 9) : isZepetoBack ? 32 : 16;
  for (let i = 0; i < count; i++) {
    const ratio = isProfile ? 0.16 + (i / Math.max(1, count - 1)) * 0.8 : (i / (count - 1)) * 1.84 - 0.92;
    const sx = cx + ratio * halfW * 0.92;
    const tipCurve = isCurvedBob ? 0.84 : 0.94;
    const ex = cx + ratio * halfW * flareWidth * tipCurve + swayX * 0.85;
    backStrands.push({
      x1: sx,
      y1: crownY + headH * 0.15,
      cx: (sx + ex) * 0.5 + ratio * halfW * (isCurvedBob ? 0.12 : isJellyWave ? 0.22 : 0.06),
      cy: cyMid(crownY + headH * 0.18, dropY),
      x2: ex,
      y2: dropY - headH * (isZepetoBack ? 0.012 : 0.02),
      w: isZepetoBack ? Math.max(0.75, headW * 0.0085) : i % 2 === 0 ? 1.1 : 1.3,
      light: i % 2 === 0,
    });
  }
  drawHairStrandFlow(ctx, hairColor, backStrands);

  // Subtle horizontal silk sheen across mid-shaft of bobs & straight/wavy cascades
  if ((isZepetoBack || style === 'manhwa' || style === 'manhua' || style === 'disney') && hairCurl < 68) {
    drawStyleHairShine(
      ctx,
      cx + (isProfile ? headW * 0.28 : swayX * 0.35),
      cyMid(botY - headH * 0.18, dropY),
      halfW * (isProfile ? 0.42 : 0.88),
      headH * 0.045,
      hairColor,
      headW,
      style === 'manhwa' || style === 'manhua' || style === 'disney' ? style : 'zepeto',
    );
  }
  ctx.restore();
}

export function drawHairFront(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  browY: number,
  headW: number,
  headH: number,
  malarW: number,
  hairColor: string,
  appearance: AvatarAppearance,
  swayX: number,
  isThreeQuarter = false,
  viewMode: 'front' | 'threeQuarter' | 'profile' = isThreeQuarter ? 'threeQuarter' : 'front',
  skinHex = '#d8a684',
  pitchShiftY = 0,
  yawShiftX = 0,
  jawW = malarW * 0.72,
  hairCurl = 20,
  style: DrawingStyle = 'zepeto',
) {
  ctx.save();
  const isZepeto = style === 'zepeto';
  const styleSpec = getDrawingStyleSpec(style);
  const hs = appearance.hairstyle;
  const lenFactor = appearance.hairLength / 100;
  const volFactor = Math.max(1.015, 0.94 + (appearance.hairVolume / 100) * 0.24);
  const bangFactor = appearance.hairBangs / 100;
  const isProfile = viewMode === 'profile';

  const crownY = topY - headH * 0.056 * volFactor + Math.min(0, pitchShiftY * 0.28);
  const hairlineY = topY + headH * 0.148 + pitchShiftY * 0.85;
  const maxCranialHalf = Math.max(headW * 0.535, malarW * 0.515) * volFactor;
  const halfW = maxCranialHalf;
  const hairCx = cx + (viewMode === 'front' ? yawShiftX * 0.35 : 0);

  const isTailoredFade =
    hs === 'Classic Side Part / Fade' ||
    hs === 'Executive Comb-Over / Hard Part' ||
    hs === 'Side-Swept Gentleman Sweep' ||
    hs === 'Classic Businessman Taper' ||
    hs === 'Ivy League Crew Cut' ||
    hs === 'Caesar Cut (Micro Fringe)' ||
    hs === 'French Crop (Textured)' ||
    hs === 'Spiky Textured Crop' ||
    hs === 'Textured Quiff / Taper' ||
    hs === 'Modern Pompadour' ||
    hs === 'Faux Hawk / Burst Fade' ||
    hs === 'Messy Fringe / Edgar Taper' ||
    hs === 'Slicked Back Undercut' ||
    hs === 'Flat Top Hi-Top Fade' ||
    hs === 'Man Bun / Top Knot Undercut' ||
    hs === 'ZEPETO Soft Down-Perm Crop';

  const isMensCut =
    isTailoredFade ||
    hs === 'Two-Block Korean Cut' ||
    hs === 'Curtain Mullet / Mod' ||
    hs === 'Bro Flow / Medium Surfer Sweep' ||
    hs === '360 Waves / Low Taper' ||
    hs === 'Buzzcut / Shaved' ||
    hs === 'ZEPETO K-Idol Comma Hair' ||
    hs === 'ZEPETO Fluffy Shadow Perm' ||
    hs === 'ZEPETO Messy Mullet Shag';

  const isMasc = appearance.gender === 'Masculine' || appearance.gender === 'Non-Binary Sharp' || isMensCut;

  const strokeFrontHair = (widthMult = 1.0) => {
    if (styleSpec.hairOutlineAlpha <= 0.15) return;
    ctx.save();
    ctx.strokeStyle = styleSpec.hairOutlineColor(hairColor);
    ctx.globalAlpha = styleSpec.hairOutlineAlpha;
    ctx.lineWidth = Math.max(0.85, styleSpec.hairOutlineWidth * widthMult);
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  };

  // Guaranteed Full-Cranial Base Cap Helpers (zero bare scalp gaps on crown, temples, or occiput)
  const traceFrontFullScalpCap = (tightCrown = false) => {
    const capTopY = tightCrown ? topY - headH * 0.016 : crownY;
    const templeOuterW = Math.max(headW * 0.518, malarW * 0.49);
    const upperRimW = tightCrown ? Math.max(headW * 0.525, malarW * 0.5) : Math.max(headW * 0.55, halfW * 1.05);
    const mPeak = isMasc && !hs.startsWith('Caesar') ? headH * 0.016 : 0;
    ctx.beginPath();
    ctx.moveTo(cx - templeOuterW, browY + headH * 0.028);
    ctx.bezierCurveTo(
      cx - upperRimW,
      topY + headH * 0.11,
      cx - Math.max(headW * 0.42, upperRimW * 0.78),
      capTopY,
      hairCx,
      capTopY,
    );
    ctx.bezierCurveTo(
      cx + Math.max(headW * 0.42, upperRimW * 0.78),
      capTopY,
      cx + upperRimW,
      topY + headH * 0.11,
      cx + templeOuterW,
      browY + headH * 0.028,
    );
    ctx.lineTo(cx + headW * 0.468, hairlineY + headH * 0.042);
    ctx.quadraticCurveTo(hairCx + headW * 0.22, hairlineY - headH * 0.01 - mPeak, hairCx, hairlineY + headH * 0.005);
    ctx.quadraticCurveTo(hairCx - headW * 0.22, hairlineY - headH * 0.01 - mPeak, cx - headW * 0.468, hairlineY + headH * 0.042);
    ctx.closePath();
  };

  const traceThreeQFullScalpCap = (tightCrown = false) => {
    const capTopY = tightCrown ? topY - headH * 0.016 : crownY;
    const occReach = tightCrown ? Math.max(headW * 0.52, halfW * 0.99) : Math.max(headW * 0.538, halfW * 1.07);
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.375, hairlineY + headH * 0.018);
    ctx.bezierCurveTo(
      cx - headW * 0.415,
      topY + headH * 0.09,
      cx - headW * 0.22,
      capTopY,
      cx,
      capTopY,
    );
    ctx.bezierCurveTo(
      cx + headW * 0.44,
      capTopY - headH * 0.01,
      cx + occReach,
      topY + headH * 0.14,
      cx + occReach,
      browY + headH * 0.16,
    );
    ctx.quadraticCurveTo(cx + headW * 0.48, browY + headH * 0.29, cx + headW * 0.34, browY + headH * 0.06);
    ctx.quadraticCurveTo(cx + headW * 0.25, hairlineY + headH * 0.04, cx + headW * 0.04 + yawShiftX * 0.2, hairlineY);
    ctx.quadraticCurveTo(cx - headW * 0.18, hairlineY - headH * 0.014, cx - headW * 0.375, hairlineY + headH * 0.018);
    ctx.closePath();
  };

  const traceFullProfileScalpCap = (tightCrown = false) => {
    const capTopY = tightCrown ? topY - headH * 0.016 : crownY;
    ctx.beginPath();
    ctx.moveTo(cx - headW * 0.468, hairlineY + headH * 0.018);
    ctx.bezierCurveTo(
      cx - headW * 0.48,
      capTopY - headH * 0.005,
      cx + headW * 0.45,
      capTopY - headH * 0.03,
      cx + headW * 0.558,
      browY + headH * 0.04,
    );
    ctx.quadraticCurveTo(cx + headW * 0.56, browY + headH * 0.28, cx + headW * 0.35, browY + headH * 0.38);
    ctx.quadraticCurveTo(cx + headW * 0.18, browY + headH * 0.27, cx + headW * 0.15, browY + headH * 0.07);
    ctx.bezierCurveTo(cx + headW * 0.15, browY - headH * 0.04, cx + headW * 0.0, browY - headH * 0.04, cx - headW * 0.02, browY + headH * 0.04);
    ctx.quadraticCurveTo(cx - headW * 0.08, hairlineY + headH * 0.08, cx - headW * 0.26, hairlineY + headH * 0.01);
    ctx.quadraticCurveTo(cx - headW * 0.38, hairlineY - headH * 0.005, cx - headW * 0.468, hairlineY + headH * 0.018);
    ctx.closePath();
  };

  const drawFullCranialCap = (tightCrown = false, alpha = 1) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    if (isProfile) {
      traceFullProfileScalpCap(tightCrown);
    } else if (isThreeQuarter) {
      traceThreeQFullScalpCap(tightCrown);
    } else {
      traceFrontFullScalpCap(tightCrown);
    }
    ctx.fill();
    if (alpha > 0.9) strokeFrontHair(0.85);
    ctx.restore();
  };

  // Sideburn / temporal hair taper helper
  const drawSideburns = (side: -1 | 1, sx: number) => {
    const sbDrop = isMasc ? browY + headH * 0.145 : browY + headH * 0.075;
    ctx.save();
    const sbGrad = ctx.createLinearGradient(sx, hairlineY + headH * 0.05, sx, sbDrop);
    sbGrad.addColorStop(0, hairColor);
    sbGrad.addColorStop(0.75, shadeHexColor(hairColor, -8));
    sbGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sbGrad;
    ctx.beginPath();
    ctx.moveTo(sx - side * headW * 0.03, hairlineY + headH * 0.04);
    ctx.quadraticCurveTo(sx + side * headW * 0.015, (hairlineY + sbDrop) * 0.55, sx - side * headW * 0.008, sbDrop);
    ctx.lineTo(sx - side * headW * 0.042, sbDrop - headH * 0.02);
    ctx.quadraticCurveTo(sx - side * headW * 0.035, hairlineY + headH * 0.1, sx - side * headW * 0.03, hairlineY + headH * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  if (hs === 'Buzzcut / Shaved' || hs === '360 Waves / Low Taper') {
    const buzzGrad = ctx.createLinearGradient(hairCx, topY, hairCx, browY);
    buzzGrad.addColorStop(0, shadeHexColor(hairColor, 6));
    buzzGrad.addColorStop(1, shadeHexColor(hairColor, -12));
    ctx.fillStyle = buzzGrad;
    drawFullCranialCap(true, hs === '360 Waves / Low Taper' ? 0.94 : 0.86);

    if (hs === '360 Waves / Low Taper') {
      ctx.strokeStyle = shadeHexColor(hairColor, -22);
      ctx.lineWidth = 1.15;
      ctx.globalAlpha = 0.58;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(hairCx, hairlineY + headH * 0.02, headW * (0.1 + i * 0.068), Math.PI * 1.14, Math.PI * 1.86);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  // Cornrows / Stitch Braids geometric scalp cap
  if (hs === 'Cornrows / Stitch Braids') {
    const rows = isProfile ? 6 : 7;
    ctx.fillStyle = shadeHexColor(hairColor, -18);
    drawFullCranialCap(true, 0.92);
    for (let i = 0; i < rows; i++) {
      const ratio = isProfile ? i / (rows - 1) - 0.38 : i / (rows - 1) - 0.5;
      const rx = hairCx + ratio * headW * 0.78;
      ctx.strokeStyle = shadeHexColor(skinHex, -8);
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(rx + 3, hairlineY + headH * 0.02);
      ctx.quadraticCurveTo(rx + 2, crownY + headH * 0.03, hairCx + ratio * headW * 0.56 + 3, crownY + headH * 0.06);
      ctx.stroke();
      ctx.globalAlpha = 1;

      drawChevronBraid(
        ctx,
        rx,
        hairlineY + headH * 0.02,
        hairCx + ratio * headW * 0.56,
        crownY + headH * 0.05,
        headW * 0.072,
        i % 2 === 0 ? hairColor : shadeHexColor(hairColor, -14),
        6,
      );
    }
    ctx.restore();
    return;
  }

  const capGrad = ctx.createLinearGradient(hairCx, crownY, hairCx, hairlineY + headH * 0.26);
  capGrad.addColorStop(0, shadeHexColor(hairColor, 14));
  capGrad.addColorStop(0.55, hairColor);
  capGrad.addColorStop(1, shadeHexColor(hairColor, -16));
  ctx.fillStyle = capGrad;

  // Distinct Structural Crown Geometry
  if (hs === 'Flat Top Hi-Top Fade') {
    drawFullCranialCap(true, 0.92);
    const flatTopY = crownY - headH * (0.13 * volFactor);
    const leftEdgeX = isProfile ? cx - headW * 0.46 : hairCx - headW * (isThreeQuarter ? 0.39 : 0.46);
    const rightEdgeX = isProfile ? cx + headW * 0.47 : hairCx + headW * (isThreeQuarter ? 0.49 : 0.46);
    ctx.beginPath();
    ctx.moveTo(leftEdgeX, hairlineY + headH * 0.01);
    ctx.lineTo(leftEdgeX - headW * 0.02, flatTopY);
    ctx.lineTo(rightEdgeX + headW * 0.02, flatTopY);
    ctx.lineTo(rightEdgeX, hairlineY + headH * 0.04);
    ctx.quadraticCurveTo(hairCx, hairlineY - headH * 0.01, leftEdgeX, hairlineY + headH * 0.01);
    ctx.closePath();
    ctx.fill();
    strokeFrontHair(0.95);
    const hiTopCoils: { x: number; y: number; r: number }[] = [];
    for (let k = 0; k <= 8; k++) {
      const rx = leftEdgeX + ((rightEdgeX - leftEdgeX) * k) / 8;
      hiTopCoils.push({ x: rx, y: flatTopY + headH * 0.015, r: headW * 0.058 });
    }
    drawCoilClusters(ctx, hiTopCoils, hairColor);
  } else if (hs === 'Faux Hawk / Burst Fade') {
    drawFullCranialCap(true, 0.88);
    const ridgeY = crownY - headH * (0.11 * volFactor);
    ctx.beginPath();
    if (isProfile) {
      ctx.moveTo(cx - headW * 0.46, hairlineY + headH * 0.015);
      ctx.quadraticCurveTo(cx - headW * 0.24, ridgeY - headH * 0.04, cx + headW * 0.48, ridgeY + headH * 0.06);
      ctx.lineTo(cx + headW * 0.48, browY + headH * 0.06);
      ctx.quadraticCurveTo(cx - headW * 0.1, hairlineY + headH * 0.02, cx - headW * 0.46, hairlineY + headH * 0.015);
    } else {
      ctx.moveTo(hairCx - headW * 0.42, hairlineY + headH * 0.02);
      ctx.lineTo(hairCx - headW * 0.2, ridgeY + headH * 0.04);
      ctx.lineTo(hairCx, ridgeY - headH * 0.03);
      ctx.lineTo(hairCx + headW * 0.2, ridgeY + headH * 0.04);
      ctx.lineTo(hairCx + headW * 0.42, hairlineY + headH * 0.02);
      ctx.quadraticCurveTo(hairCx, hairlineY - headH * 0.01, hairCx - headW * 0.42, hairlineY + headH * 0.02);
    }
    ctx.closePath();
    ctx.fill();
    strokeFrontHair(0.95);
  } else if (
    hs === 'Modern Pompadour' ||
    hs === 'Textured Quiff / Taper' ||
    hs === 'Ivy League Crew Cut' ||
    hs === 'Spiky Textured Crop' ||
    style === 'nickelodeon'
  ) {
    drawFullCranialCap(true, 0.94);
    const heightBoost =
      hs === 'Modern Pompadour'
        ? 0.12
        : hs === 'Textured Quiff / Taper'
        ? 0.085
        : hs === 'Spiky Textured Crop'
        ? 0.09
        : style === 'nickelodeon'
        ? 0.07
        : 0.045;
    const pompY = crownY - headH * (heightBoost * volFactor);
    ctx.beginPath();
    if (isProfile) {
      ctx.moveTo(cx - headW * 0.465, hairlineY + headH * 0.018);
      ctx.bezierCurveTo(cx - headW * 0.52, pompY, cx + headW * 0.4, pompY - headH * 0.02, cx + headW * 0.52, browY - headH * 0.01);
      ctx.quadraticCurveTo(cx + headW * 0.16, browY - headH * 0.04, cx - headW * 0.08, hairlineY + headH * 0.02);
      ctx.quadraticCurveTo(cx - headW * 0.3, hairlineY - headH * 0.01, cx - headW * 0.465, hairlineY + headH * 0.018);
    } else if (hs === 'Spiky Textured Crop' || (style === 'nickelodeon' && isMasc)) {
      const spikeCount = 7;
      ctx.moveTo(hairCx - headW * (isThreeQuarter ? 0.39 : 0.46), hairlineY + headH * 0.02);
      for (let s = 0; s < spikeCount; s++) {
        const st = s / (spikeCount - 1);
        const sx = hairCx - headW * 0.4 + st * headW * 0.82;
        const tipOffset = s % 2 === 0 ? -headH * 0.028 : headH * 0.012;
        ctx.lineTo(sx, pompY + tipOffset);
      }
      ctx.lineTo(hairCx + headW * (isThreeQuarter ? 0.48 : 0.46), hairlineY + headH * 0.04);
      ctx.quadraticCurveTo(hairCx, hairlineY - headH * 0.015, hairCx - headW * (isThreeQuarter ? 0.39 : 0.46), hairlineY + headH * 0.02);
    } else {
      ctx.moveTo(hairCx - headW * (isThreeQuarter ? 0.39 : 0.47), hairlineY + headH * 0.02);
      ctx.bezierCurveTo(
        hairCx - headW * (isThreeQuarter ? 0.43 : 0.49),
        pompY,
        hairCx + headW * (isThreeQuarter ? 0.52 : 0.49),
        pompY - headH * 0.025,
        hairCx + headW * (isThreeQuarter ? 0.51 : 0.47),
        hairlineY + headH * 0.05,
      );
      ctx.quadraticCurveTo(
        hairCx + headW * 0.18,
        hairlineY - headH * 0.025,
        hairCx - headW * (isThreeQuarter ? 0.39 : 0.47),
        hairlineY + headH * 0.02,
      );
    }
    ctx.closePath();
    ctx.fill();
    strokeFrontHair(0.9);
  } else {
    drawFullCranialCap(false, 1);
  }

  // Coily / Curly Crown Halo Texture
  const isFrontCoilStyle =
    hs === 'Voluminous Curls / Afro' ||
    hs === 'Tapered Afro Fade' ||
    hs === 'Botticelli Spring Ringlets' ||
    hs === 'Shoulder-Length Loose Curls' ||
    (hairCurl >= 72 &&
      !isTailoredFade &&
      hs !== 'Goddess Box Braids' &&
      hs !== 'Two-Strand Twists / Locs' &&
      hs !== 'Twin Afro Puffs');

  if (isFrontCoilStyle) {
    const isTaperCrown = hs === 'Tapered Afro Fade';
    const crownPts: { x: number; y: number; r: number }[] = [];
    const arcCount = isProfile ? 9 : 13;
    const archH = headH * (isTaperCrown ? 0.22 : 0.28) * volFactor;
    const archW = halfW * (isTaperCrown ? 0.88 : 1.02);
    for (let i = 0; i < arcCount; i++) {
      const t = i / (arcCount - 1);
      const ang = isProfile ? Math.PI * (0.95 + t * 0.72) : Math.PI * (1.02 + t * 0.96);
      const jitter = ((i % 3) - 1) * 0.035;
      crownPts.push({
        x: hairCx + Math.cos(ang) * archW * (0.95 + jitter),
        y: crownY + archH * 0.88 + Math.sin(ang) * archH * (0.98 + jitter),
        r: headW * (isTaperCrown ? 0.1 : 0.13) * volFactor * (i % 2 === 0 ? 1.06 : 0.9),
      });
    }
    drawCoilClusters(ctx, crownPts, hairColor);
  }

  // Style-aware Crown Specular Sheen Halo
  if (!isProfile && hs !== 'Flat Top Hi-Top Fade' && !isFrontCoilStyle) {
    drawStyleHairShine(
      ctx,
      hairCx + (isThreeQuarter ? headW * 0.06 : 0),
      crownY + headH * 0.095,
      headW * (isThreeQuarter ? 0.32 : 0.42),
      headH * 0.065,
      hairColor,
      headW,
      style,
    );
  }

  // Crown Milkmaid Braids Halo Coronet across upper crown
  if (hs === 'Crown Milkmaid Braids' && !isProfile) {
    drawChevronBraid(
      ctx,
      hairCx - headW * 0.43,
      hairlineY + headH * 0.01,
      hairCx + headW * 0.43,
      hairlineY + headH * 0.01,
      headW * 0.115,
      hairColor,
      9,
    );
  }

  // Sideburns
  if (isProfile) {
    drawSideburns(1, cx + headW * 0.015);
  } else if (isThreeQuarter) {
    drawSideburns(1, cx + headW * 0.35);
  } else {
    drawSideburns(-1, cx - headW * 0.44);
    drawSideburns(1, cx + headW * 0.44);
  }

  // Tapered Skin-Fade temple shading on Men's Fades & Undercuts
  if (isTailoredFade && !isProfile) {
    const dirs = isThreeQuarter ? [1] : [-1, 1];
    dirs.forEach((dir) => {
      const fadeGrad = ctx.createLinearGradient(
        cx + dir * headW * 0.43,
        hairlineY + headH * 0.03,
        cx + dir * headW * 0.47,
        browY + headH * 0.07,
      );
      fadeGrad.addColorStop(0, hairColor);
      fadeGrad.addColorStop(0.65, shadeHexColor(hairColor, 10));
      fadeGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = fadeGrad;
      ctx.fillRect(
        cx + dir * headW * (dir === 1 ? 0.38 : 0.48),
        hairlineY + headH * 0.02,
        headW * 0.1,
        browY - hairlineY + headH * 0.06,
      );
      ctx.restore();
    });
  }

  // Natural Scalp Parting Line
  if (
    hs === 'Classic Side Part / Fade' ||
    hs === 'Executive Comb-Over / Hard Part' ||
    hs === 'Side-Swept Gentleman Sweep' ||
    hs === 'Classic Businessman Taper' ||
    hs === 'Hollywood S-Wave Glamour' ||
    hs === 'Sleek Long Straight' ||
    hs === 'Hime Cut (Princess)' ||
    hs === 'K-Pop Curtain Fringe' ||
    hs === 'Layered Butterfly Cut' ||
    hs === 'Long Curtained Lob' ||
    hs === 'Sleek Low Ponytail' ||
    hs === 'Two-Block Korean Cut' ||
    hs === 'ZEPETO See-Through Bangs Long' ||
    hs === 'ZEPETO Tassel Layered Bob' ||
    hs === 'ZEPETO Chic Sleek Side-Tuck' ||
    hs === 'ZEPETO K-Idol Comma Hair' ||
    hs === 'ZEPETO Soft Down-Perm Crop' ||
    hs === 'ZEPETO Air-Bangs Wolf Cut'
  ) {
    if (!isProfile) {
      const isSidePart =
        hs === 'Classic Side Part / Fade' ||
        hs === 'Executive Comb-Over / Hard Part' ||
        hs === 'Side-Swept Gentleman Sweep' ||
        hs === 'Classic Businessman Taper' ||
        hs === 'Hollywood S-Wave Glamour' ||
        hs === 'ZEPETO Chic Sleek Side-Tuck' ||
        hs === 'ZEPETO K-Idol Comma Hair';
      const partX = isSidePart ? cx - headW * 0.17 : cx;
      ctx.save();
      ctx.strokeStyle = shadeHexColor(skinHex, -4);
      ctx.globalAlpha = hs === 'Executive Comb-Over / Hard Part' ? 0.8 : 0.55;
      ctx.lineWidth = hs === 'Executive Comb-Over / Hard Part' ? 2.1 : 1.4;
      ctx.beginPath();
      ctx.moveTo(partX, hairlineY + 1);
      ctx.quadraticCurveTo(partX + 2, (hairlineY + crownY) * 0.52, partX + 4, crownY + headH * 0.06);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Soft Baby Hairs along forehead hairline
  ctx.save();
  ctx.strokeStyle = shadeHexColor(hairColor, -10);
  ctx.globalAlpha = isMensCut ? 0.18 : 0.3;
  ctx.lineWidth = 0.7;
  if (!isProfile) {
    for (let i = -3; i <= 3; i++) {
      if (isThreeQuarter && i < -1) continue;
      const hx = cx + i * headW * 0.095;
      ctx.beginPath();
      ctx.moveTo(hx, hairlineY + 1);
      ctx.quadraticCurveTo(hx + i * 1.4, hairlineY + headH * 0.018, hx + i * 2.2, hairlineY + headH * 0.024);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Bangs, Waves & Fringe Architecture (including dedicated ZEPETO bangs!)
  const bangDropY = hairlineY + (browY - hairlineY) * (0.28 + Math.max(0.18, bangFactor) * 0.82);
  const noBangStyle =
    hs === 'Slicked Back Undercut' ||
    hs === 'Modern Pompadour' ||
    hs === 'Low Chignon / Sleek Bun' ||
    hs === 'High Ponytail / Topknot' ||
    hs === 'Sleek Low Ponytail' ||
    hs === 'Man Bun / Top Knot Undercut' ||
    hs === 'Flat Top Hi-Top Fade' ||
    hs === 'Wet-Look Slicked Waves';

  const forceBangStyle =
    hs === 'French Crop (Textured)' ||
    hs === 'Caesar Cut (Micro Fringe)' ||
    hs === 'Messy Fringe / Edgar Taper' ||
    hs === 'Hime Cut (Princess)' ||
    hs === 'Hollywood S-Wave Glamour' ||
    hs === 'Side-Swept Gentleman Sweep' ||
    hs === 'Executive Comb-Over / Hard Part' ||
    hs.startsWith('ZEPETO ');

  if ((bangFactor > 0.08 && !noBangStyle) || forceBangStyle) {
    ctx.fillStyle = hairColor;

    if (hs === 'ZEPETO K-Idol Comma Hair' && !isProfile) {
      // Iconic K-Idol C-comma curved sweeping forelock + opposite temple curtain
      const cStartX = cx - headW * 0.16;
      ctx.save();
      ctx.fillStyle = shadeHexColor(skinHex, -30);
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      ctx.moveTo(cStartX, hairlineY + headH * 0.01);
      ctx.bezierCurveTo(cx + headW * 0.22, hairlineY + headH * 0.02, cx + headW * 0.24, browY - headH * 0.01, cx - headW * 0.02, browY + headH * 0.02);
      ctx.quadraticCurveTo(cx + headW * 0.08, hairlineY + headH * 0.06, cStartX, hairlineY + headH * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Big sculptural C-comma sweep across right forehead
      const commaGrad = ctx.createLinearGradient(cStartX, hairlineY, cx + headW * 0.12, browY);
      commaGrad.addColorStop(0, shadeHexColor(hairColor, 10));
      commaGrad.addColorStop(0.55, hairColor);
      commaGrad.addColorStop(1, shadeHexColor(hairColor, -18));
      ctx.fillStyle = commaGrad;
      ctx.beginPath();
      ctx.moveTo(cStartX, hairlineY - headH * 0.01);
      ctx.bezierCurveTo(cx + headW * 0.26, hairlineY - headH * 0.02, cx + headW * 0.3, browY - headH * 0.015, cx - headW * 0.03, browY + headH * 0.018);
      ctx.bezierCurveTo(cx + headW * 0.12, browY - headH * 0.035, cx + headW * 0.1, hairlineY + headH * 0.045, cStartX, hairlineY + headH * 0.03);
      ctx.closePath();
      ctx.fill();
      strokeFrontHair(0.8);

      // Left temple sweep
      ctx.beginPath();
      ctx.moveTo(cStartX, hairlineY - headH * 0.01);
      ctx.quadraticCurveTo(cx - headW * 0.34, hairlineY + headH * 0.02, cx - headW * 0.45, browY + headH * 0.04);
      ctx.quadraticCurveTo(cx - headW * 0.32, hairlineY + headH * 0.06, cStartX, hairlineY + headH * 0.025);
      ctx.closePath();
      ctx.fill();
    } else if (hs === 'ZEPETO Fluffy Shadow Perm' && !isProfile) {
      // Soft overlapping rounded S-tufts draping smoothly across brow
      const tuftCount = 8;
      const startX = cx - headW * (isThreeQuarter ? 0.26 : 0.38);
      const endX = cx + headW * 0.38;
      for (let t = 0; t < tuftCount; t++) {
        const u = t / (tuftCount - 1);
        const tx = startX + (endX - startX) * u;
        const drop = browY - headH * (t % 2 === 0 ? 0.015 : 0.002);
        const tuftG = ctx.createLinearGradient(tx, hairlineY, tx, drop);
        tuftG.addColorStop(0, shadeHexColor(hairColor, t % 2 === 0 ? 12 : 4));
        tuftG.addColorStop(1, shadeHexColor(hairColor, -14));
        ctx.fillStyle = tuftG;
        ctx.beginPath();
        ctx.moveTo(tx - headW * 0.068, hairlineY);
        ctx.quadraticCurveTo(tx + (t % 2 === 0 ? 1 : -1) * headW * 0.045 + swayX * 0.15, (hairlineY + drop) * 0.56, tx + (t % 2 === 0 ? -1 : 1) * headW * 0.02 + swayX * 0.2, drop);
        ctx.quadraticCurveTo(tx + headW * 0.055, (hairlineY + drop) * 0.55, tx + headW * 0.068, hairlineY);
        ctx.closePath();
        ctx.fill();
        strokeFrontHair(0.65);
      }
    } else if (
      (hs === 'ZEPETO See-Through Bangs Long' ||
        hs === 'ZEPETO Air-Bangs Wolf Cut' ||
        hs === 'ZEPETO Wispy Messy Bun' ||
        hs === 'ZEPETO Fluffy Space Loops' ||
        hs === 'ZEPETO Ribbon Half-Up Waves' ||
        hs === 'ZEPETO Messy Mullet Shag') &&
      !isProfile
    ) {
      // Iconic sparse K-style ZEPETO see-through air bangs showing soft forehead skin peeks between fine tapered wisps
      const wispCount = hs === 'ZEPETO Fluffy Space Loops' || hs === 'ZEPETO Wispy Messy Bun' ? 7 : 9;
      const spanW = headW * (isThreeQuarter ? 0.54 : 0.66);
      const startX = cx - spanW * (isThreeQuarter ? 0.42 : 0.5);
      for (let w = 0; w < wispCount; w++) {
        const t = w / Math.max(1, wispCount - 1);
        const wx = startX + spanW * t;
        const arch = Math.cos((t - 0.5) * Math.PI) * headH * 0.015;
        const wTipY = browY - headH * 0.008 - arch + ((w % 2) * headH * 0.014);
        const wGrad = ctx.createLinearGradient(wx, hairlineY, wx, wTipY);
        wGrad.addColorStop(0, shadeHexColor(hairColor, w % 2 === 0 ? 14 : 4));
        wGrad.addColorStop(0.65, hairColor);
        wGrad.addColorStop(1, shadeHexColor(hairColor, -14));
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.moveTo(wx - headW * 0.025, hairlineY);
        ctx.quadraticCurveTo(wx + swayX * 0.15, (hairlineY + wTipY) * 0.55, wx + swayX * 0.25, wTipY);
        ctx.quadraticCurveTo(wx + headW * 0.016, (hairlineY + wTipY) * 0.55, wx + headW * 0.025, hairlineY);
        ctx.closePath();
        ctx.fill();
      }
      if (isZepeto || style === 'manhwa') {
        drawStyleHairShine(
          ctx,
          cx + (isThreeQuarter ? headW * 0.05 : 0),
          hairlineY + (browY - hairlineY) * 0.45,
          headW * 0.28,
          Math.max(2.5, (browY - hairlineY) * 0.16),
          hairColor,
          headW,
          style === 'manhwa' ? 'manhwa' : 'zepeto',
        );
      }
    } else if (hs === 'ZEPETO Jelly Hippie Perm' && !isProfile) {
      // Curled spiral micro-bangs across forehead
      const curlCount = 7;
      for (let c = 0; c < curlCount; c++) {
        const t = c / (curlCount - 1) - 0.5;
        const bx = cx + t * headW * 0.64;
        const by = hairlineY + (browY - hairlineY) * (0.62 + (c % 2) * 0.16);
        ctx.strokeStyle = hairColor;
        ctx.lineWidth = Math.max(2.4, headW * 0.032);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, hairlineY);
        ctx.bezierCurveTo(bx - headW * 0.05, (hairlineY + by) * 0.5, bx + headW * 0.05, (hairlineY + by) * 0.72, bx + swayX * 0.2, by);
        ctx.stroke();
      }
    } else if (
      hs === 'K-Pop Curtain Fringe' ||
      hs === 'Curtain Mullet / Mod' ||
      hs === 'Layered Butterfly Cut' ||
      hs === 'Long Curtained Lob' ||
      hs === 'Bro Flow / Medium Surfer Sweep' ||
      hs === 'Two-Block Korean Cut' ||
      hs === 'ZEPETO Soft Down-Perm Crop' ||
      hs === 'ZEPETO Chic Sleek Side-Tuck'
    ) {
      const dirs = isProfile ? [-1] : [-1, 1];
      dirs.forEach((dir) => {
        if (isProfile && dir === 1) return;
        const startX = isProfile ? cx - headW * 0.22 : hs === 'ZEPETO Chic Sleek Side-Tuck' ? cx - headW * 0.17 : cx;
        const endX = isProfile ? cx - headW * 0.47 : cx + dir * headW * 0.42 + swayX * 0.4;
        if (isZepeto || style === 'manhwa') {
          ctx.save();
          ctx.fillStyle = shadeHexColor(skinHex, -34);
          ctx.globalAlpha = 0.22;
          ctx.beginPath();
          ctx.moveTo(startX, hairlineY + headH * 0.008);
          ctx.quadraticCurveTo((startX + endX) * 0.5, hairlineY + headH * 0.056, endX, bangDropY + headH * 0.115);
          ctx.quadraticCurveTo((startX + endX) * 0.55, hairlineY + headH * 0.095, startX, hairlineY + headH * 0.028);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = hairColor;
        ctx.beginPath();
        ctx.moveTo(startX, hairlineY - 1);
        ctx.quadraticCurveTo((startX + endX) * 0.5, hairlineY + headH * 0.04, endX, bangDropY + headH * 0.1);
        ctx.quadraticCurveTo((startX + endX) * 0.55, hairlineY + headH * 0.08, startX, hairlineY + 4);
        ctx.closePath();
        ctx.fill();
        strokeFrontHair(0.75);

        drawHairStrandFlow(ctx, hairColor, [
          { x1: startX, y1: hairlineY + 1, cx: (startX + endX) * 0.5, cy: hairlineY + headH * 0.05, x2: endX, y2: bangDropY + headH * 0.09, w: isZepeto ? Math.max(1.25, headW * 0.015) : undefined, light: true },
          { x1: startX, y1: hairlineY + 3, cx: (startX + endX) * 0.52, cy: hairlineY + headH * 0.07, x2: endX * 0.97 + startX * 0.03, y2: bangDropY + headH * 0.07, w: isZepeto ? Math.max(1.2, headW * 0.014) : undefined, light: false },
        ]);
      });
    } else if (hs === 'Hollywood S-Wave Glamour') {
      ctx.beginPath();
      ctx.moveTo(cx - headW * 0.22, hairlineY - headH * 0.01);
      ctx.bezierCurveTo(cx + headW * 0.08, hairlineY - headH * 0.04, cx + headW * 0.36, hairlineY + headH * 0.08, cx + headW * 0.49, browY + headH * 0.12);
      ctx.quadraticCurveTo(cx + headW * 0.26, browY + headH * 0.04, cx - headW * 0.16, hairlineY + headH * 0.03);
      ctx.closePath();
      ctx.fill();
      strokeFrontHair(0.8);
    } else if (
      hs === 'Classic Side Part / Fade' ||
      hs === 'Executive Comb-Over / Hard Part' ||
      hs === 'Side-Swept Gentleman Sweep' ||
      hs === 'Classic Businessman Taper' ||
      hs === 'Textured Quiff / Taper'
    ) {
      const archLift = hs === 'Executive Comb-Over / Hard Part' || hs === 'Side-Swept Gentleman Sweep' ? headH * 0.04 : headH * 0.02;
      ctx.beginPath();
      ctx.moveTo(cx - headW * (isProfile ? 0.44 : 0.26), hairlineY);
      ctx.quadraticCurveTo(cx + headW * 0.06, hairlineY - archLift, cx + headW * 0.42, hairlineY + headH * 0.045);
      ctx.quadraticCurveTo(cx + headW * 0.14, bangDropY * 0.48 + hairlineY * 0.52, cx - headW * (isProfile ? 0.44 : 0.26), hairlineY);
      ctx.closePath();
      ctx.fill();
      strokeFrontHair(0.75);
    } else if (hs === 'Caesar Cut (Micro Fringe)' || hs === 'Messy Fringe / Edgar Taper') {
      const fringeH = hs === 'Caesar Cut (Micro Fringe)' ? (browY - hairlineY) * 0.35 : (browY - hairlineY) * 0.68;
      if (isProfile) {
        ctx.beginPath();
        ctx.moveTo(cx - headW * 0.24, hairlineY);
        ctx.lineTo(cx - headW * 0.475, hairlineY + fringeH);
        ctx.lineTo(cx - headW * 0.22, hairlineY + fringeH * 0.6);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(cx - headW * (isThreeQuarter ? 0.36 : 0.41), hairlineY);
        ctx.lineTo(cx + headW * 0.41, hairlineY);
        ctx.lineTo(cx + headW * 0.41, hairlineY + fringeH);
        ctx.quadraticCurveTo(cx, hairlineY + fringeH * 1.06, cx - headW * (isThreeQuarter ? 0.36 : 0.41), hairlineY + fringeH);
        ctx.closePath();
        ctx.fill();
        strokeFrontHair(0.8);
      }
    } else if (isProfile) {
      const foreTipX = cx - headW * 0.475 + swayX * 0.2;
      const foreTipY = Math.min(browY - headH * 0.015, bangDropY);
      ctx.beginPath();
      ctx.moveTo(cx - headW * 0.22, hairlineY - headH * 0.01);
      ctx.quadraticCurveTo(cx - headW * 0.4, hairlineY - headH * 0.015, foreTipX, foreTipY);
      ctx.quadraticCurveTo(cx - headW * 0.36, hairlineY + headH * 0.035, cx - headW * 0.2, hairlineY + headH * 0.02);
      ctx.closePath();
      ctx.fill();
    } else {
      // Feathered ZEPETO Tassel Bangs / Princess Bangs with soft forehead shadow & crisp strands
      const isTasselBangs = hs === 'ZEPETO Tassel Layered Bob';
      const fringeCount = isTasselBangs ? 14 : hs === 'Hime Cut (Princess)' ? 12 : isZepeto ? 16 : 12;
      const startX = cx - headW * (isThreeQuarter ? 0.24 : 0.36);
      const endX = cx + headW * 0.36;
      const targetTipY = isTasselBangs ? browY - headH * 0.012 : bangDropY;

      if (isZepeto || style === 'manhwa' || style === 'anime') {
        ctx.save();
        ctx.fillStyle = shadeHexColor(skinHex, -34);
        ctx.globalAlpha = 0.18;
        ctx.beginPath();
        ctx.ellipse(cx, (hairlineY + targetTipY) * 0.52, headW * 0.35, Math.max(4, (targetTipY - hairlineY) * 0.56), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (let f = 0; f < fringeCount; f++) {
        const t = f / Math.max(1, fringeCount - 1);
        const fx = startX + (endX - startX) * t;
        const archLift = isZepeto || isTasselBangs ? Math.cos((t - 0.5) * Math.PI) * headH * 0.01 : 0;
        const fTipY = targetTipY + ((f % 3) - 1) * headH * (isTasselBangs ? 0.01 : 0.014) - archLift;
        ctx.save();
        ctx.globalAlpha = (isZepeto || isTasselBangs) && f % 4 === 1 ? 0.86 : 0.96;
        const strandGrad = ctx.createLinearGradient(fx, hairlineY, fx, fTipY);
        strandGrad.addColorStop(0, shadeHexColor(hairColor, f % 2 === 0 ? 12 : 2));
        strandGrad.addColorStop(0.55, hairColor);
        strandGrad.addColorStop(1, shadeHexColor(hairColor, -14));
        ctx.fillStyle = strandGrad;
        ctx.beginPath();
        ctx.moveTo(fx - headW * 0.032, hairlineY);
        ctx.quadraticCurveTo(fx + swayX * 0.14, (hairlineY + fTipY) * 0.55, fx + swayX * 0.26, fTipY);
        ctx.quadraticCurveTo(fx + headW * 0.02, (hairlineY + fTipY) * 0.55, fx + headW * 0.032, hairlineY);
        ctx.closePath();
        ctx.fill();

        if (isZepeto || isTasselBangs) {
          ctx.strokeStyle = shadeHexColor(hairColor, f % 2 === 0 ? 22 : -18);
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = Math.max(0.6, headW * 0.007);
          ctx.beginPath();
          ctx.moveTo(fx, hairlineY + 1);
          ctx.quadraticCurveTo(fx + swayX * 0.14, (hairlineY + fTipY) * 0.54, fx + swayX * 0.24, fTipY - 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (isZepeto || isTasselBangs) {
        drawStyleHairShine(
          ctx,
          cx + (isThreeQuarter ? headW * 0.05 : 0),
          hairlineY + (targetTipY - hairlineY) * 0.48,
          headW * (isThreeQuarter ? 0.26 : 0.33),
          Math.max(2.5, (targetTipY - hairlineY) * 0.16),
          hairColor,
          headW,
          style === 'anime' || style === 'manhwa' || style === 'cartoonNetwork' ? style : 'zepeto',
        );
      }
    }
  }

  // Face-Framing 3D Volumetric Side Locks
  const noSideLockStyle =
    isTailoredFade ||
    hs === 'Tapered Afro Fade' ||
    hs === 'Low Chignon / Sleek Bun' ||
    hs === 'Sleek Low Ponytail';

  const showFaceFramingLocks =
    !noSideLockStyle &&
    (hs === 'Hime Cut (Princess)' ||
      hs === 'Bro Flow / Medium Surfer Sweep' ||
      hs === 'ZEPETO Tassel Layered Bob' ||
      hs === 'ZEPETO Wispy Messy Bun' ||
      hs === 'ZEPETO Fluffy Space Loops' ||
      lenFactor > 0.26);

  if (showFaceFramingLocks && (hs === 'Goddess Box Braids' || hs === 'Two-Strand Twists / Locs')) {
    const lockEndY = hairlineY + headH * (0.42 + lenFactor * 0.5);
    const sides = isProfile || isThreeQuarter ? [1] : [-1, 1];
    sides.forEach((dir) => {
      const baseEdge = isProfile ? cx + headW * 0.05 : cx + dir * Math.max(headW * 0.45, malarW * 0.45);
      const braidCount = 2;
      for (let b = 0; b < braidCount; b++) {
        const bx = baseEdge + dir * headW * (0.04 + b * 0.065);
        const ex = bx + swayX * (0.45 + b * 0.15) - dir * headW * 0.025;
        const bColor = b % 2 === 0 ? hairColor : shadeHexColor(hairColor, -12);
        const segs = 6 + Math.round(lenFactor * 5);
        drawChevronBraid(
          ctx,
          bx,
          hairlineY + headH * (0.1 + b * 0.04),
          ex,
          lockEndY - b * headH * 0.04,
          headW * (hs === 'Two-Strand Twists / Locs' ? 0.068 : 0.058),
          bColor,
          segs,
        );
        if (hs === 'Goddess Box Braids' && lenFactor > 0.35) {
          drawCoilClusters(
            ctx,
            [{ x: ex, y: lockEndY - b * headH * 0.04 + headW * 0.03, r: headW * 0.045 }],
            hairColor,
          );
        }
      }
    });
  } else if (
    showFaceFramingLocks &&
    (hs === 'Botticelli Spring Ringlets' || hs === 'Shoulder-Length Loose Curls' || hs === 'Voluminous Curls / Afro')
  ) {
    const sides = isProfile || isThreeQuarter ? [1] : [-1, 1];
    const curlPts: { x: number; y: number; r: number }[] = [];
    const steps = hs === 'Voluminous Curls / Afro' ? 3 : 5;
    sides.forEach((dir) => {
      const startX = isProfile ? cx + headW * 0.04 : cx + dir * Math.max(headW * 0.46, malarW * 0.47);
      for (let s = 0; s < steps; s++) {
        const t = s / Math.max(1, steps - 1);
        curlPts.push({
          x: startX + dir * headW * Math.sin(t * Math.PI) * 0.05 + swayX * t * 0.4,
          y: hairlineY + headH * (0.14 + t * (0.28 + lenFactor * 0.34)),
          r: headW * (0.095 - t * 0.014) * volFactor,
        });
      }
    });
    drawCoilClusters(ctx, curlPts, hairColor);
  } else if (showFaceFramingLocks && isProfile) {
    const lockEndY =
      hs === 'Hime Cut (Princess)'
        ? browY + headH * 0.36
        : hs === 'ZEPETO Tassel Layered Bob'
        ? browY + headH * 0.5
        : hairlineY + headH * (0.34 + lenFactor * 0.44);
    const lockGrad = ctx.createLinearGradient(cx, hairlineY + headH * 0.08, cx, lockEndY);
    lockGrad.addColorStop(0, shadeHexColor(hairColor, 10));
    lockGrad.addColorStop(0.55, hairColor);
    lockGrad.addColorStop(1, shadeHexColor(hairColor, -22));
    ctx.fillStyle = lockGrad;
    ctx.beginPath();
    ctx.moveTo(cx + headW * 0.0, hairlineY + headH * 0.05);
    ctx.bezierCurveTo(
      cx + headW * 0.07,
      hairlineY + headH * 0.22,
      cx + headW * 0.13,
      lockEndY - headH * 0.12,
      cx + headW * 0.07 + swayX * 0.5,
      lockEndY,
    );
    ctx.quadraticCurveTo(cx - headW * 0.04, hairlineY + headH * 0.36, cx - headW * 0.03, hairlineY + headH * 0.08);
    ctx.closePath();
    ctx.fill();
    strokeFrontHair(0.8);
  } else if (showFaceFramingLocks && !isProfile) {
    const lockEndY =
      hs === 'Hime Cut (Princess)'
        ? browY + headH * 0.42
        : hs === 'ZEPETO Tassel Layered Bob'
        ? browY + headH * 0.56
        : hs === 'ZEPETO Wispy Messy Bun' || hs === 'ZEPETO Fluffy Space Loops'
        ? browY + headH * 0.48
        : hairlineY + headH * (0.35 + lenFactor * 0.5);
    const sides =
      isThreeQuarter || hs === 'Half-Shaved Side Undercut' || hs === 'ZEPETO Chic Sleek Side-Tuck'
        ? [1]
        : [-1, 1];
    sides.forEach((dir) => {
      const sideEdge = Math.max(malarW * 0.48, jawW * 0.48, headW * 0.47);
      const jawHugX = Math.max(jawW * 0.44, malarW * 0.41);

      // Soft ambient contact shadow cast onto cheek/jaw beneath volumetric side-locks
      ctx.save();
      ctx.fillStyle = 'rgba(20, 8, 6, 0.14)';
      ctx.beginPath();
      ctx.moveTo(cx + dir * (headW * 0.44), hairlineY + headH * 0.1);
      ctx.bezierCurveTo(
        cx + dir * Math.max(halfW * 1.02, sideEdge * 1.05),
        hairlineY + headH * 0.3,
        cx + dir * Math.max(halfW * 0.96, jawHugX * 1.02),
        lockEndY - headH * 0.12,
        cx + dir * (jawHugX * 0.91) + swayX,
        lockEndY + 2,
      );
      ctx.quadraticCurveTo(
        cx + dir * (malarW * 0.37),
        hairlineY + headH * 0.44,
        cx + dir * (headW * 0.41),
        hairlineY + headH * 0.14,
      );
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const lockGrad = ctx.createLinearGradient(
        cx + dir * sideEdge,
        hairlineY + headH * 0.1,
        cx + dir * jawHugX,
        lockEndY,
      );
      lockGrad.addColorStop(0, shadeHexColor(hairColor, 10));
      lockGrad.addColorStop(0.55, hairColor);
      lockGrad.addColorStop(1, shadeHexColor(hairColor, -22));
      ctx.fillStyle = lockGrad;
      ctx.beginPath();
      ctx.moveTo(cx + dir * Math.max(headW * 0.46, malarW * 0.455), hairlineY + headH * 0.08);
      ctx.bezierCurveTo(
        cx + dir * Math.max(halfW * 1.09, sideEdge * 1.12),
        hairlineY + headH * 0.28,
        cx + dir * Math.max(halfW * 1.04, jawHugX * 1.08),
        lockEndY - headH * 0.14,
        cx + dir * (hs === 'Hime Cut (Princess)' ? jawHugX * 0.96 : jawHugX * 0.95) + swayX,
        lockEndY,
      );
      ctx.quadraticCurveTo(
        cx + dir * (malarW * 0.39),
        hairlineY + headH * 0.44,
        cx + dir * Math.max(headW * 0.43, malarW * 0.435),
        hairlineY + headH * 0.12,
      );
      ctx.closePath();
      ctx.fill();
      strokeFrontHair(0.8);

      drawHairStrandFlow(ctx, hairColor, [
        {
          x1: cx + dir * sideEdge * 0.94,
          y1: hairlineY + headH * 0.12,
          cx: cx + dir * Math.max(halfW * 1.04, sideEdge * 1.06),
          cy: hairlineY + headH * 0.36,
          x2: cx + dir * jawHugX * 0.98 + swayX,
          y2: lockEndY - 5,
          w: isZepeto ? Math.max(0.85, headW * 0.01) : 1.15,
          light: true,
        },
        {
          x1: cx + dir * sideEdge * 0.96,
          y1: hairlineY + headH * 0.16,
          cx: cx + dir * Math.max(halfW * 0.97, sideEdge * 0.99),
          cy: hairlineY + headH * 0.4,
          x2: cx + dir * jawHugX * 0.94 + swayX,
          y2: lockEndY - 8,
          w: isZepeto ? Math.max(0.8, headW * 0.0095) : 1.1,
          light: false,
        },
        ...(isZepeto || style === 'manhwa'
          ? [
              {
                x1: cx + dir * sideEdge * 0.9,
                y1: hairlineY + headH * 0.14,
                cx: cx + dir * Math.max(halfW * 1.0, sideEdge * 1.02),
                cy: hairlineY + headH * 0.38,
                x2: cx + dir * jawHugX * 0.96 + swayX,
                y2: lockEndY - 3,
                w: Math.max(0.7, headW * 0.008),
                light: true,
              },
              {
                x1: cx + dir * sideEdge * 0.98,
                y1: hairlineY + headH * 0.18,
                cx: cx + dir * Math.max(halfW * 0.95, sideEdge * 0.96),
                cy: hairlineY + headH * 0.42,
                x2: cx + dir * jawHugX * 0.92 + swayX,
                y2: lockEndY - 6,
                w: Math.max(0.7, headW * 0.008),
                light: false,
              },
            ]
          : []),
      ]);

      if (isZepeto) {
        drawZepetoAnisotropicSheenArc(
          ctx,
          cx + dir * Math.max(halfW * 0.99, sideEdge * 0.98),
          hairlineY + (lockEndY - hairlineY) * 0.44,
          headW * 0.095,
          headH * 0.016,
          hairColor,
          headW,
          0.26,
          6,
          Math.PI * 0.1,
          Math.PI * 0.9,
        );
      }

      // Signature ZEPETO / Manhwa / Manhua wispy tapered temple/cheek tendrils
      if ((isZepeto || style === 'manhwa' || style === 'manhua' || hs.startsWith('ZEPETO ')) && !isMasc && lenFactor > 0.28) {
        const wispEndY = hairlineY + headH * (0.44 + lenFactor * 0.14);
        ctx.save();
        ctx.strokeStyle = shadeHexColor(hairColor, -8);
        ctx.globalAlpha = 0.72;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(1.1, headW * 0.012);
        ctx.beginPath();
        ctx.moveTo(cx + dir * headW * 0.45, hairlineY + headH * 0.14);
        ctx.bezierCurveTo(
          cx + dir * Math.max(halfW * 0.98, sideEdge * 1.02),
          hairlineY + headH * 0.34,
          cx + dir * jawHugX * 1.02,
          wispEndY - headH * 0.08,
          cx + dir * jawHugX * 0.76 + swayX * 0.6,
          wispEndY,
        );
        ctx.stroke();

        ctx.strokeStyle = shadeHexColor(hairColor, 18);
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = Math.max(0.8, headW * 0.008);
        ctx.beginPath();
        ctx.moveTo(cx + dir * headW * 0.43, hairlineY + headH * 0.17);
        ctx.quadraticCurveTo(
          cx + dir * Math.max(halfW * 0.93, sideEdge * 0.95),
          hairlineY + headH * 0.38,
          cx + dir * jawHugX * 0.82 + swayX * 0.5,
          wispEndY - headH * 0.04,
        );
        ctx.stroke();
        ctx.restore();
      }
    });
  }

  // Sculpted Crown Strands & Silk Sheen Band
  if (!isZepeto || isProfile) {
    ctx.save();
    ctx.strokeStyle = shadeHexColor(hairColor, hs === 'Wet-Look Slicked Waves' ? 38 : isZepeto ? 30 : 26);
    ctx.globalAlpha = hs === 'Wet-Look Slicked Waves' ? 0.36 : isZepeto ? 0.28 : 0.22;
    ctx.lineWidth = Math.max(2.0, headW * (isZepeto ? 0.032 : 0.025));
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isProfile) {
      ctx.arc(cx + headW * 0.04, hairlineY + headH * 0.02, headW * 0.34, Math.PI * 1.15, Math.PI * 1.75);
    } else {
      ctx.ellipse(hairCx + (isThreeQuarter ? headW * 0.08 : 0), crownY + headH * 0.12, headW * 0.28, headH * 0.045, 0, Math.PI * 1.08, Math.PI * 1.92);
    }
    ctx.stroke();
    ctx.restore();
  }

  if ((isZepeto || style === 'manhwa' || style === 'manhua') && !isProfile && hs !== 'Flat Top Hi-Top Fade' && !isFrontCoilStyle) {
    const isSideParted =
      hs === 'Classic Side Part / Fade' ||
      hs === 'Executive Comb-Over / Hard Part' ||
      hs === 'Side-Swept Gentleman Sweep' ||
      hs === 'Classic Businessman Taper' ||
      hs === 'Hollywood S-Wave Glamour' ||
      hs === 'ZEPETO Chic Sleek Side-Tuck' ||
      hs === 'ZEPETO K-Idol Comma Hair';
    const partOriginX = isSideParted ? hairCx - headW * 0.18 : hairCx;
    const partOriginY = crownY + headH * 0.042;
    const ribbonCount = 30;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < ribbonCount; i++) {
      const ratio = (i / (ribbonCount - 1)) * 2 - 1;
      if (isThreeQuarter && ratio < -0.52) continue;
      const endX = cx + ratio * headW * 0.478;
      const endY = hairlineY + headH * (0.04 + Math.abs(ratio) * 0.21);
      const isHighlight = i % 3 === 0;
      ctx.strokeStyle = shadeHexColor(hairColor, isHighlight ? 28 : i % 3 === 1 ? -16 : 8);
      ctx.globalAlpha = isHighlight ? 0.26 : 0.2;
      ctx.lineWidth = Math.max(0.75, headW * (isHighlight ? 0.01 : 0.008));
      ctx.beginPath();
      ctx.moveTo(partOriginX + ratio * headW * 0.032, partOriginY);
      ctx.bezierCurveTo(
        partOriginX + ratio * headW * 0.28,
        crownY + headH * 0.04,
        cx + ratio * headW * 0.48,
        topY + headH * 0.12,
        endX,
        endY,
      );
      ctx.stroke();
    }
    ctx.restore();
  } else {
    const crownStrands: { x1: number; y1: number; cx: number; cy: number; x2: number; y2: number; w?: number; light?: boolean }[] = [];
    const originX = isProfile ? cx - headW * 0.02 : hs === 'Classic Side Part / Fade' || hs === 'Executive Comb-Over / Hard Part' ? hairCx - headW * 0.16 : hairCx;
    const originY = crownY + headH * 0.04;
    const strandTotal = isProfile ? 11 : 16;
    for (let i = 0; i < strandTotal; i++) {
      const ratio = (i / (strandTotal - 1)) * 2 - 1;
      if (isThreeQuarter && ratio < -0.55) continue;
      const endX = cx + ratio * headW * (isProfile ? 0.42 : 0.46);
      const endY = isProfile
        ? hairlineY + headH * (ratio < 0 ? 0.015 : 0.03 + ratio * 0.24)
        : hairlineY + headH * (0.04 + Math.abs(ratio) * 0.18);
      crownStrands.push({
        x1: originX,
        y1: originY,
        cx: (originX + endX) * 0.5 + ratio * 7,
        cy: crownY + headH * 0.035,
        x2: endX,
        y2: endY,
        w: i % 2 === 0 ? 1.1 : 1.25,
        light: i % 2 === 0,
      });
    }
    drawHairStrandFlow(ctx, hairColor, crownStrands);
  }

  ctx.restore();
}

function drawRealisticEar(
  ctx: CanvasRenderingContext2D,
  ex: number,
  earY: number,
  earW: number,
  earH: number,
  dir: number, // -1 left ear, +1 right ear (front); +1 near-side ear (3/4 & profile)
  viewMode: 'front' | 'threeQuarter' | 'profile',
  skinHex: string,
  skinSpec: ReturnType<typeof getSkinToneSpec>,
  earShape: AvatarAppearance['earShape'],
  style: DrawingStyle = 'atelier',
) {
  ctx.save();
  const tilt = viewMode === 'profile' ? -0.24 : dir * 0.11;
  ctx.translate(ex, earY);
  ctx.rotate(tilt);

  const s = dir; // +1 means outer helix is on +x side, anterior face attachment is on -x side
  const hw = earW * 0.5;
  const hh = earH * 0.5;
  const isZepeto = style === 'zepeto';

  // Base auricle silhouette (not a flat oval: broader upper helix, soft tapered earlobe)
  const earGrad = ctx.createLinearGradient(-s * hw, -hh, s * hw, hh);
  earGrad.addColorStop(0, shadeHexColor(skinHex, isZepeto ? -10 : -16));
  earGrad.addColorStop(0.5, shadeHexColor(skinHex, isZepeto ? -2 : -5));
  earGrad.addColorStop(1, shadeHexColor(skinHex, isZepeto ? -10 : -14));
  ctx.fillStyle = earGrad;

  ctx.beginPath();
  ctx.moveTo(-s * hw * 0.58, -hh * 0.35);
  ctx.bezierCurveTo(-s * hw * 0.35, -hh * 1.04, s * hw * 0.78, -hh * 1.06, s * hw * 0.96, -hh * 0.25);
  if (earShape === 'Pointed / Elfin') {
    ctx.lineTo(s * hw * 1.25, -hh * 0.62);
    ctx.lineTo(s * hw * 0.96, hh * 0.06);
  }
  ctx.bezierCurveTo(s * hw * 1.02, hh * 0.38, s * hw * 0.65, hh * 0.96, s * hw * 0.06, hh * 0.98);
  ctx.bezierCurveTo(-s * hw * 0.45, hh * 1.0, -s * hw * 0.62, hh * 0.58, -s * hw * 0.58, -hh * 0.35);
  ctx.closePath();
  ctx.fill();

  if (isZepeto) {
    // Smooth 3D clay-sculpted ZEPETO auricle with warm cartilage subsurface glow & concha depth
    const earSss = ctx.createRadialGradient(s * hw * 0.22, -hh * 0.1, hw * 0.08, s * hw * 0.18, hh * 0.08, hh * 0.85);
    earSss.addColorStop(0, skinSpec.blushRgba(0.18));
    earSss.addColorStop(1, skinSpec.blushRgba(0));
    ctx.fillStyle = earSss;
    ctx.fill();

    const conchaX = -s * hw * 0.14;
    const conchaY = hh * 0.04;
    const conchaGrad = ctx.createRadialGradient(conchaX, conchaY, 0.5, conchaX, conchaY, hw * 0.68);
    conchaGrad.addColorStop(0, 'rgba(24, 10, 8, 0.34)');
    conchaGrad.addColorStop(0.55, 'rgba(34, 14, 10, 0.15)');
    conchaGrad.addColorStop(1, 'rgba(34, 14, 10, 0)');
    ctx.fillStyle = conchaGrad;
    ctx.beginPath();
    ctx.ellipse(conchaX, conchaY, hw * 0.49, hh * 0.43, 0, 0, Math.PI * 2);
    ctx.fill();

    // Antihelix Y-ridge soft specular plane
    ctx.strokeStyle = skinSpec.highlightRgba(0.24);
    ctx.lineWidth = Math.max(1.0, earW * 0.13);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s * hw * 0.06, -hh * 0.44);
    ctx.bezierCurveTo(s * hw * 0.44, -hh * 0.24, s * hw * 0.42, hh * 0.22, s * hw * 0.1, hh * 0.46);
    ctx.stroke();

    // Soft rolled helix rim highlight
    ctx.strokeStyle = skinSpec.highlightRgba(0.32);
    ctx.lineWidth = Math.max(1.05, earW * 0.14);
    ctx.beginPath();
    ctx.moveTo(-s * hw * 0.3, -hh * 0.58);
    ctx.bezierCurveTo(s * hw * 0.36, -hh * 0.92, s * hw * 0.9, -hh * 0.6, s * hw * 0.84, hh * 0.2);
    ctx.stroke();

    // Anterior tragus flap & soft earlobe cushion highlight
    ctx.fillStyle = shadeHexColor(skinHex, 3);
    ctx.beginPath();
    ctx.moveTo(-s * hw * 0.55, -hh * 0.04);
    ctx.quadraticCurveTo(-s * hw * 0.2, hh * 0.1, -s * hw * 0.5, hh * 0.28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = skinSpec.highlightRgba(0.24);
    ctx.beginPath();
    ctx.ellipse(s * hw * 0.1, hh * 0.72, hw * 0.3, hh * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return;
  }

  const earStyleSpec = getDrawingStyleSpec(style);
  const isFlatToonEar = style === 'cartoonNetwork' || style === 'nickelodeon';

  if (isFlatToonEar) {
    ctx.strokeStyle = earStyleSpec.outlineColor(skinHex);
    ctx.lineWidth = Math.max(1.8, earStyleSpec.outlineWidth * 0.9);
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Bold simplified graphic C-fold + tragus line
    ctx.beginPath();
    ctx.moveTo(s * hw * 0.02, -hh * 0.48);
    ctx.bezierCurveTo(s * hw * 0.62, -hh * 0.42, s * hw * 0.56, hh * 0.34, s * hw * 0.04, hh * 0.44);
    ctx.moveTo(-s * hw * 0.14, -hh * 0.12);
    ctx.quadraticCurveTo(s * hw * 0.24, hh * 0.02, -s * hw * 0.1, hh * 0.22);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Crisp style-matched auricle outer helix outline
  ctx.strokeStyle = style === 'atelier' ? skinSpec.creaseColor : earStyleSpec.outlineColor(skinHex);
  ctx.globalAlpha = style === 'atelier' ? 0.38 : style === 'disney' || style === 'anime' || style === 'manhwa' || style === 'manhua' ? 0.72 : 0.88;
  ctx.lineWidth = style === 'atelier' ? Math.max(0.9, earW * 0.08) : Math.max(1.0, earStyleSpec.outlineWidth * 0.85);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Scapha recessed groove just inside the outer helix rim
  ctx.strokeStyle = shadeHexColor(skinHex, -28);
  ctx.globalAlpha = style === 'comic' || style === 'indie' ? 0.76 : 0.56;
  ctx.lineWidth = Math.max(1.0, earW * 0.13);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * hw * 0.18, -hh * 0.66);
  ctx.bezierCurveTo(s * hw * 0.68, -hh * 0.76, s * hw * 0.76, hh * 0.1, s * hw * 0.32, hh * 0.58);
  ctx.stroke();

  // Rolled outer helix rim highlight
  ctx.strokeStyle = skinSpec.highlightRgba(0.32);
  ctx.globalAlpha = 1;
  ctx.lineWidth = Math.max(0.95, earW * 0.11);
  ctx.beginPath();
  ctx.moveTo(-s * hw * 0.36, -hh * 0.56);
  ctx.bezierCurveTo(s * hw * 0.35, -hh * 0.96, s * hw * 0.94, -hh * 0.65, s * hw * 0.88, hh * 0.18);
  ctx.stroke();

  // Deep concha bowl & external acoustic meatus shadow
  const conchaX = -s * hw * 0.16;
  const conchaY = hh * 0.04;
  const conchaGrad = ctx.createRadialGradient(conchaX, conchaY, 0.5, conchaX, conchaY, hw * 0.64);
  conchaGrad.addColorStop(0, 'rgba(20, 8, 6, 0.44)');
  conchaGrad.addColorStop(0.65, 'rgba(34, 14, 10, 0.2)');
  conchaGrad.addColorStop(1, 'rgba(34, 14, 10, 0)');
  ctx.fillStyle = conchaGrad;
  ctx.beginPath();
  ctx.ellipse(conchaX, conchaY, hw * 0.46, hh * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Antihelix cartilage ridge (curving around concha) + superior/inferior crura
  ctx.strokeStyle = skinSpec.highlightRgba(0.28);
  ctx.lineWidth = Math.max(1.05, earW * 0.12);
  ctx.beginPath();
  ctx.moveTo(s * hw * 0.05, -hh * 0.48);
  ctx.bezierCurveTo(s * hw * 0.46, -hh * 0.28, s * hw * 0.44, hh * 0.24, s * hw * 0.1, hh * 0.48);
  ctx.stroke();

  ctx.strokeStyle = style === 'indie' || style === 'comic' ? earStyleSpec.outlineColor(skinHex) : skinSpec.creaseColor;
  ctx.globalAlpha = viewMode === 'front' ? 0.32 : 0.62;
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(s * hw * 0.08, -hh * 0.25);
  ctx.quadraticCurveTo(-s * hw * 0.12, -hh * 0.34, -s * hw * 0.32, -hh * 0.24);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Anterior tragus flap + intertragic notch
  ctx.fillStyle = shadeHexColor(skinHex, -2);
  ctx.beginPath();
  ctx.moveTo(-s * hw * 0.55, -hh * 0.04);
  ctx.quadraticCurveTo(-s * hw * 0.2, hh * 0.1, -s * hw * 0.5, hh * 0.28);
  ctx.closePath();
  ctx.fill();

  // Soft earlobe highlight & subtle rim contour
  ctx.fillStyle = skinSpec.highlightRgba(0.18);
  ctx.beginPath();
  ctx.ellipse(s * hw * 0.1, hh * 0.72, hw * 0.28, hh * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = skinSpec.creaseColor;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(s * hw * 0.06, hh * 0.68, hw * 0.45, 0.15, Math.PI - 0.15);
  ctx.stroke();

  ctx.restore();
}

function drawZepetoSmoothBrow(
  ctx: CanvasRenderingContext2D,
  bStartX: number,
  bStartY: number,
  bCtrlX: number,
  bPeakY: number,
  bEndX: number,
  bEndY: number,
  browThick: number,
  hairHex: string,
  alpha = 0.88,
  naturalHumanStrands = false,
) {
  ctx.save();
  const dir = bEndX >= bStartX ? 1 : -1;
  const span = Math.abs(bEndX - bStartX);
  const headOffset = dir * span * 0.04;
  const browGrad = ctx.createLinearGradient(bStartX, bStartY, bEndX, bEndY);
  browGrad.addColorStop(0, shadeHexColor(hairHex, 14));
  browGrad.addColorStop(0.18, shadeHexColor(hairHex, -2));
  browGrad.addColorStop(0.68, shadeHexColor(hairHex, -12));
  browGrad.addColorStop(1, shadeHexColor(hairHex, -20));

  ctx.fillStyle = browGrad;
  // ZEPETO signature velvety-smooth sculpted 3D brow with soft feathered inner head
  ctx.globalAlpha = naturalHumanStrands ? alpha * 0.82 : alpha;
  ctx.beginPath();
  ctx.moveTo(bStartX, bStartY - browThick * 0.36);
  ctx.quadraticCurveTo(bCtrlX, bPeakY - browThick * 0.58, bEndX, bEndY);
  ctx.quadraticCurveTo(bCtrlX, bPeakY + browThick * 0.34, bStartX + headOffset, bStartY + browThick * 0.48);
  ctx.quadraticCurveTo(bStartX - headOffset * 0.35, bStartY + browThick * 0.1, bStartX, bStartY - browThick * 0.36);
  ctx.closePath();
  ctx.fill();

  if (naturalHumanStrands) {
    // Subtle velvety micro-strand sheen layered seamlessly inside the sculpted 3D brow
    const hairCount = 16;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(0.55, browThick * 0.16);
    for (let h = 0; h < hairCount; h++) {
      const t = h / (hairCount - 1);
      const hx = (1 - t) * (1 - t) * bStartX + 2 * (1 - t) * t * bCtrlX + t * t * bEndX;
      const hy = (1 - t) * (1 - t) * bStartY + 2 * (1 - t) * t * bPeakY + t * t * bEndY;
      const taper = 1 - Math.pow(t, 1.55) * 0.58;
      ctx.globalAlpha = alpha * (0.16 + (1 - Math.abs(t - 0.48)) * 0.18);
      ctx.strokeStyle = h % 3 === 0 ? shadeHexColor(hairHex, 10) : shadeHexColor(hairHex, -22);
      ctx.beginPath();
      ctx.moveTo(hx, hy + browThick * 0.28 * taper);
      ctx.lineTo(hx + dir * span * (0.035 + t * 0.03), hy - browThick * (0.36 - t * 0.14) * taper);
      ctx.stroke();
    }
  } else {
    // Soft outer 3D feather halo
    ctx.strokeStyle = shadeHexColor(hairHex, 4);
    ctx.globalAlpha = alpha * 0.22;
    ctx.lineWidth = Math.max(0.8, browThick * 0.25);
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

function softMorphDelta(val: number, scale = 1.0): number {
  return Math.tanh(((val - 50) / 50) * scale);
}

function clampMorphRange(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function resolveShapeGeometry(
  headW: number,
  headH: number,
  malarW: number,
  jawW: number,
  noseW: number,
  traits: MorphoTraits,
  appearance: AvatarAppearance,
  style: DrawingStyle,
) {
  const gMod = getGenderModifiers(appearance.gender);
  const isMascStruct = appearance.gender === 'Masculine' || appearance.gender === 'Non-Binary Sharp';
  let fHeadW = headW;
  let fHeadH = headH;
  let fMalarW = malarW;
  let fJawW = jawW;
  let chinWidthMult = gMod.chinWidthMult;

  if (style === 'chibi') {
    fHeadW *= 1.15;
    fHeadH *= 0.84;
  } else if (style === 'zepeto') {
    // Refined ZEPETO 3D avatar craniofacial bounds: balanced rounded cranium, damped morphometric deltas,
    // and cohesive cheekbone-to-jaw taper preserving global phenotype differences without angular breaks.
    fHeadH = headH * 0.955;
    const widthSignal =
      softMorphDelta(traits.facialWidth, 1.05) * 0.72 +
      softMorphDelta(traits.cephalicIndex, 0.95) * 0.28;
    const baseAspect = isMascStruct ? 0.784 : 0.802;
    const targetAspect = clampMorphRange(baseAspect + widthSignal * 0.046, 0.738, 0.852);
    fHeadW = fHeadH * targetAspect;

    const malarBase = isMascStruct ? 0.968 : 0.986;
    const malarRatio =
      malarBase +
      softMorphDelta(traits.cheekboneProminence, 1.05) * 0.044 +
      softMorphDelta(traits.facialWidth, 0.9) * 0.016;
    fMalarW = fHeadW * clampMorphRange(malarRatio, 0.92, 1.052);

    const jawBase =
      appearance.gender === 'Feminine'
        ? 0.684
        : appearance.gender === 'Non-Binary Soft'
        ? 0.724
        : appearance.gender === 'Non-Binary Sharp'
        ? 0.772
        : 0.802;
    const jawDelta =
      softMorphDelta(traits.jawAngularity, 1.0) * 0.056 +
      softMorphDelta(traits.facialWidth, 0.85) * 0.016;
    fJawW = fHeadW * (jawBase + jawDelta);
    chinWidthMult = gMod.chinWidthMult * (1 + softMorphDelta(traits.jawAngularity, 0.85) * 0.06 - softMorphDelta(traits.chinProjection, 0.8) * 0.04);
  } else if (style === 'anime') {
    fHeadW *= 0.96;
    fHeadH *= 1.01;
    fJawW *= 0.91;
    chinWidthMult *= 0.84;
  } else if (style === 'manhwa') {
    fHeadW *= 0.945;
    fHeadH *= 1.045;
    fJawW *= 0.9;
    chinWidthMult *= 0.85;
  } else if (style === 'manhua') {
    fHeadW *= 0.935;
    fHeadH *= 1.05;
    fMalarW *= 1.04;
    fJawW *= 0.88;
    chinWidthMult *= 0.82;
  } else if (style === 'disney') {
    fHeadH *= 0.97;
    fMalarW *= 1.04;
    fJawW *= 0.96;
    chinWidthMult *= 1.06;
  } else if (style === 'cartoonNetwork') {
    fHeadH *= 0.95;
    fJawW *= 1.08;
    chinWidthMult *= 1.12;
  } else if (style === 'nickelodeon') {
    fHeadW *= 1.05;
    fHeadH *= 0.94;
    fMalarW *= 1.08;
    fJawW *= 0.96;
  } else if (style === 'indie') {
    fHeadW *= 0.955;
    fHeadH *= 1.03;
    fMalarW *= 1.04;
    fJawW *= 0.91;
  } else if (style === 'comic') {
    fMalarW *= 1.02;
    fJawW *= 1.03;
  }

  if (style === 'zepeto') {
    switch (appearance.faceShape) {
      case 'Oval':
        fHeadW *= 0.986;
        fHeadH *= 1.016;
        fMalarW *= 0.992;
        fJawW *= 0.952;
        chinWidthMult *= 0.92;
        break;
      case 'Round':
        fHeadW *= 1.04;
        fHeadH *= 0.964;
        fMalarW *= 1.048;
        fJawW *= 1.045;
        chinWidthMult *= 1.08;
        break;
      case 'Square':
        fHeadW *= 1.018;
        fHeadH *= 0.986;
        fMalarW *= 1.02;
        fJawW *= 1.095;
        chinWidthMult *= 1.12;
        break;
      case 'Heart / V-Line':
        fHeadW *= 1.004;
        fHeadH *= 1.01;
        fMalarW *= 1.026;
        fJawW *= 0.892;
        chinWidthMult *= 0.82;
        break;
      case 'Diamond':
        fHeadW *= 0.98;
        fHeadH *= 1.018;
        fMalarW *= 1.062;
        fJawW *= 0.902;
        chinWidthMult *= 0.84;
        break;
      case 'Oblong':
        fHeadW *= 0.956;
        fHeadH *= 1.05;
        fMalarW *= 0.976;
        fJawW *= 0.952;
        chinWidthMult *= 0.94;
        break;
      default:
        break;
    }

    // Strict ZEPETO hierarchical proportion constraints so jaw never flares past cheekbones or pinches sharply
    fHeadW = clampMorphRange(fHeadW, fHeadH * 0.72, fHeadH * 0.875);
    fMalarW = clampMorphRange(fMalarW, fHeadW * 0.915, fHeadW * 1.082);
    fJawW = clampMorphRange(fJawW, fMalarW * 0.64, fMalarW * (isMascStruct ? 0.892 : 0.825));
    chinWidthMult = clampMorphRange(chinWidthMult, 0.68, 1.16);
  } else {
    switch (appearance.faceShape) {
      case 'Oval':
        fJawW *= 0.94;
        fHeadH *= 1.02;
        chinWidthMult *= 0.9;
        break;
      case 'Round':
        fHeadW *= 1.05;
        fHeadH *= 0.95;
        fMalarW *= 1.08;
        fJawW *= 1.08;
        chinWidthMult *= 1.14;
        break;
      case 'Square':
        fHeadW *= 1.03;
        fHeadH *= 0.98;
        fMalarW *= 1.04;
        fJawW *= 1.18;
        chinWidthMult *= 1.2;
        break;
      case 'Heart / V-Line':
        fHeadH *= 1.02;
        fMalarW *= 1.06;
        fJawW *= 0.84;
        chinWidthMult *= 0.76;
        break;
      case 'Diamond':
        fHeadW *= 0.97;
        fHeadH *= 1.03;
        fMalarW *= 1.12;
        fJawW *= 0.86;
        chinWidthMult *= 0.78;
        break;
      case 'Oblong':
        fHeadW *= 0.94;
        fHeadH *= 1.08;
        fJawW *= 0.96;
        chinWidthMult *= 0.95;
        break;
      default:
        break;
    }
  }

  let fNoseW =
    style === 'zepeto'
      ? fHeadW * (0.172 + softMorphDelta(traits.nasalWidth, 1.0) * 0.042) * gMod.noseMult
      : noseW * gMod.noseMult;
  if (appearance.noseShape === 'Refined Narrow' || appearance.noseShape === 'Straight / Grecian') {
    fNoseW *= style === 'zepeto' ? 0.87 : 0.84;
  } else if (appearance.noseShape === 'Button / Upturned') {
    fNoseW *= 0.92;
  } else if (appearance.noseShape === 'Broad / Platyrrhine') {
    fNoseW *= style === 'zepeto' ? 1.16 : 1.24;
  } else if (appearance.noseShape === 'Aquiline / Roman') {
    fNoseW *= 0.95;
  }
  if (style === 'zepeto') {
    fNoseW = clampMorphRange(fNoseW, fHeadW * 0.124, fHeadW * 0.242);
  }

  const eyelid =
    appearance.eyelidShape === 'Auto'
      ? traits.epicanthicFold >= 50
        ? 'Monolid / Epicanthic'
        : traits.epicanthicFold >= 28
        ? 'Tapered Double'
        : 'Parallel Double'
      : appearance.eyelidShape;

  return { fHeadW, fHeadH, fMalarW, fJawW, fNoseW, chinWidthMult, eyelid };
}

function drawShouldersAndCollar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  neckTop: number,
  neckBot: number,
  neckW: number,
  fHeadW: number,
  fHeadH: number,
  skinHex: string,
  shoulderMult: number,
  style: DrawingStyle,
  isThreeQuarter: boolean,
  viewMode: 'front' | 'threeQuarter' | 'profile' = isThreeQuarter ? 'threeQuarter' : 'front',
  maxTopHalfW?: number,
  isMasculine = false,
  appearance?: AvatarAppearance,
  isRear = false,
) {
  const skinSpec = getSkinToneSpec(skinHex);
  const shY = neckBot - fHeadH * 0.025;
  const bustBot = neckBot + fHeadH * 1.15;
  const isHybrid = style === 'zepeto' || style === 'atelier';
  const isProfile = viewMode === 'profile';

  // Real-life adult human shoulder span (~2.64x head width neutral; balanced biacromial silhouette)
  const shW = fHeadW * (style === 'chibi' ? 0.96 : 1.32) * shoulderMult;
  const leftOffset = isProfile ? fHeadW * 0.44 : isThreeQuarter ? shW * 0.58 : shW;
  const rightOffset = isProfile ? fHeadW * 0.62 : isThreeQuarter ? shW * 1.06 : shW;

  // Continuous anatomical neck + trapezius + upper collarbone skin base (aligned per view angle)
  const neckGrad = ctx.createLinearGradient(cx - neckW * 0.95, neckTop, cx + neckW * 0.95, neckTop);
  neckGrad.addColorStop(0, shadeHexColor(skinHex, skinSpec.shadowDepth - 6));
  neckGrad.addColorStop(0.28, shadeHexColor(skinHex, -4));
  neckGrad.addColorStop(0.52, skinHex);
  neckGrad.addColorStop(0.82, shadeHexColor(skinHex, -9));
  neckGrad.addColorStop(1, shadeHexColor(skinHex, skinSpec.shadowDepth - 8));

  const clampedTopHalf = maxTopHalfW ? Math.min(neckW * 0.5, maxTopHalfW) : neckW * 0.5;
  const neckLeftTop = isProfile ? cx - neckW * 0.56 : cx - clampedTopHalf;
  const neckRightTop = isProfile ? cx + neckW * 0.54 : cx + clampedTopHalf;
  const neckTopBackY = isProfile ? neckTop - fHeadH * 0.1 : neckTop - fHeadH * 0.02;
  const neckLeftBase = isProfile ? cx - neckW * 0.78 : cx - neckW * 0.96;
  const neckRightBase = isProfile ? cx + neckW * 0.92 : cx + neckW * 0.96;
  const neckMidY = neckTop + (shY - neckTop) * 0.52;
  const skinUnderCollarY = shY + fHeadH * 0.36;

  ctx.fillStyle = neckGrad;
  ctx.beginPath();
  ctx.moveTo(neckLeftTop, neckTop);
  ctx.quadraticCurveTo(
    isProfile ? cx - neckW * 0.66 : cx - neckW * 0.52,
    neckMidY,
    neckLeftBase,
    shY + fHeadH * 0.06,
  );
  ctx.lineTo(neckLeftBase, skinUnderCollarY);
  ctx.lineTo(neckRightBase, skinUnderCollarY);
  ctx.lineTo(neckRightBase, shY + fHeadH * 0.06);
  ctx.quadraticCurveTo(
    isProfile ? cx + neckW * 0.62 : cx + neckW * 0.52,
    neckMidY,
    neckRightTop,
    neckTopBackY,
  );
  ctx.closePath();
  ctx.fill();

  // Medical Atlas anatomical pen lines ('atelier') vs Smooth 3D ZEPETO neck & clavicle planes ('zepeto')
  if (isHybrid) {
    const notchY = shY + fHeadH * 0.015;
    const scmDirs = isProfile ? [-1] : [-1, 1];
    const clavicleCx = isThreeQuarter ? cx - neckW * 0.14 : cx;

    if (style === 'atelier') {
      ctx.save();
      ctx.strokeStyle = skinSpec.creaseColor;
      ctx.globalAlpha = 0.44;
      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(neckLeftTop, neckTop + fHeadH * 0.05);
      ctx.quadraticCurveTo(cx - neckW * 0.54, neckMidY, neckLeftBase, shY + fHeadH * 0.03);
      ctx.moveTo(neckRightTop, neckTopBackY + fHeadH * 0.04);
      ctx.quadraticCurveTo(
        isProfile ? cx + neckW * 0.58 : cx + neckW * 0.54,
        neckMidY,
        neckRightBase,
        shY + fHeadH * 0.03,
      );
      ctx.stroke();

      ctx.globalAlpha = 0.34;
      ctx.lineWidth = 0.95;
      scmDirs.forEach((dir) => {
        ctx.beginPath();
        ctx.moveTo(clavicleCx + dir * neckW * 0.42, neckTop + fHeadH * 0.06);
        ctx.quadraticCurveTo(clavicleCx + dir * neckW * 0.22, (neckTop + notchY) * 0.58, clavicleCx + dir * neckW * 0.075, notchY);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(clavicleCx + dir * neckW * 0.13, notchY + fHeadH * 0.015);
        ctx.quadraticCurveTo(clavicleCx + dir * neckW * 0.44, notchY - fHeadH * 0.002, clavicleCx + dir * neckW * 0.66, notchY + fHeadH * 0.02);
        ctx.stroke();
      });

      if (isMasculine) {
        const larynxY = neckTop + (notchY - neckTop) * 0.42;
        if (isProfile) {
          ctx.globalAlpha = 0.32;
          ctx.beginPath();
          ctx.moveTo(neckLeftTop - neckW * 0.02, larynxY - fHeadH * 0.018);
          ctx.quadraticCurveTo(neckLeftTop - neckW * 0.075, larynxY, neckLeftTop - neckW * 0.01, larynxY + fHeadH * 0.022);
          ctx.stroke();
        } else {
          ctx.globalAlpha = 0.22;
          ctx.beginPath();
          ctx.arc(clavicleCx, larynxY, neckW * 0.095, 0.25, Math.PI - 0.25);
          ctx.stroke();
        }
      }
      ctx.restore();
    } else if (style === 'zepeto') {
      // Soft 3D sternocleidomastoid (SCM) muscle V-sculpt & gentle anterior throat highlight
      ctx.save();
      scmDirs.forEach((dir) => {
        const scmShadow = ctx.createLinearGradient(
          clavicleCx + dir * neckW * 0.45,
          neckTop + fHeadH * 0.08,
          clavicleCx + dir * neckW * 0.08,
          notchY,
        );
        scmShadow.addColorStop(0, skinSpec.shadowRgba(0.32, -32));
        scmShadow.addColorStop(1, skinSpec.shadowRgba(0, -32));
        ctx.strokeStyle = scmShadow;
        ctx.lineWidth = Math.max(2.2, neckW * 0.14);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(clavicleCx + dir * neckW * 0.42, neckTop + fHeadH * 0.07);
        ctx.quadraticCurveTo(clavicleCx + dir * neckW * 0.22, (neckTop + notchY) * 0.58, clavicleCx + dir * neckW * 0.08, notchY);
        ctx.stroke();
      });

      // Soft anterior laryngeal & trachea 3D highlight
      const throatLight = ctx.createRadialGradient(
        clavicleCx - neckW * 0.08,
        (neckTop + notchY) * 0.56,
        1,
        clavicleCx,
        (neckTop + notchY) * 0.56,
        neckW * 0.36,
      );
      throatLight.addColorStop(0, skinSpec.highlightRgba(0.22));
      throatLight.addColorStop(1, skinSpec.highlightRgba(0));
      ctx.fillStyle = throatLight;
      ctx.beginPath();
      ctx.ellipse(clavicleCx - neckW * 0.06, (neckTop + notchY) * 0.56, neckW * 0.22, fHeadH * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Soft 3D ZEPETO clavicle crest highlight & subclavicular shade
    ctx.strokeStyle = skinSpec.highlightRgba(style === 'zepeto' ? 0.24 : 0.18);
    ctx.lineWidth = Math.max(1.4, neckW * 0.095);
    ctx.lineCap = 'round';
    scmDirs.forEach((dir) => {
      ctx.beginPath();
      ctx.moveTo(clavicleCx + dir * neckW * 0.14, notchY + fHeadH * 0.01);
      ctx.quadraticCurveTo(clavicleCx + dir * neckW * 0.45, notchY - fHeadH * 0.005, clavicleCx + dir * neckW * 0.65, notchY + fHeadH * 0.016);
      ctx.stroke();
    });

    if (!isProfile) {
      const notchGrad = ctx.createRadialGradient(
        clavicleCx,
        notchY + fHeadH * 0.006,
        1,
        clavicleCx,
        notchY + fHeadH * 0.006,
        neckW * 0.13,
      );
      notchGrad.addColorStop(0, style === 'zepeto' ? skinSpec.shadowRgba(0.4, -36) : 'rgba(20, 10, 8, 0.18)');
      notchGrad.addColorStop(1, style === 'zepeto' ? skinSpec.shadowRgba(0, -36) : 'rgba(20, 10, 8, 0)');
      ctx.fillStyle = notchGrad;
      ctx.beginPath();
      ctx.ellipse(clavicleCx, notchY + fHeadH * 0.006, neckW * 0.12, fHeadH * 0.02, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Customizable Tops Catalog (Women's, Men's & Unisex) with Full Color Support
  const topStyle = appearance?.topStyle || 'Striped Tee + Draped Sweater';
  const primaryHex = appearance?.topColor || '#2563eb';
  const accentHex = appearance?.topAccentColor || '#ec4899';

  const colLeftX = isProfile ? cx - neckW * 0.72 : cx - neckW * (isThreeQuarter ? 0.84 : 0.72);
  const colRightX = isProfile ? cx + neckW * 0.84 : cx + neckW * (isThreeQuarter ? 0.62 : 0.72);
  const colStartY = shY + fHeadH * 0.015;
  const chestCenterX = isProfile ? cx - fHeadW * 0.34 : isThreeQuarter ? cx - neckW * 0.22 : cx;
  const shCapY = shY + fHeadH * 0.09;
  const deltoidY = shY + fHeadH * 0.22;

  const isSleevelessTop =
    topStyle === 'Athletic Tank / Singlet' ||
    topStyle === 'Silk Halter Top' ||
    topStyle === 'Off-Shoulder Ribbed Top';
  const isShortSleeveTop =
    topStyle === 'Striped Tee + Draped Sweater' ||
    topStyle === 'Striped Breton Tee' ||
    topStyle === 'Classic Crewneck Tee' ||
    topStyle === 'Henley Three-Button Tee' ||
    topStyle === 'Collared Polo Shirt' ||
    topStyle === 'Square-Neck Puffed Top';
  const sleeveHemY = shY + fHeadH * 0.42;

  const makeSkinArmGrad = (x1: number, x2: number) => {
    const ag = ctx.createLinearGradient(x1, shCapY, x2, bustBot);
    ag.addColorStop(0, shadeHexColor(skinHex, 6));
    ag.addColorStop(0.5, skinHex);
    ag.addColorStop(1, shadeHexColor(skinHex, skinSpec.shadowDepth - 6));
    return ag;
  };

  const makeFabricGrad = (baseHex: string) => {
    const g = ctx.createLinearGradient(cx - leftOffset, shY, cx + rightOffset, bustBot);
    g.addColorStop(0, shadeHexColor(baseHex, 10));
    g.addColorStop(0.45, baseHex);
    g.addColorStop(1, shadeHexColor(baseHex, -20));
    return g;
  };

  // Bare 3D shoulders & upper arms rendered underneath sleeveless & short-sleeve tops (!isProfile)
  if (!isProfile && (isSleevelessTop || isShortSleeveTop)) {
    const bareStartY = isShortSleeveTop ? sleeveHemY - fHeadH * 0.06 : shCapY;
    ctx.save();
    // Left arm
    ctx.fillStyle = makeSkinArmGrad(cx - leftOffset, cx - leftOffset * 0.62);
    ctx.beginPath();
    if (isSleevelessTop) {
      ctx.moveTo(colLeftX, colStartY);
      ctx.quadraticCurveTo(cx - leftOffset * 0.86, shY + fHeadH * 0.04, cx - leftOffset * 0.98, deltoidY);
    } else {
      ctx.moveTo(cx - leftOffset * 0.72, bareStartY);
      ctx.lineTo(cx - leftOffset * 0.99, bareStartY);
    }
    ctx.lineTo(cx - leftOffset * 0.97, bustBot);
    ctx.lineTo(cx - leftOffset * 0.64, bustBot);
    ctx.closePath();
    ctx.fill();

    // Right arm
    ctx.fillStyle = makeSkinArmGrad(cx + rightOffset * 0.62, cx + rightOffset);
    ctx.beginPath();
    if (isSleevelessTop) {
      ctx.moveTo(colRightX, colStartY);
      ctx.quadraticCurveTo(cx + rightOffset * 0.86, shY + fHeadH * 0.04, cx + rightOffset * 0.98, deltoidY);
    } else {
      ctx.moveTo(cx + rightOffset * 0.72, bareStartY);
      ctx.lineTo(cx + rightOffset * 0.99, bareStartY);
    }
    ctx.lineTo(cx + rightOffset * 0.97, bustBot);
    ctx.lineTo(cx + rightOffset * 0.64, bustBot);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  let dipFactor = 0.155;
  if (isRear) {
    dipFactor = 0.065;
  } else if (topStyle === 'Scoop Neck Blouse' || topStyle === 'Cropped Tank + Cardigan') {
    dipFactor = 0.245;
  } else if (topStyle === 'Sweetheart Knit Top') {
    dipFactor = 0.255;
  } else if (topStyle === 'V-Neck Sweater' || topStyle === 'Structured Blazer + Tee') {
    dipFactor = 0.285;
  } else if (topStyle === 'Off-Shoulder Ribbed Top') {
    dipFactor = 0.32;
  } else if (topStyle === 'Square-Neck Puffed Top') {
    dipFactor = 0.235;
  } else if (
    topStyle === 'Cosy Turtleneck' ||
    topStyle === 'Mandarin Collar Tunic' ||
    topStyle === 'Quarter-Zip Pullover' ||
    topStyle === 'Zip Track Jacket'
  ) {
    dipFactor = 0.05;
  }
  const colDipY = shY + fHeadH * dipFactor;

  const traceGarmentBody = () => {
    ctx.beginPath();
    if (isProfile) {
      // Anatomically aligned side profile thorax: gentle forward chest below chin, fuller back scapula
      const chestFrontX = cx - leftOffset;
      const chestApexY = shY + fHeadH * 0.34;
      const backApexX = cx + rightOffset;
      const backApexY = shY + fHeadH * 0.26;
      const frontColY = !isRear && topStyle === 'Off-Shoulder Ribbed Top' ? shY + fHeadH * 0.2 : colStartY + fHeadH * 0.06;

      ctx.moveTo(colLeftX, frontColY);
      ctx.quadraticCurveTo(chestFrontX * 0.99, shY + fHeadH * 0.16, chestFrontX, chestApexY);
      ctx.quadraticCurveTo(chestFrontX + fHeadW * 0.05, shY + fHeadH * 0.6, chestFrontX + fHeadW * 0.07, bustBot);
      ctx.lineTo(backApexX - fHeadW * 0.08, bustBot);
      ctx.quadraticCurveTo(backApexX, shY + fHeadH * 0.56, backApexX, backApexY);
      ctx.quadraticCurveTo(backApexX * 0.94, shY + fHeadH * 0.06, colRightX, colStartY);
      ctx.quadraticCurveTo(cx, colStartY + fHeadH * 0.09, colLeftX, frontColY);
      ctx.closePath();
      return;
    }

    if (!isRear && topStyle === 'Off-Shoulder Ribbed Top') {
      const dropY = shY + fHeadH * 0.21;
      ctx.moveTo(cx - leftOffset * 0.86, dropY);
      ctx.quadraticCurveTo(chestCenterX, dropY + fHeadH * 0.11, cx + rightOffset * 0.86, dropY);
      ctx.quadraticCurveTo(cx + rightOffset * 0.72, shY + fHeadH * 0.5, cx + rightOffset * 0.68, bustBot);
      ctx.lineTo(cx - leftOffset * 0.68, bustBot);
      ctx.quadraticCurveTo(cx - leftOffset * 0.72, shY + fHeadH * 0.5, cx - leftOffset * 0.86, dropY);
      ctx.closePath();
      return;
    }
    if (!isRear && topStyle === 'Silk Halter Top') {
      const haltW = neckW * 0.85;
      ctx.moveTo(chestCenterX - neckW * 0.24, colStartY - fHeadH * 0.04);
      ctx.lineTo(chestCenterX + neckW * 0.24, colStartY - fHeadH * 0.04);
      ctx.quadraticCurveTo(chestCenterX + haltW * 1.12, shY + fHeadH * 0.36, cx + rightOffset * 0.66, bustBot);
      ctx.lineTo(cx - leftOffset * 0.66, bustBot);
      ctx.quadraticCurveTo(chestCenterX - haltW * 1.12, shY + fHeadH * 0.36, chestCenterX - neckW * 0.24, colStartY - fHeadH * 0.04);
      ctx.closePath();
      return;
    }
    if (topStyle === 'Athletic Tank / Singlet') {
      const strapHalf = neckW * 1.16;
      ctx.moveTo(colLeftX, colStartY);
      ctx.lineTo(cx - strapHalf, shY + fHeadH * 0.045);
      ctx.quadraticCurveTo(cx - strapHalf * 0.88, shY + fHeadH * 0.32, cx - leftOffset * 0.68, bustBot);
      ctx.lineTo(cx + rightOffset * 0.68, bustBot);
      ctx.quadraticCurveTo(cx + strapHalf * 0.88, shY + fHeadH * 0.32, cx + strapHalf, shY + fHeadH * 0.045);
      ctx.lineTo(colRightX, colStartY);
      ctx.quadraticCurveTo(chestCenterX, colDipY + fHeadH * 0.05, colLeftX, colStartY);
      ctx.closePath();
      return;
    }

    if (isShortSleeveTop) {
      // Natural shoulder shelf -> rounded short sleeve hem -> tapered torso waist!
      const puffLift = topStyle === 'Square-Neck Puffed Top' ? -fHeadH * 0.025 : 0;
      ctx.moveTo(colLeftX, colStartY);
      ctx.quadraticCurveTo(cx - leftOffset * 0.56, shY + fHeadH * 0.045 + puffLift, cx - leftOffset * 0.89, shCapY + puffLift);
      ctx.quadraticCurveTo(cx - leftOffset * 1.02, deltoidY, cx - leftOffset * 1.01, sleeveHemY);
      ctx.lineTo(cx - leftOffset * 0.72, sleeveHemY - fHeadH * 0.02);
      ctx.quadraticCurveTo(cx - leftOffset * 0.7, shY + fHeadH * 0.66, cx - leftOffset * 0.68, bustBot);
      ctx.lineTo(cx + rightOffset * 0.68, bustBot);
      ctx.quadraticCurveTo(cx + rightOffset * 0.7, shY + fHeadH * 0.66, cx + rightOffset * 0.72, sleeveHemY - fHeadH * 0.02);
      ctx.lineTo(cx + rightOffset * 1.01, sleeveHemY);
      ctx.quadraticCurveTo(cx + rightOffset * 1.02, deltoidY, cx + rightOffset * 0.89, shCapY + puffLift);
      ctx.quadraticCurveTo(cx + rightOffset * 0.56, shY + fHeadH * 0.045 + puffLift, colRightX, colStartY);
    } else {
      // Long-sleeve / tailored outer garment silhouette with rounded deltoid shoulders + relaxed vertical arms
      ctx.moveTo(colLeftX, colStartY);
      ctx.quadraticCurveTo(cx - leftOffset * 0.54, shY + fHeadH * 0.04, cx - leftOffset * 0.88, shCapY);
      ctx.quadraticCurveTo(cx - leftOffset * 1.02, deltoidY, cx - leftOffset * 0.99, bustBot);
      ctx.lineTo(cx + rightOffset * 0.99, bustBot);
      ctx.quadraticCurveTo(cx + rightOffset * 1.02, deltoidY, cx + rightOffset * 0.88, shCapY);
      ctx.quadraticCurveTo(cx + rightOffset * 0.54, shY + fHeadH * 0.04, colRightX, colStartY);
    }

    if (!isRear && topStyle === 'Square-Neck Puffed Top') {
      ctx.lineTo(colRightX - neckW * 0.08, colDipY);
      ctx.lineTo(colLeftX + neckW * 0.08, colDipY);
    } else if (!isRear && topStyle === 'Sweetheart Knit Top') {
      ctx.quadraticCurveTo(cx + neckW * 0.35, colDipY + fHeadH * 0.04, chestCenterX, colDipY);
      ctx.quadraticCurveTo(cx - neckW * 0.35, colDipY + fHeadH * 0.04, colLeftX, colStartY);
    } else if (!isRear && topStyle === 'V-Neck Sweater') {
      ctx.lineTo(chestCenterX, colDipY + fHeadH * 0.06);
    } else {
      ctx.quadraticCurveTo(chestCenterX, colDipY, colLeftX, colStartY);
    }
    ctx.closePath();
  };

  // Base Top Fill
  const isStripedDraped = topStyle === 'Striped Tee + Draped Sweater';
  const isBreton = topStyle === 'Striped Breton Tee';
  const isLayeredOpen =
    topStyle === 'Cropped Tank + Cardigan' ||
    topStyle === 'Open Cardigan + Inner Tee' ||
    topStyle === 'Structured Blazer + Tee';

  if (isStripedDraped) {
    ctx.save();
    traceGarmentBody();
    ctx.fillStyle = makeFabricGrad('#f8fafc');
    ctx.fill();
    ctx.clip();
    const stripePitch = Math.max(8, fHeadH * 0.072);
    ctx.fillStyle = primaryHex;
    for (let sy = colStartY - fHeadH * 0.02; sy < bustBot; sy += stripePitch) {
      ctx.fillRect(cx - leftOffset - 12, sy, leftOffset + rightOffset + 24, stripePitch * 0.44);
    }
    ctx.restore();
  } else if (isBreton) {
    ctx.save();
    traceGarmentBody();
    ctx.fillStyle = makeFabricGrad(accentHex);
    ctx.fill();
    ctx.clip();
    const stripePitch = Math.max(8, fHeadH * 0.075);
    ctx.fillStyle = primaryHex;
    for (let sy = colStartY - fHeadH * 0.02; sy < bustBot; sy += stripePitch) {
      ctx.fillRect(cx - leftOffset - 12, sy, leftOffset + rightOffset + 24, stripePitch * 0.46);
    }
    ctx.restore();
  } else if (isLayeredOpen) {
    ctx.save();
    traceGarmentBody();
    ctx.fillStyle = makeFabricGrad(accentHex);
    ctx.fill();
    ctx.restore();

    if (!isRear && !isProfile) {
      const gapHalf = topStyle === 'Structured Blazer + Tee' ? neckW * 0.34 : neckW * 0.42;
      ctx.save();
      ctx.fillStyle = makeFabricGrad(primaryHex);
      // Left panel
      ctx.beginPath();
      ctx.moveTo(colLeftX, colStartY);
      ctx.quadraticCurveTo(cx - leftOffset * 0.54, shY + fHeadH * 0.04, cx - leftOffset * 0.88, shCapY);
      ctx.quadraticCurveTo(cx - leftOffset * 1.02, deltoidY, cx - leftOffset * 0.99, bustBot);
      ctx.lineTo(chestCenterX - gapHalf * 0.72, bustBot);
      ctx.quadraticCurveTo(chestCenterX - gapHalf * 0.9, shY + fHeadH * 0.25, colLeftX + neckW * 0.14, colStartY);
      ctx.closePath();
      ctx.fill();
      // Right panel
      ctx.beginPath();
      ctx.moveTo(colRightX, colStartY);
      ctx.quadraticCurveTo(cx + rightOffset * 0.54, shY + fHeadH * 0.04, cx + rightOffset * 0.88, shCapY);
      ctx.quadraticCurveTo(cx + rightOffset * 1.02, deltoidY, cx + rightOffset * 0.99, bustBot);
      ctx.lineTo(chestCenterX + gapHalf * 0.72, bustBot);
      ctx.quadraticCurveTo(chestCenterX + gapHalf * 0.9, shY + fHeadH * 0.25, colRightX - neckW * 0.14, colStartY);
      ctx.closePath();
      ctx.fill();

      if (topStyle === 'Structured Blazer + Tee') {
        ctx.fillStyle = shadeHexColor(primaryHex, 12);
        [-1, 1].forEach((dir) => {
          ctx.beginPath();
          ctx.moveTo(chestCenterX + dir * neckW * 0.56, colStartY + fHeadH * 0.01);
          ctx.lineTo(chestCenterX + dir * neckW * 0.92, shY + fHeadH * 0.22);
          ctx.lineTo(chestCenterX + dir * gapHalf * 0.74, bustBot - fHeadH * 0.08);
          ctx.lineTo(chestCenterX + dir * gapHalf * 0.68, shY + fHeadH * 0.24);
          ctx.closePath();
          ctx.fill();
        });
      }
      ctx.restore();
    } else {
      ctx.save();
      traceGarmentBody();
      ctx.fillStyle = makeFabricGrad(primaryHex);
      ctx.fill();
      ctx.restore();
    }
  } else {
    ctx.save();
    traceGarmentBody();
    ctx.fillStyle = makeFabricGrad(primaryHex);
    ctx.fill();
    ctx.restore();
  }

  // Subtle 3D arm-to-torso inner shadow creases (!isProfile, !isSleevelessTop)
  if (!isProfile && !isSleevelessTop) {
    ctx.save();
    ctx.strokeStyle = 'rgba(16, 12, 18, 0.2)';
    ctx.lineWidth = Math.max(1.2, fHeadW * 0.015);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - leftOffset * 0.7, shY + fHeadH * 0.24);
    ctx.quadraticCurveTo(cx - leftOffset * 0.72, shY + fHeadH * 0.42, cx - leftOffset * 0.69, isShortSleeveTop ? sleeveHemY - fHeadH * 0.02 : bustBot);
    ctx.moveTo(cx + rightOffset * 0.7, shY + fHeadH * 0.24);
    ctx.quadraticCurveTo(cx + rightOffset * 0.72, shY + fHeadH * 0.42, cx + rightOffset * 0.69, isShortSleeveTop ? sleeveHemY - fHeadH * 0.02 : bustBot);
    ctx.stroke();
    ctx.restore();
  }

  // Detail & Accent Layers per TopPreset
  ctx.save();
  if (topStyle === 'Striped Tee + Draped Sweater') {
    const swGrad = ctx.createLinearGradient(cx - leftOffset, shY, cx + rightOffset, shY + fHeadH * 0.45);
    swGrad.addColorStop(0, shadeHexColor(accentHex, 14));
    swGrad.addColorStop(0.5, accentHex);
    swGrad.addColorStop(1, shadeHexColor(accentHex, -18));

    if (isProfile) {
      // Profile shoulder wrap + dangling back/front sweater sleeve
      ctx.fillStyle = swGrad;
      ctx.beginPath();
      ctx.moveTo(colLeftX - fHeadW * 0.02, colStartY + fHeadH * 0.05);
      ctx.quadraticCurveTo(cx + fHeadW * 0.04, colStartY - fHeadH * 0.02, cx + rightOffset * 0.88, shY + fHeadH * 0.16);
      ctx.quadraticCurveTo(cx + rightOffset * 0.7, shY + fHeadH * 0.34, cx - leftOffset * 0.56, shY + fHeadH * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shadeHexColor(accentHex, -8);
      ctx.beginPath();
      ctx.roundRect(cx - leftOffset * 0.64, shY + fHeadH * 0.16, neckW * 0.36, fHeadH * 0.4, 6);
      ctx.fill();
    } else if (isRear) {
      ctx.fillStyle = swGrad;
      ctx.beginPath();
      ctx.moveTo(cx - leftOffset * 0.84, shY + fHeadH * 0.08);
      ctx.quadraticCurveTo(cx - neckW * 0.72, colStartY - fHeadH * 0.02, cx, colStartY + fHeadH * 0.02);
      ctx.quadraticCurveTo(cx + neckW * 0.72, colStartY - fHeadH * 0.02, cx + rightOffset * 0.84, shY + fHeadH * 0.08);
      ctx.quadraticCurveTo(cx + rightOffset * 0.7, shY + fHeadH * 0.34, cx, shY + fHeadH * 0.38);
      ctx.quadraticCurveTo(cx - leftOffset * 0.7, shY + fHeadH * 0.34, cx - leftOffset * 0.84, shY + fHeadH * 0.08);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = swGrad;
      ctx.beginPath();
      ctx.moveTo(cx - leftOffset * 0.82, shCapY);
      ctx.quadraticCurveTo(colLeftX - neckW * 0.14, colStartY - fHeadH * 0.03, chestCenterX, shY + fHeadH * 0.14);
      ctx.quadraticCurveTo(colRightX + neckW * 0.14, colStartY - fHeadH * 0.03, cx + rightOffset * 0.82, shCapY);
      ctx.quadraticCurveTo(cx + rightOffset * 0.64, shY + fHeadH * 0.25, chestCenterX + neckW * 0.28, shY + fHeadH * 0.23);
      ctx.lineTo(chestCenterX - neckW * 0.28, shY + fHeadH * 0.23);
      ctx.quadraticCurveTo(cx - leftOffset * 0.64, shY + fHeadH * 0.25, cx - leftOffset * 0.82, shCapY);
      ctx.closePath();
      ctx.fill();

      const sleeveTopY = shY + fHeadH * 0.16;
      const sleeveBotY = Math.min(bustBot - fHeadH * 0.04, shY + fHeadH * 0.62);
      [-1, 1].forEach((dir) => {
        ctx.fillStyle = shadeHexColor(accentHex, dir === -1 ? 6 : -8);
        ctx.beginPath();
        ctx.roundRect(
          chestCenterX + dir * neckW * 0.22 - neckW * 0.18,
          sleeveTopY,
          neckW * 0.36,
          sleeveBotY - sleeveTopY - (dir === 1 ? fHeadH * 0.06 : 0),
          6,
        );
        ctx.fill();
        ctx.strokeStyle = shadeHexColor(accentHex, -22);
        ctx.lineWidth = 1.1;
        const cuffY = sleeveBotY - (dir === 1 ? fHeadH * 0.06 : 0) - fHeadH * 0.09;
        ctx.beginPath();
        ctx.moveTo(chestCenterX + dir * neckW * 0.22 - neckW * 0.17, cuffY);
        ctx.lineTo(chestCenterX + dir * neckW * 0.22 + neckW * 0.17, cuffY);
        ctx.stroke();
      });

      ctx.fillStyle = shadeHexColor(accentHex, 10);
      ctx.beginPath();
      ctx.roundRect(chestCenterX - neckW * 0.24, shY + fHeadH * 0.11, neckW * 0.48, fHeadH * 0.13, 8);
      ctx.fill();
    }
  } else if (topStyle === 'Varsity Bomber Jacket') {
    if (!isProfile) {
      ctx.fillStyle = makeFabricGrad(accentHex);
      ctx.beginPath();
      ctx.moveTo(cx - leftOffset * 0.68, shY + fHeadH * 0.06);
      ctx.quadraticCurveTo(cx - leftOffset * 0.92, shCapY, cx - leftOffset * 1.01, deltoidY);
      ctx.lineTo(cx - leftOffset * 0.99, bustBot);
      ctx.lineTo(cx - leftOffset * 0.68, bustBot);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx + rightOffset * 0.68, shY + fHeadH * 0.06);
      ctx.quadraticCurveTo(cx + rightOffset * 0.92, shCapY, cx + rightOffset * 1.01, deltoidY);
      ctx.lineTo(cx + rightOffset * 0.99, bustBot);
      ctx.lineTo(cx + rightOffset * 0.68, bustBot);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = Math.max(3, fHeadH * 0.036);
    ctx.beginPath();
    ctx.moveTo(colLeftX, colStartY);
    ctx.quadraticCurveTo(chestCenterX, colDipY, colRightX, colStartY);
    ctx.stroke();
    if (!isRear && !isProfile) {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(chestCenterX, colDipY);
      ctx.lineTo(chestCenterX, bustBot);
      ctx.stroke();
    }
  } else if (topStyle === 'Pullover Hoodie') {
    const hoodCx = isProfile ? cx + neckW * 0.06 : chestCenterX;
    ctx.fillStyle = shadeHexColor(primaryHex, -12);
    ctx.beginPath();
    ctx.ellipse(hoodCx, colStartY + fHeadH * 0.08, neckW * (isProfile ? 0.95 : 1.18), fHeadH * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = makeFabricGrad(primaryHex);
    ctx.beginPath();
    ctx.ellipse(hoodCx, colStartY + fHeadH * 0.04, neckW * (isProfile ? 0.84 : 1.02), fHeadH * 0.095, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!isRear && !isProfile) {
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = Math.max(1.8, neckW * 0.045);
      ctx.lineCap = 'round';
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.moveTo(chestCenterX + dir * neckW * 0.16, colDipY - fHeadH * 0.02);
        ctx.quadraticCurveTo(chestCenterX + dir * neckW * 0.2, shY + fHeadH * 0.34, chestCenterX + dir * neckW * 0.15, shY + fHeadH * 0.45);
        ctx.stroke();
      });
    }
  } else if (topStyle === 'Cosy Turtleneck') {
    const turtleTop = neckTop + (shY - neckTop) * 0.36;
    ctx.fillStyle = makeFabricGrad(primaryHex);
    ctx.beginPath();
    ctx.roundRect(neckLeftBase * 0.4 + cx * 0.6 - neckW * 0.5, turtleTop, neckW * (isProfile ? 1.08 : 1.24), shY - turtleTop + fHeadH * 0.12, 10);
    ctx.fill();
    ctx.strokeStyle = shadeHexColor(primaryHex, -22);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - neckW * 0.56, turtleTop + (shY - turtleTop) * 0.55);
    ctx.quadraticCurveTo(cx, turtleTop + (shY - turtleTop) * 0.72, cx + neckW * 0.56, turtleTop + (shY - turtleTop) * 0.55);
    ctx.stroke();
  } else if (
    topStyle === 'Classic Button-Down Shirt' ||
    topStyle === 'Denim Collar Shirt' ||
    topStyle === 'Collared Polo Shirt' ||
    topStyle === 'Peter Pan Collar Blouse'
  ) {
    if (!isRear && !isProfile) {
      const collarColor = topStyle === 'Peter Pan Collar Blouse' ? accentHex : shadeHexColor(primaryHex, 12);
      ctx.fillStyle = collarColor;
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        if (topStyle === 'Peter Pan Collar Blouse') {
          ctx.ellipse(chestCenterX + dir * neckW * 0.44, colStartY + fHeadH * 0.1, neckW * 0.42, fHeadH * 0.09, dir * -0.25, 0, Math.PI * 2);
        } else {
          ctx.moveTo(chestCenterX + dir * neckW * 0.08, colStartY + fHeadH * 0.09);
          ctx.lineTo(chestCenterX + dir * neckW * 0.82, colStartY + fHeadH * 0.03);
          ctx.lineTo(chestCenterX + dir * neckW * 0.52, colStartY + fHeadH * 0.22);
          ctx.closePath();
        }
        ctx.fill();
      });

      if (topStyle === 'Classic Button-Down Shirt' || topStyle === 'Denim Collar Shirt' || topStyle === 'Collared Polo Shirt') {
        const placketEnd = topStyle === 'Collared Polo Shirt' ? shY + fHeadH * 0.36 : bustBot;
        ctx.strokeStyle = topStyle === 'Denim Collar Shirt' ? accentHex : shadeHexColor(primaryHex, -24);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(chestCenterX, colStartY + fHeadH * 0.1);
        ctx.lineTo(chestCenterX, placketEnd);
        ctx.stroke();
        const btnCount = topStyle === 'Collared Polo Shirt' ? 2 : 3;
        ctx.fillStyle = accentHex;
        for (let b = 0; b < btnCount; b++) {
          ctx.beginPath();
          ctx.arc(chestCenterX, colStartY + fHeadH * (0.19 + b * 0.12), Math.max(2, neckW * 0.042), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (topStyle === 'Collared Polo Shirt') {
        ctx.fillStyle = accentHex;
        ctx.beginPath();
        ctx.arc(chestCenterX + neckW * 0.72, shY + fHeadH * 0.32, Math.max(3, neckW * 0.075), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (topStyle === 'Henley Three-Button Tee' || topStyle === 'Mandarin Collar Tunic') {
    if (!isRear && !isProfile) {
      if (topStyle === 'Mandarin Collar Tunic') {
        ctx.fillStyle = shadeHexColor(primaryHex, 10);
        ctx.beginPath();
        ctx.roundRect(cx - neckW * 0.68, colStartY - fHeadH * 0.06, neckW * 1.36, fHeadH * 0.12, 6);
        ctx.fill();
      }
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(chestCenterX, colDipY - fHeadH * 0.02);
      ctx.lineTo(chestCenterX, shY + fHeadH * 0.42);
      ctx.stroke();
      ctx.fillStyle = accentHex;
      for (let b = 0; b < 3; b++) {
        ctx.beginPath();
        ctx.arc(chestCenterX, shY + fHeadH * (0.18 + b * 0.095), Math.max(1.8, neckW * 0.038), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (topStyle === 'Zip Track Jacket' || topStyle === 'Quarter-Zip Pullover') {
    ctx.fillStyle = shadeHexColor(primaryHex, 10);
    ctx.beginPath();
    ctx.roundRect(cx - neckW * 0.7, colStartY - fHeadH * 0.08, neckW * 1.4, fHeadH * 0.14, 6);
    ctx.fill();
    if (!isRear && !isProfile) {
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(chestCenterX, colStartY - fHeadH * 0.05);
      ctx.lineTo(chestCenterX, topStyle === 'Quarter-Zip Pullover' ? shY + fHeadH * 0.36 : bustBot);
      ctx.stroke();
    }
    if (topStyle === 'Zip Track Jacket' && !isProfile) {
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = Math.max(3.5, neckW * 0.08);
      ctx.beginPath();
      ctx.moveTo(colLeftX - neckW * 0.18, colStartY + fHeadH * 0.02);
      ctx.lineTo(cx - leftOffset * 0.92, bustBot - fHeadH * 0.25);
      ctx.moveTo(colRightX + neckW * 0.18, colStartY + fHeadH * 0.02);
      ctx.lineTo(cx + rightOffset * 0.92, bustBot - fHeadH * 0.25);
      ctx.stroke();
    }
  } else if (topStyle === 'Off-Shoulder Ribbed Top') {
    if (!isProfile) {
      const dropY = shY + fHeadH * 0.21;
      ctx.fillStyle = shadeHexColor(primaryHex, 8);
      ctx.beginPath();
      ctx.moveTo(cx - leftOffset * 0.86, dropY);
      ctx.quadraticCurveTo(chestCenterX, dropY + fHeadH * 0.11, cx + rightOffset * 0.86, dropY);
      ctx.lineTo(cx + rightOffset * 0.84, dropY + fHeadH * 0.13);
      ctx.quadraticCurveTo(chestCenterX, dropY + fHeadH * 0.24, cx - leftOffset * 0.84, dropY + fHeadH * 0.13);
      ctx.closePath();
      ctx.fill();
    }
  } else if (!isProfile) {
    ctx.strokeStyle =
      topStyle === 'V-Neck Sweater' || topStyle === 'Athletic Tank / Singlet'
        ? accentHex
        : 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = topStyle === 'V-Neck Sweater' ? 3.2 : 2.0;
    ctx.beginPath();
    if (!isRear && topStyle === 'V-Neck Sweater') {
      ctx.moveTo(colLeftX, colStartY);
      ctx.lineTo(chestCenterX, colDipY + fHeadH * 0.06);
      ctx.lineTo(colRightX, colStartY);
    } else if (!isRear && topStyle === 'Square-Neck Puffed Top') {
      ctx.moveTo(colLeftX + neckW * 0.08, colStartY);
      ctx.lineTo(colLeftX + neckW * 0.08, colDipY);
      ctx.lineTo(colRightX - neckW * 0.08, colDipY);
      ctx.lineTo(colRightX - neckW * 0.08, colStartY);
    } else if (topStyle !== 'Silk Halter Top') {
      ctx.moveTo(colLeftX, colStartY);
      ctx.quadraticCurveTo(chestCenterX, colDipY, colRightX, colStartY);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Side-profile sculpted near shoulder & upper arm/sleeve cylinder overlapping the thorax
  if (isProfile) {
    const armCx = cx + fHeadW * 0.08;
    const armHalf = fHeadW * 0.195 * shoulderMult;
    const armTopY = shY + fHeadH * 0.1;

    // Bare skin forearm below short/sleeveless sleeve if applicable
    if (isSleevelessTop || isShortSleeveTop) {
      const bareArmY = isSleevelessTop ? armTopY : sleeveHemY - fHeadH * 0.04;
      ctx.fillStyle = makeSkinArmGrad(armCx - armHalf, armCx + armHalf);
      ctx.beginPath();
      ctx.ellipse(armCx, bareArmY + fHeadH * 0.04, armHalf * 0.96, fHeadH * 0.11, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(armCx + armHalf * 0.88, bustBot);
      ctx.lineTo(armCx - armHalf * 0.88, bustBot);
      ctx.closePath();
      ctx.fill();
    }

    // Profile sleeve cap (short sleeve, full sleeve, or open sleeve)
    if (!isSleevelessTop) {
      const sleeveBaseColor = isStripedDraped ? '#f8fafc' : isBreton ? accentHex : primaryHex;
      const sleeveBotY = isShortSleeveTop ? sleeveHemY : bustBot;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(armCx, armTopY + fHeadH * 0.08, armHalf * 1.06, fHeadH * 0.12, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(armCx + armHalf * 0.98, sleeveBotY);
      ctx.lineTo(armCx - armHalf * 0.98, sleeveBotY);
      ctx.closePath();
      ctx.fillStyle = makeFabricGrad(sleeveBaseColor);
      ctx.fill();

      if (isStripedDraped || isBreton) {
        ctx.clip();
        const stripePitch = Math.max(8, fHeadH * 0.072);
        ctx.fillStyle = primaryHex;
        for (let sy = colStartY - fHeadH * 0.02; sy < sleeveBotY; sy += stripePitch) {
          ctx.fillRect(armCx - armHalf * 1.2, sy, armHalf * 2.4, stripePitch * 0.45);
        }
      }
      ctx.restore();
    }

    // Soft arm contour shadow separating shoulder/arm from torso
    ctx.strokeStyle = 'rgba(14, 10, 16, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(armCx - armHalf * 0.96, armTopY + fHeadH * 0.12);
    ctx.lineTo(armCx - armHalf * 0.9, bustBot);
    ctx.stroke();
  }

  // Style-synchronized ink outlines on neck, garment silhouette & collar
  const neckGarmentSpec = getDrawingStyleSpec(style);
  if (style !== 'zepeto' && style !== 'atelier') {
    ctx.save();
    ctx.strokeStyle = neckGarmentSpec.outlineColor(skinHex);
    ctx.lineWidth = Math.max(1.05, neckGarmentSpec.outlineWidth * 0.88);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(neckLeftTop, neckTop + fHeadH * 0.04);
    ctx.quadraticCurveTo(
      isProfile ? cx - neckW * 0.66 : cx - neckW * 0.52,
      neckMidY,
      neckLeftBase,
      shY + fHeadH * 0.03,
    );
    ctx.moveTo(neckRightTop, neckTopBackY + fHeadH * 0.03);
    ctx.quadraticCurveTo(
      isProfile ? cx + neckW * 0.62 : cx + neckW * 0.52,
      neckMidY,
      neckRightBase,
      shY + fHeadH * 0.03,
    );
    ctx.stroke();

    traceGarmentBody();
    ctx.strokeStyle = style === 'cartoonNetwork' || style === 'nickelodeon' || style === 'comic'
      ? neckGarmentSpec.outlineColor(primaryHex)
      : style === 'indie'
      ? '#241b18'
      : shadeHexColor(primaryHex, -46);
    ctx.lineWidth = Math.max(1.1, neckGarmentSpec.outlineWidth * 0.9);
    ctx.stroke();
    ctx.restore();
  }

  // Anatomical Submental Cast Shadow from Chin/Mandible onto upper neck (crisp V/U ZEPETO 3D neck separation)
  const shadowCx = isProfile ? cx - neckW * 0.16 : isThreeQuarter ? cx - neckW * 0.1 : cx;
  const jawShadow = ctx.createRadialGradient(
    shadowCx,
    neckTop + fHeadH * 0.048,
    neckW * 0.08,
    shadowCx,
    neckTop + fHeadH * 0.085,
    neckW * 0.72,
  );
  jawShadow.addColorStop(0, style === 'zepeto' ? 'rgba(26, 10, 8, 0.56)' : style === 'cartoonNetwork' ? 'rgba(18, 8, 6, 0.36)' : 'rgba(18, 8, 6, 0.28)');
  jawShadow.addColorStop(0.58, style === 'zepeto' ? 'rgba(26, 10, 8, 0.28)' : 'rgba(18, 8, 6, 0.12)');
  jawShadow.addColorStop(1, 'rgba(18, 8, 6, 0)');
  ctx.fillStyle = jawShadow;
  ctx.beginPath();
  ctx.ellipse(shadowCx, neckTop + fHeadH * 0.078, neckW * 0.66, fHeadH * 0.108, 0, 0, Math.PI * 2);
  ctx.fill();
}

function traceAlmondEyePath(
  ctx: CanvasRenderingContext2D,
  eyeW: number,
  curEyeH: number,
  medialDir: number,
  aspectMode: DrawingStyleSpec['eyeAspectMode'] = 'natural',
) {
  // medialDir = -1 when inner canthus is on left (viewer's right eye), +1 when inner canthus is on right (viewer's left eye)
  const hw = eyeW * 0.54;
  const hh = Math.max(1.5, curEyeH * 0.56);
  const innerX = medialDir * hw * 0.98;
  const outerX = -medialDir * hw;

  if (aspectMode === 'cnGeometric') {
    // Crisp Cartoon Network geometric D-shape / bold rounded rectilinear eye socket
    const w = hw * 1.92;
    const h = hh * 1.92;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.52, w, h, Math.min(w * 0.42, h * 0.44));
    return;
  }

  if (aspectMode === 'nickToon' || aspectMode === 'disneyRound') {
    // Tall rounded dome animation eye with friendly soft lower lid curve
    ctx.beginPath();
    ctx.moveTo(innerX * 0.92, hh * 0.14);
    ctx.bezierCurveTo(
      medialDir * hw * 0.52,
      -hh * 1.24,
      -medialDir * hw * 0.42,
      -hh * 1.18,
      outerX * 0.96,
      hh * 0.04,
    );
    ctx.bezierCurveTo(
      -medialDir * hw * 0.36,
      hh * 1.06,
      medialDir * hw * 0.48,
      hh * 1.08,
      innerX * 0.92,
      hh * 0.14,
    );
    ctx.closePath();
    return;
  }

  if (aspectMode === 'manhuaPhoenix') {
    // Lifted outer danfeng phoenix eye corner
    ctx.beginPath();
    ctx.moveTo(innerX, hh * 0.18);
    ctx.bezierCurveTo(
      medialDir * hw * 0.42,
      -hh * 1.14,
      -medialDir * hw * 0.34,
      -hh * 1.12,
      outerX,
      -hh * 0.24,
    );
    ctx.bezierCurveTo(
      -medialDir * hw * 0.32,
      hh * 0.86,
      medialDir * hw * 0.44,
      hh * 1.02,
      innerX,
      hh * 0.18,
    );
    ctx.closePath();
    return;
  }

  if (aspectMode === 'animeTall' || aspectMode === 'chibiBig') {
    // Tall upright rounded oval anime/chibi window
    ctx.beginPath();
    ctx.moveTo(innerX * 0.94, hh * 0.12);
    ctx.bezierCurveTo(
      medialDir * hw * 0.5,
      -hh * 1.2,
      -medialDir * hw * 0.38,
      -hh * 1.16,
      outerX * 0.98,
      -hh * 0.06,
    );
    ctx.bezierCurveTo(
      -medialDir * hw * 0.36,
      hh * 1.04,
      medialDir * hw * 0.46,
      hh * 1.06,
      innerX * 0.94,
      hh * 0.12,
    );
    ctx.closePath();
    return;
  }

  if (aspectMode === 'indieEditorial') {
    // Slightly straighter heavy-lidded upper edge + soulful lower arc
    ctx.beginPath();
    ctx.moveTo(innerX, hh * 0.08);
    ctx.bezierCurveTo(
      medialDir * hw * 0.44,
      -hh * 0.86,
      -medialDir * hw * 0.32,
      -hh * 0.82,
      outerX,
      -hh * 0.1,
    );
    ctx.bezierCurveTo(
      -medialDir * hw * 0.35,
      hh * 0.98,
      medialDir * hw * 0.46,
      hh * 0.98,
      innerX,
      hh * 0.08,
    );
    ctx.closePath();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(innerX, hh * 0.08);
  ctx.bezierCurveTo(
    medialDir * hw * 0.45,
    -hh * 1.15,
    -medialDir * hw * 0.32,
    -hh * 1.02,
    outerX,
    -hh * 0.06,
  );
  ctx.bezierCurveTo(
    -medialDir * hw * 0.35,
    hh * 0.96,
    medialDir * hw * 0.46,
    hh * 0.98,
    innerX,
    hh * 0.08,
  );
  ctx.closePath();
}

function drawRealisticIrisAndPupil(
  ctx: CanvasRenderingContext2D,
  irisX: number,
  irisY: number,
  irisR: number,
  eyeHex: string,
  style: DrawingStyle,
) {
  const isRealistic = style === 'atelier' || style === 'zepeto';
  const isHybridZepeto = style === 'zepeto';
  const isAnime = style === 'anime' || style === 'chibi';
  const isComic = style === 'comic';

  if (style === 'cartoonNetwork') {
    // Bold solid flat-color iris + solid black pupil + single bright graphic dot
    ctx.fillStyle = eyeHex;
    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR * 0.96, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = Math.max(1.35, irisR * 0.16);
    ctx.stroke();

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(irisX - irisR * 0.28, irisY - irisR * 0.28, Math.max(1.2, irisR * 0.24), 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (style === 'nickelodeon') {
    // High-bounce saturated 2-tone toon iris + big lively pupil + bold white catchlight
    const nickGrad = ctx.createLinearGradient(irisX, irisY - irisR, irisX, irisY + irisR);
    nickGrad.addColorStop(0, shadeHexColor(eyeHex, -12));
    nickGrad.addColorStop(0.55, eyeHex);
    nickGrad.addColorStop(1, shadeHexColor(eyeHex, 28));
    ctx.fillStyle = nickGrad;
    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#101016';
    ctx.lineWidth = Math.max(1.2, irisR * 0.14);
    ctx.stroke();

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.ellipse(irisX, irisY, irisR * 0.5, irisR * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(irisX - irisR * 0.3, irisY - irisR * 0.32, Math.max(1.3, irisR * 0.26), Math.max(1.1, irisR * 0.22), -0.3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (style === 'manhwa' || style === 'manhua') {
    // Multi-stop luminous jewel webtoon/manhua iris with crisp inner highlight ring & diamond sparkle
    const isManhua = style === 'manhua';
    const jewelGrad = ctx.createLinearGradient(irisX, irisY - irisR, irisX, irisY + irisR);
    jewelGrad.addColorStop(0, shadeHexColor(eyeHex, -46));
    jewelGrad.addColorStop(0.42, eyeHex);
    jewelGrad.addColorStop(0.84, shadeHexColor(eyeHex, isManhua ? 48 : 42));
    jewelGrad.addColorStop(1, shadeHexColor(eyeHex, 58));
    ctx.fillStyle = jewelGrad;
    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR, 0, Math.PI * 2);
    ctx.fill();

    // Inner jewel glow ring
    ctx.strokeStyle = shadeHexColor(eyeHex, 56);
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = Math.max(0.9, irisR * 0.12);
    ctx.beginPath();
    ctx.arc(irisX, irisY + irisR * 0.08, irisR * 0.62, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = shadeHexColor(eyeHex, -58);
    ctx.lineWidth = Math.max(1.0, irisR * 0.15);
    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#09070d';
    ctx.beginPath();
    ctx.arc(irisX, irisY - irisR * 0.03, irisR * 0.39, 0, Math.PI * 2);
    ctx.fill();

    // Jewel catchlights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
    ctx.beginPath();
    ctx.ellipse(irisX - irisR * 0.3, irisY - irisR * 0.32, Math.max(1.2, irisR * 0.22), Math.max(0.95, irisR * 0.17), -0.35, 0, Math.PI * 2);
    ctx.fill();

    if (isManhua) {
      // 4-point diamond star glint inside manhua iris
      const sx = irisX + irisR * 0.32;
      const sy = irisY + irisR * 0.24;
      const sr = Math.max(1.2, irisR * 0.2);
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr);
      ctx.lineTo(sx + sr * 0.32, sy - sr * 0.32);
      ctx.lineTo(sx + sr, sy);
      ctx.lineTo(sx + sr * 0.32, sy + sr * 0.32);
      ctx.lineTo(sx, sy + sr);
      ctx.lineTo(sx - sr * 0.32, sy + sr * 0.32);
      ctx.lineTo(sx - sr, sy);
      ctx.lineTo(sx - sr * 0.32, sy - sr * 0.32);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(irisX + irisR * 0.3, irisY + irisR * 0.28, Math.max(0.85, irisR * 0.11), 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (style === 'disney') {
    // Classic warm glossy Disney radial iris with crisp limbal ring & rich twin catchlights
    const disGrad = ctx.createRadialGradient(irisX, irisY + irisR * 0.18, irisR * 0.1, irisX, irisY, irisR);
    disGrad.addColorStop(0, shadeHexColor(eyeHex, 34));
    disGrad.addColorStop(0.55, eyeHex);
    disGrad.addColorStop(0.88, shadeHexColor(eyeHex, -36));
    disGrad.addColorStop(1, shadeHexColor(eyeHex, -58));
    ctx.fillStyle = disGrad;
    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = shadeHexColor(eyeHex, -58);
    ctx.lineWidth = Math.max(1.1, irisR * 0.14);
    ctx.stroke();

    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR * 0.43, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.99)';
    ctx.beginPath();
    ctx.ellipse(irisX - irisR * 0.3, irisY - irisR * 0.3, Math.max(1.4, irisR * 0.26), Math.max(1.1, irisR * 0.22), -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(irisX + irisR * 0.28, irisY + irisR * 0.26, Math.max(0.8, irisR * 0.1), 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (style === 'indie') {
    // Soulful muted watercolor/painterly iris with crisp dark ring and subtle small pinpoint glint
    const indGrad = ctx.createRadialGradient(irisX, irisY, irisR * 0.15, irisX, irisY, irisR);
    indGrad.addColorStop(0, shadeHexColor(eyeHex, 14));
    indGrad.addColorStop(0.7, shadeHexColor(eyeHex, -10));
    indGrad.addColorStop(1, shadeHexColor(eyeHex, -46));
    ctx.fillStyle = indGrad;
    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#241b18';
    ctx.lineWidth = Math.max(1.0, irisR * 0.14);
    ctx.stroke();

    ctx.fillStyle = '#181210';
    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR * 0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 250, 240, 0.9)';
    ctx.beginPath();
    ctx.arc(irisX - irisR * 0.28, irisY - irisR * 0.28, Math.max(1.0, irisR * 0.16), 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (isAnime) {
    // Crisp Japanese Anime / Chibi Cel-Shaded Iris adapted to phenotype eyeHex
    const celGrad = ctx.createLinearGradient(irisX, irisY - irisR, irisX, irisY + irisR);
    celGrad.addColorStop(0, shadeHexColor(eyeHex, -40));
    celGrad.addColorStop(0.45, eyeHex);
    celGrad.addColorStop(0.82, shadeHexColor(eyeHex, 34));
    celGrad.addColorStop(1, shadeHexColor(eyeHex, 48));
    ctx.fillStyle = celGrad;
    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR, 0, Math.PI * 2);
    ctx.fill();

    // Stylized crescent glow at lower iris
    ctx.fillStyle = shadeHexColor(eyeHex, 52);
    ctx.globalAlpha = style === 'chibi' ? 0.52 : 0.44;
    ctx.beginPath();
    ctx.ellipse(irisX, irisY + irisR * 0.4, irisR * 0.62, irisR * 0.24, 0, 0, Math.PI);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Bold dark limbal ring
    ctx.strokeStyle = shadeHexColor(eyeHex, -52);
    ctx.lineWidth = Math.max(1.1, irisR * 0.16);
    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR, 0, Math.PI * 2);
    ctx.stroke();

    // Deep stylized pupil
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.ellipse(irisX, irisY - irisR * 0.02, irisR * 0.42, irisR * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Prominent anime / chibi specular highlights
    const mainCatch = style === 'chibi' ? 0.28 : 0.24;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.ellipse(
      irisX - irisR * 0.34,
      irisY - irisR * 0.34,
      Math.max(1.2, irisR * mainCatch),
      Math.max(1.0, irisR * mainCatch * 0.85),
      -0.35,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.beginPath();
    ctx.arc(irisX + irisR * 0.32, irisY + irisR * 0.28, Math.max(0.9, irisR * (style === 'chibi' ? 0.14 : 0.11)), 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const irisGrad = ctx.createRadialGradient(irisX, irisY - irisR * 0.04, irisR * 0.14, irisX, irisY, irisR);
  irisGrad.addColorStop(0, shadeHexColor(eyeHex, isHybridZepeto ? 24 : isRealistic ? 18 : 22));
  irisGrad.addColorStop(0.55, eyeHex);
  irisGrad.addColorStop(0.84, shadeHexColor(eyeHex, isHybridZepeto ? -32 : -30));
  irisGrad.addColorStop(1, shadeHexColor(eyeHex, isHybridZepeto ? -58 : -52));
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(irisX, irisY, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Organic radial iris stroma fibers & crypts (velvet-smooth radial depth for ZEPETO)
  ctx.save();
  ctx.strokeStyle = shadeHexColor(eyeHex, isHybridZepeto ? 38 : 30);
  ctx.lineWidth = Math.max(0.45, irisR * (isHybridZepeto ? 0.042 : 0.048));
  const spokeCount = isHybridZepeto ? 24 : style === 'atelier' ? 26 : 12;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2 + (i % 2 === 0 ? 0.04 : -0.04);
    ctx.globalAlpha = isHybridZepeto ? (i % 3 === 0 ? 0.26 : 0.11) : isRealistic ? (i % 3 === 0 ? 0.3 : 0.15) : 0.2;
    ctx.beginPath();
    ctx.moveTo(irisX + Math.cos(a) * irisR * 0.4, irisY + Math.sin(a) * irisR * 0.4);
    ctx.lineTo(irisX + Math.cos(a) * irisR * 0.88, irisY + Math.sin(a) * irisR * 0.88);
    ctx.stroke();
  }
  ctx.restore();

  // Collarette ring around pupil (warm inner amber-gold glint on real human irises)
  if (isRealistic) {
    ctx.strokeStyle = isHybridZepeto ? shadeHexColor(eyeHex, 34) : shadeHexColor(eyeHex, 22);
    ctx.globalAlpha = isHybridZepeto ? 0.28 : 0.28;
    ctx.lineWidth = Math.max(0.65, irisR * 0.07);
    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR * 0.52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Luminous lower iris crescent glow (iconic ZEPETO 3D glassy caustic bounce)
  ctx.fillStyle = shadeHexColor(eyeHex, isHybridZepeto ? 56 : 32);
  ctx.globalAlpha = isHybridZepeto ? 0.54 : isRealistic ? 0.22 : 0.3;
  ctx.beginPath();
  ctx.ellipse(irisX, irisY + irisR * 0.4, irisR * 0.66, irisR * 0.26, 0, 0, Math.PI);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Crisp dark limbal ring
  ctx.strokeStyle = isComic ? '#09090b' : shadeHexColor(eyeHex, isHybridZepeto ? -62 : -50);
  ctx.lineWidth = Math.max(1.0, irisR * (isComic ? 0.18 : isHybridZepeto ? 0.155 : 0.13));
  ctx.beginPath();
  ctx.arc(irisX, irisY, irisR, 0, Math.PI * 2);
  ctx.stroke();

  // Deep corneal top-lid shadow inside the iris dome (creates wet glassy 3D depth)
  if (isHybridZepeto) {
    const topDomeShade = ctx.createLinearGradient(irisX, irisY - irisR, irisX, irisY + irisR * 0.04);
    topDomeShade.addColorStop(0, 'rgba(8, 6, 14, 0.32)');
    topDomeShade.addColorStop(1, 'rgba(8, 6, 14, 0)');
    ctx.fillStyle = topDomeShade;
    ctx.beginPath();
    ctx.arc(irisX, irisY, irisR * 0.96, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp pupil (~41% of iris diameter)
  ctx.fillStyle = '#07070a';
  ctx.beginPath();
  ctx.arc(irisX, irisY, irisR * (isHybridZepeto ? 0.41 : isComic ? 0.45 : 0.4), 0, Math.PI * 2);
  ctx.fill();

  // Crisp ZEPETO twin glossy corneal catchlights (bright top-left key softbox + lower-right pinpoint)
  const catchScale = isHybridZepeto ? 0.26 : style === 'atelier' ? 0.13 : 0.21;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.99)';
  ctx.beginPath();
  ctx.ellipse(
    irisX - irisR * 0.28,
    irisY - irisR * 0.3,
    Math.max(1.3, irisR * catchScale),
    Math.max(1.1, irisR * catchScale * 0.92),
    -0.42,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  if (isHybridZepeto) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(irisX + irisR * 0.31, irisY + irisR * 0.28, Math.max(0.85, irisR * 0.12), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStyledEyebrow(
  ctx: CanvasRenderingContext2D,
  style: DrawingStyle,
  bStartX: number,
  bStartY: number,
  bCtrlX: number,
  bPeakY: number,
  bEndX: number,
  bEndY: number,
  browThick: number,
  hairHex: string,
  eyeW: number,
  dir: number,
) {
  if (style === 'zepeto') {
    drawZepetoSmoothBrow(ctx, bStartX, bStartY, bCtrlX, bPeakY, bEndX, bEndY, browThick * 0.98, hairHex, 0.94, true);
    return;
  }
  if (style === 'anime' || style === 'chibi') {
    // Slender ultra-clean anime cel brow line
    ctx.save();
    ctx.strokeStyle = shadeHexColor(hairHex, -22);
    ctx.lineWidth = Math.max(1.3, browThick * (style === 'chibi' ? 0.9 : 0.62));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bStartX, bStartY);
    ctx.quadraticCurveTo(bCtrlX, bPeakY, bEndX, bEndY);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (style === 'manhwa' || style === 'manhua') {
    // Sleek straight Korean gradient brow (manhwa) or tapered elongated willow arch (manhua)
    const isManhua = style === 'manhua';
    drawZepetoSmoothBrow(
      ctx,
      bStartX,
      bStartY,
      bCtrlX,
      isManhua ? bPeakY - browThick * 0.35 : bStartY * 0.65 + bPeakY * 0.35,
      bEndX + dir * eyeW * (isManhua ? 0.12 : 0.04),
      bEndY + (isManhua ? browThick * 0.18 : 0),
      browThick * (isManhua ? 0.72 : 0.94),
      hairHex,
      0.86,
      true,
    );
    return;
  }
  if (style === 'disney') {
    // Smooth tapered Disney curved ink brow
    drawZepetoSmoothBrow(ctx, bStartX, bStartY, bCtrlX, bPeakY - browThick * 0.35, bEndX, bEndY, browThick * 0.95, shadeHexColor(hairHex, -10), 0.95, false);
    return;
  }
  if (style === 'cartoonNetwork') {
    // Bold crisp geometric ink bar eyebrow
    ctx.save();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = Math.max(3.0, browThick * 1.38);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bStartX, bStartY - browThick * 0.25);
    ctx.lineTo(bEndX, bEndY - browThick * 0.15);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (style === 'nickelodeon') {
    // Bouncy lifted high-arc cartoon brow
    ctx.save();
    ctx.strokeStyle = '#101016';
    ctx.lineWidth = Math.max(2.6, browThick * 1.18);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bStartX, bStartY - browThick * 0.55);
    ctx.quadraticCurveTo(bCtrlX, bPeakY - browThick * 0.85, bEndX, bEndY - browThick * 0.35);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (style === 'indie') {
    // Expressive charcoal/pencil double-pass textured brow
    ctx.save();
    ctx.strokeStyle = '#241b18';
    ctx.lineWidth = Math.max(1.5, browThick * 0.82);
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.84;
    ctx.beginPath();
    ctx.moveTo(bStartX, bStartY);
    ctx.quadraticCurveTo(bCtrlX, bPeakY, bEndX, bEndY);
    ctx.stroke();
    ctx.lineWidth = Math.max(0.8, browThick * 0.38);
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(bStartX + dir * eyeW * 0.04, bStartY - browThick * 0.22);
    ctx.quadraticCurveTo(bCtrlX, bPeakY - browThick * 0.24, bEndX - dir * eyeW * 0.04, bEndY - browThick * 0.1);
    ctx.stroke();
    ctx.restore();
    return;
  }
  // Atelier & Comic natural hair strands
  ctx.save();
  ctx.strokeStyle = style === 'comic' ? '#09090b' : shadeHexColor(hairHex, -12);
  ctx.globalAlpha = style === 'comic' ? 0.88 : 0.42;
  ctx.lineWidth = browThick * 0.85;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bStartX, bStartY);
  ctx.quadraticCurveTo(bCtrlX, bPeakY, bEndX, bEndY);
  ctx.stroke();

  const hairCount = style === 'comic' ? 14 : 26;
  ctx.lineWidth = Math.max(0.65, browThick * 0.22);
  for (let h = 0; h < hairCount; h++) {
    const t = h / (hairCount - 1);
    const hx = (1 - t) * (1 - t) * bStartX + 2 * (1 - t) * t * bCtrlX + t * t * bEndX;
    const hy = (1 - t) * (1 - t) * bStartY + 2 * (1 - t) * t * bPeakY + t * t * bEndY;
    const taper = 1 - Math.pow(t, 1.5) * 0.55;
    ctx.globalAlpha = 0.45 + (1 - Math.abs(t - 0.45)) * 0.38;
    ctx.strokeStyle = style === 'comic' ? '#09090b' : h % 3 === 0 ? shadeHexColor(hairHex, 4) : shadeHexColor(hairHex, -18);
    ctx.beginPath();
    ctx.moveTo(hx, hy + browThick * 0.38 * taper);
    ctx.lineTo(hx + dir * eyeW * (0.04 + t * 0.12), hy - browThick * (0.48 - t * 0.18) * taper);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStyleFaceOutlineAndShading(
  ctx: CanvasRenderingContext2D,
  style: DrawingStyle,
  cx: number,
  cy: number,
  topY: number,
  botY: number,
  fHeadW: number,
  fHeadH: number,
  fMalarW: number,
  fJawW: number,
  jawY: number,
  skinHex: string,
  skinSpec: ReturnType<typeof getSkinToneSpec>,
  cheekSoftness: number,
  cheekboneProminence: number,
) {
  const spec = getDrawingStyleSpec(style);

  // Contour stroke (+ secondary sketch pass for Indie Animation)
  if (spec.outlineWidth > 0) {
    ctx.save();
    ctx.strokeStyle = spec.outlineColor(skinHex);
    ctx.globalAlpha = style === 'atelier' ? 0.46 : 0.94;
    ctx.lineWidth = spec.outlineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();

    if (spec.secondarySketchLine) {
      ctx.save();
      ctx.translate(fHeadW * 0.008, fHeadH * 0.005);
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  if (style === 'comic') {
    ctx.save();
    ctx.fillStyle = shadeHexColor(skinHex, skinSpec.shadowDepth - 12);
    ctx.globalAlpha = 0.42;
    [-1, 1].forEach((dir) => {
      const cheekShadowScale = 0.72 + (cheekboneProminence / 100) * 0.45;
      ctx.beginPath();
      ctx.moveTo(cx + dir * fMalarW * 0.48, cy + fHeadH * 0.04);
      ctx.quadraticCurveTo(
        cx + dir * fMalarW * 0.32 * cheekShadowScale,
        cy + fHeadH * 0.16,
        cx + dir * fJawW * 0.44,
        jawY + fHeadH * 0.08,
      );
      ctx.lineTo(cx + dir * fJawW * 0.51, jawY);
      ctx.closePath();
      ctx.fill();
    });
    ctx.strokeStyle = '#09090b';
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = 0.9;
    for (let h = 0; h < 5; h++) {
      const hx = cx + fJawW * (0.28 + h * 0.04);
      const hy = jawY + fHeadH * (0.04 + h * 0.015);
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + fHeadW * 0.04, hy - fHeadH * 0.025);
      ctx.stroke();
    }
    ctx.restore();
  } else if (style === 'anime' || style === 'chibi') {
    ctx.save();
    const cBlushAlpha = (style === 'chibi' ? 0.26 : 0.16) * cheekSoftness;
    [-1, 1].forEach((dir) => {
      const bx = cx + dir * fMalarW * 0.28;
      const by = cy + fHeadH * (style === 'chibi' ? 0.11 : 0.095);
      const celBlush = ctx.createRadialGradient(bx, by, 1, bx, by, fHeadW * (style === 'chibi' ? 0.19 : 0.15));
      celBlush.addColorStop(0, skinSpec.blushRgba(cBlushAlpha));
      celBlush.addColorStop(1, skinSpec.blushRgba(0));
      ctx.fillStyle = celBlush;
      ctx.beginPath();
      ctx.ellipse(bx, by, fHeadW * (style === 'chibi' ? 0.18 : 0.15), fHeadH * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle diagonal anime blush strokes
      if (style === 'anime' || style === 'chibi') {
        ctx.strokeStyle = skinSpec.blushRgba(0.32);
        ctx.lineWidth = 1.05;
        ctx.lineCap = 'round';
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(bx + k * fHeadW * 0.032 - fHeadW * 0.012, by + fHeadH * 0.012);
          ctx.lineTo(bx + k * fHeadW * 0.032 + fHeadW * 0.012, by - fHeadH * 0.012);
          ctx.stroke();
        }
      }
    });
    // Crisp lower chin shadow wedge
    ctx.fillStyle = shadeHexColor(skinHex, skinSpec.shadowDepth - 4);
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.ellipse(cx, botY - fHeadH * 0.028, fJawW * 0.25, fHeadH * 0.024, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (style === 'manhwa' || style === 'manhua' || style === 'disney') {
    ctx.save();
    const bAlpha = (style === 'manhua' ? 0.22 : style === 'manhwa' ? 0.18 : 0.2) * cheekSoftness;
    [-1, 1].forEach((dir) => {
      const bx = cx + dir * fMalarW * (style === 'disney' ? 0.3 : 0.26);
      const by = cy + fHeadH * (style === 'disney' ? 0.105 : 0.088);
      const r = fHeadW * (style === 'manhua' ? 0.2 : 0.18);
      const blush = ctx.createRadialGradient(bx, by, 1, bx, by, r);
      blush.addColorStop(0, skinSpec.blushRgba(bAlpha));
      blush.addColorStop(0.6, skinSpec.blushRgba(bAlpha * 0.4));
      blush.addColorStop(1, skinSpec.blushRgba(0));
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.ellipse(bx, by, r, r * 0.72, dir * -0.15, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = skinSpec.shadowRgba(style === 'disney' ? 0.22 : 0.16, -24);
    ctx.beginPath();
    ctx.ellipse(cx, botY - fHeadH * 0.03, fJawW * 0.24, fHeadH * 0.022, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (style === 'cartoonNetwork') {
    // Crisp flat right-side graphic cel plane without airbrushing
    ctx.save();
    ctx.clip();
    ctx.fillStyle = shadeHexColor(skinHex, skinSpec.shadowDepth - 6);
    ctx.globalAlpha = 0.24;
    ctx.fillRect(cx + fHeadW * 0.28, topY, fHeadW * 0.34, fHeadH);
    ctx.restore();
  } else if (style === 'nickelodeon') {
    // Playful graphic cheek ovals + bold cel shadow tick under chin
    ctx.save();
    [-1, 1].forEach((dir) => {
      ctx.fillStyle = skinSpec.blushRgba(0.24 * cheekSoftness);
      ctx.beginPath();
      ctx.ellipse(cx + dir * fMalarW * 0.31, cy + fHeadH * 0.105, fHeadW * 0.105, fHeadH * 0.048, dir * -0.1, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = shadeHexColor(skinHex, skinSpec.shadowDepth - 6);
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.ellipse(cx, botY - fHeadH * 0.026, fJawW * 0.28, fHeadH * 0.024, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (style === 'indie') {
    // Painterly warm umber wash + subtle pen-hatch shading on right cheek & under chin
    ctx.save();
    [-1, 1].forEach((dir) => {
      const wash = ctx.createRadialGradient(cx + dir * fMalarW * 0.3, cy + fHeadH * 0.13, 1, cx + dir * fMalarW * 0.3, cy + fHeadH * 0.13, fHeadW * 0.18);
      wash.addColorStop(0, skinSpec.blushRgba(0.16 * cheekSoftness));
      wash.addColorStop(1, skinSpec.blushRgba(0));
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.arc(cx + dir * fMalarW * 0.3, cy + fHeadH * 0.13, fHeadW * 0.18, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.strokeStyle = '#241b18';
    ctx.globalAlpha = 0.26;
    ctx.lineWidth = 0.85;
    for (let h = 0; h < 6; h++) {
      const hx = cx + fJawW * (0.22 + h * 0.042);
      const hy = jawY + fHeadH * (0.045 + h * 0.015);
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + fHeadW * 0.036, hy - fHeadH * 0.022);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawStyledNoseFront(
  ctx: CanvasRenderingContext2D,
  style: DrawingStyle,
  faceCx: number,
  eyeY: number,
  noseY: number,
  fHeadH: number,
  fNoseW: number,
  skinHex: string,
  skinSpec: ReturnType<typeof getSkinToneSpec>,
  bridgeHFactor: number,
) {
  if (style === 'chibi') {
    ctx.fillStyle = shadeHexColor(skinHex, -20);
    ctx.beginPath();
    ctx.ellipse(faceCx, noseY + fHeadH * 0.004, Math.max(2, fNoseW * 0.22), fHeadH * 0.011, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (style === 'cartoonNetwork') {
    // Crisp bold angular geometric wedge nose
    ctx.save();
    ctx.fillStyle = shadeHexColor(skinHex, -16);
    ctx.beginPath();
    ctx.moveTo(faceCx - fNoseW * 0.06, eyeY + fHeadH * 0.032);
    ctx.lineTo(faceCx + fNoseW * 0.26, noseY + fHeadH * 0.01);
    ctx.lineTo(faceCx - fNoseW * 0.16, noseY + fHeadH * 0.014);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = Math.max(1.9, fNoseW * 0.12);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(faceCx - fNoseW * 0.05, eyeY + fHeadH * 0.03);
    ctx.lineTo(faceCx + fNoseW * 0.26, noseY + fHeadH * 0.01);
    ctx.lineTo(faceCx - fNoseW * 0.12, noseY + fHeadH * 0.016);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (style === 'nickelodeon') {
    // Bouncy curved upturned cartoon nose with bold ink outline + highlight pill
    ctx.save();
    ctx.fillStyle = shadeHexColor(skinHex, 4);
    ctx.strokeStyle = '#101016';
    ctx.lineWidth = Math.max(1.8, fNoseW * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(faceCx - fNoseW * 0.18, noseY + fHeadH * 0.012);
    ctx.bezierCurveTo(
      faceCx - fNoseW * 0.26,
      noseY - fHeadH * 0.028,
      faceCx + fNoseW * 0.26,
      noseY - fHeadH * 0.028,
      faceCx + fNoseW * 0.18,
      noseY + fHeadH * 0.012,
    );
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = skinSpec.highlightRgba(0.45);
    ctx.beginPath();
    ctx.ellipse(faceCx - fNoseW * 0.03, noseY - fHeadH * 0.008, Math.max(1.6, fNoseW * 0.12), Math.max(1.1, fHeadH * 0.006), -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (style === 'anime') {
    // Minimalist crisp Japanese Anime diagonal tick + sharp cel triangle shadow
    ctx.strokeStyle = shadeHexColor(skinHex, -46);
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(faceCx - fNoseW * 0.06, eyeY + fHeadH * 0.065);
    ctx.lineTo(faceCx - fNoseW * 0.09, noseY - fHeadH * 0.004);
    ctx.stroke();

    ctx.fillStyle = shadeHexColor(skinHex, -22);
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(faceCx - fNoseW * 0.08, noseY - fHeadH * 0.004);
    ctx.lineTo(faceCx + fNoseW * 0.15, noseY + fHeadH * 0.012);
    ctx.lineTo(faceCx - fNoseW * 0.14, noseY + fHeadH * 0.014);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }

  if (style === 'manhwa' || style === 'manhua') {
    // Korean Manhwa / Chinese Manhua sculpted luminous bridge + dainty rosy tip glow & tiny nostril ticks
    const isManhua = style === 'manhua';
    ctx.save();
    ctx.strokeStyle = skinSpec.highlightRgba(0.38 * bridgeHFactor);
    ctx.lineWidth = Math.max(1.5, fNoseW * 0.12);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(faceCx, eyeY + fHeadH * 0.022);
    ctx.lineTo(faceCx, noseY - fHeadH * 0.008);
    ctx.stroke();

    // Subtle bridge side shadow on left plane
    ctx.strokeStyle = skinSpec.shadowRgba(0.28, -28);
    ctx.lineWidth = Math.max(1.1, fNoseW * 0.1);
    ctx.beginPath();
    ctx.moveTo(faceCx - fNoseW * 0.13, eyeY + fHeadH * 0.045);
    ctx.lineTo(faceCx - fNoseW * 0.14, noseY - fHeadH * 0.005);
    ctx.stroke();

    if (isManhua) {
      const tipBlush = ctx.createRadialGradient(faceCx, noseY, 1, faceCx, noseY, fNoseW * 0.25);
      tipBlush.addColorStop(0, skinSpec.blushRgba(0.22));
      tipBlush.addColorStop(1, skinSpec.blushRgba(0));
      ctx.fillStyle = tipBlush;
      ctx.beginPath();
      ctx.arc(faceCx, noseY, fNoseW * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = skinSpec.highlightRgba(0.5);
    ctx.beginPath();
    ctx.arc(faceCx, noseY - fHeadH * 0.004, Math.max(1.3, fNoseW * 0.1), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = shadeHexColor(skinHex, -36);
    [-1, 1].forEach((dir) => {
      ctx.beginPath();
      ctx.ellipse(faceCx + dir * fNoseW * 0.18, noseY + fHeadH * 0.011, fNoseW * 0.055, fHeadH * 0.0045, dir * 0.18, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
    return;
  }

  if (style === 'disney') {
    // Expressive Disney warm colored-ink curved bridge + soft button contour & warm tip glow
    ctx.save();
    const ink = shadeHexColor(skinHex, -46);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(faceCx - fNoseW * 0.08, eyeY + fHeadH * 0.03);
    ctx.quadraticCurveTo(faceCx - fNoseW * 0.12, (eyeY + noseY) * 0.56, faceCx - fNoseW * 0.22, noseY + fHeadH * 0.002);
    ctx.quadraticCurveTo(faceCx, noseY + fHeadH * 0.02, faceCx + fNoseW * 0.24, noseY + fHeadH * 0.004);
    ctx.stroke();

    const disneyTip = ctx.createRadialGradient(faceCx, noseY - fHeadH * 0.003, 1, faceCx, noseY - fHeadH * 0.003, fNoseW * 0.22);
    disneyTip.addColorStop(0, skinSpec.highlightRgba(0.36));
    disneyTip.addColorStop(1, skinSpec.highlightRgba(0));
    ctx.fillStyle = disneyTip;
    ctx.beginPath();
    ctx.arc(faceCx, noseY - fHeadH * 0.003, fNoseW * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (style === 'indie') {
    // Editorial Indie broken charcoal pen bridge + painterly side plane + crisp nostril strokes
    ctx.save();
    ctx.fillStyle = skinSpec.shadowRgba(0.24, -26);
    ctx.beginPath();
    ctx.moveTo(faceCx, eyeY + fHeadH * 0.02);
    ctx.lineTo(faceCx + fNoseW * 0.26, noseY + fHeadH * 0.008);
    ctx.lineTo(faceCx, noseY + fHeadH * 0.018);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#241b18';
    ctx.lineWidth = 1.35;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(faceCx - fNoseW * 0.14, eyeY + fHeadH * 0.032);
    ctx.lineTo(faceCx - fNoseW * 0.16, (eyeY + noseY) * 0.56);
    ctx.moveTo(faceCx - fNoseW * 0.2, noseY - fHeadH * 0.004);
    ctx.quadraticCurveTo(faceCx, noseY + fHeadH * 0.02, faceCx + fNoseW * 0.34, noseY + fHeadH * 0.006);
    ctx.stroke();
    ctx.restore();
    return;
  }
}

function drawStyledLipsFront(
  ctx: CanvasRenderingContext2D,
  style: DrawingStyle,
  faceCx: number,
  mouthY: number,
  lipW: number,
  lipH: number,
  bowPeakY: number,
  cupidCenterY: number,
  smileLift: number,
  effectiveLipHex: string,
  skinHex: string,
  fHeadW: number,
) {
  if (style === 'anime') {
    // Clean minimalist cel mouth line + subtle warm lower-lip shadow tick
    ctx.save();
    ctx.strokeStyle = shadeHexColor(skinHex, -52);
    ctx.lineWidth = Math.max(1.15, fHeadW * 0.012);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(faceCx - lipW * 0.82, mouthY - smileLift * 0.5);
    ctx.quadraticCurveTo(faceCx - lipW * 0.22, mouthY + lipH * 0.12, faceCx - lipW * 0.06, mouthY + lipH * 0.08);
    ctx.moveTo(faceCx + lipW * 0.08, mouthY + lipH * 0.08);
    ctx.quadraticCurveTo(faceCx + lipW * 0.26, mouthY + lipH * 0.12, faceCx + lipW * 0.82, mouthY - smileLift * 0.5);
    ctx.stroke();

    ctx.strokeStyle = shadeHexColor(effectiveLipHex, -10);
    ctx.globalAlpha = 0.58;
    ctx.lineWidth = Math.max(1.3, lipH * 0.32);
    ctx.beginPath();
    ctx.moveTo(faceCx - lipW * 0.3, mouthY + lipH * 0.62);
    ctx.quadraticCurveTo(faceCx, mouthY + lipH * 0.72, faceCx + lipW * 0.3, mouthY + lipH * 0.62);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (style === 'cartoonNetwork') {
    // Crisp bold black ink graphic mouth curve + clean lower accent
    ctx.save();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = Math.max(2.1, fHeadW * 0.02);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(faceCx - lipW * 0.92, mouthY - smileLift * 1.1);
    ctx.quadraticCurveTo(faceCx, mouthY + lipH * 0.36, faceCx + lipW * 0.92, mouthY - smileLift * 1.1);
    ctx.stroke();

    ctx.fillStyle = effectiveLipHex;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.moveTo(faceCx - lipW * 0.55, mouthY + lipH * 0.14);
    ctx.quadraticCurveTo(faceCx, mouthY + lipH * 0.86, faceCx + lipW * 0.55, mouthY + lipH * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (style === 'nickelodeon') {
    // Energetic arched toon mouth with dark contour & lively corner dimple ticks
    ctx.save();
    ctx.fillStyle = effectiveLipHex;
    ctx.beginPath();
    ctx.moveTo(faceCx - lipW * 0.96, mouthY - smileLift * 1.35);
    ctx.quadraticCurveTo(faceCx, mouthY + lipH * 0.25, faceCx + lipW * 0.96, mouthY - smileLift * 1.35);
    ctx.quadraticCurveTo(faceCx, mouthY + lipH * 0.98, faceCx - lipW * 0.96, mouthY - smileLift * 1.35);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#101016';
    ctx.lineWidth = Math.max(1.9, fHeadW * 0.018);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(faceCx - lipW * 0.98, mouthY - smileLift * 1.35);
    ctx.quadraticCurveTo(faceCx, mouthY + lipH * 0.34, faceCx + lipW * 0.98, mouthY - smileLift * 1.35);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (style === 'manhwa' || style === 'manhua') {
    // Lush gradient-bitten plush Korean Manhwa / flower-petal Chinese Manhua lips
    const isManhua = style === 'manhua';
    const bittenHalo = ctx.createRadialGradient(faceCx, mouthY + lipH * 0.2, lipW * 0.12, faceCx, mouthY + lipH * 0.2, lipW * 0.98);
    bittenHalo.addColorStop(0, shadeHexColor(effectiveLipHex, isManhua ? -28 : -20));
    bittenHalo.addColorStop(0.55, effectiveLipHex);
    bittenHalo.addColorStop(1, 'rgba(255, 220, 220, 0)');
    ctx.fillStyle = bittenHalo;
    ctx.beginPath();
    ctx.ellipse(faceCx, mouthY + lipH * 0.2, lipW * 0.95, lipH * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner deeper bitten center tint
    ctx.fillStyle = shadeHexColor(effectiveLipHex, isManhua ? -36 : -28);
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.ellipse(faceCx, mouthY + lipH * 0.08, lipW * 0.44, lipH * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Fine delicate mouth crease & crisp webtoon gloss highlights
    ctx.strokeStyle = shadeHexColor(effectiveLipHex, -52);
    ctx.lineWidth = Math.max(0.9, fHeadW * 0.01);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(faceCx - lipW * 0.88, mouthY - smileLift * 0.7);
    ctx.quadraticCurveTo(faceCx - lipW * 0.3, mouthY + lipH * 0.14, faceCx, mouthY + lipH * 0.18);
    ctx.quadraticCurveTo(faceCx + lipW * 0.3, mouthY + lipH * 0.14, faceCx + lipW * 0.88, mouthY - smileLift * 0.7);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.ellipse(faceCx - lipW * 0.12, mouthY + lipH * 0.46, lipW * 0.28, lipH * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(faceCx + lipW * 0.24, bowPeakY + lipH * 0.16, lipW * 0.11, lipH * 0.07, 0.2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Standard 2-part sculptural lips customized for Disney, Indie, Comic, Chibi
  const isIndie = style === 'indie';
  const isDisney = style === 'disney';
  const upperGrad = ctx.createLinearGradient(faceCx, bowPeakY, faceCx, mouthY + lipH * 0.16);
  upperGrad.addColorStop(0, shadeHexColor(effectiveLipHex, isIndie ? -12 : -4));
  upperGrad.addColorStop(1, shadeHexColor(effectiveLipHex, isIndie ? -24 : -22));
  ctx.fillStyle = upperGrad;
  ctx.beginPath();
  ctx.moveTo(faceCx - lipW, mouthY - smileLift);
  ctx.quadraticCurveTo(faceCx - lipW * 0.52, bowPeakY - lipH * 0.06, faceCx - lipW * 0.18, bowPeakY);
  ctx.quadraticCurveTo(faceCx - lipW * 0.08, cupidCenterY, faceCx, cupidCenterY);
  ctx.quadraticCurveTo(faceCx + lipW * 0.08, cupidCenterY, faceCx + lipW * 0.18, bowPeakY);
  ctx.quadraticCurveTo(faceCx + lipW * 0.52, bowPeakY - lipH * 0.06, faceCx + lipW, mouthY - smileLift);
  ctx.quadraticCurveTo(faceCx + lipW * 0.42, mouthY + lipH * 0.08, faceCx, mouthY + lipH * 0.17);
  ctx.quadraticCurveTo(faceCx - lipW * 0.42, mouthY + lipH * 0.08, faceCx - lipW, mouthY - smileLift);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shadeHexColor(effectiveLipHex, isIndie ? -4 : 10);
  ctx.beginPath();
  ctx.moveTo(faceCx - lipW * 0.96, mouthY - smileLift);
  ctx.quadraticCurveTo(faceCx - lipW * 0.42, mouthY + lipH * 0.08, faceCx, mouthY + lipH * 0.17);
  ctx.quadraticCurveTo(faceCx + lipW * 0.42, mouthY + lipH * 0.08, faceCx + lipW * 0.96, mouthY - smileLift);
  ctx.bezierCurveTo(faceCx + lipW * 0.64, mouthY + lipH * 0.96, faceCx + lipW * 0.24, mouthY + lipH * 0.98, faceCx, mouthY + lipH * 0.92);
  ctx.bezierCurveTo(faceCx - lipW * 0.24, mouthY + lipH * 0.98, faceCx - lipW * 0.64, mouthY + lipH * 0.96, faceCx - lipW * 0.96, mouthY - smileLift);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isIndie ? '#241b18' : isDisney ? shadeHexColor(skinHex, -52) : 'rgba(28, 8, 12, 0.55)';
  ctx.lineWidth = isIndie ? 1.3 : isDisney ? 1.25 : 1.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(faceCx - lipW * 0.95, mouthY - smileLift);
  ctx.quadraticCurveTo(faceCx - lipW * 0.42, mouthY + lipH * 0.08, faceCx, mouthY + lipH * 0.18);
  ctx.quadraticCurveTo(faceCx + lipW * 0.42, mouthY + lipH * 0.08, faceCx + lipW * 0.95, mouthY - smileLift);
  ctx.stroke();

  if (isDisney || style === 'chibi') {
    ctx.fillStyle = 'rgba(255, 250, 248, 0.42)';
    ctx.beginPath();
    ctx.ellipse(faceCx - lipW * 0.04, mouthY + lipH * 0.44, lipW * 0.34, lipH * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEyewear(
  ctx: CanvasRenderingContext2D,
  eyewear: AvatarAppearance['eyewear'],
  viewMode: 'front' | 'threeQuarter' | 'profile',
  params: {
    faceCx: number;
    eyeY: number;
    eyeOffsetX: number;
    eyeW: number;
    eyeH: number;
    earX?: number;
    earY?: number;
    farEyeX?: number;
    nearEyeX?: number;
    noseBridgeX?: number;
    frontEdge?: number;
    fHeadW: number;
    fHeadH: number;
  },
) {
  if (!eyewear || eyewear === 'None') return;
  const { faceCx, eyeY, eyeOffsetX, eyeW, eyeH, earX, earY, fHeadW, fHeadH } = params;

  const isAcetate = eyewear === 'Classic Acetate Glasses';
  const isRound = eyewear === 'Round Metal Glasses';
  const frameColor = isAcetate ? '#1c1917' : isRound ? '#b89456' : '#8b95a1';
  const highlightColor = isAcetate ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.55)';
  const frameLineW = isAcetate
    ? Math.max(2.2, fHeadW * 0.022)
    : isRound
    ? Math.max(1.3, fHeadW * 0.011)
    : Math.max(1.1, fHeadW * 0.0085);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawGlassTintAndSheen = (cx: number, cy: number, rx: number, ry: number) => {
    ctx.save();
    ctx.beginPath();
    if (isRound) {
      ctx.arc(cx, cy, Math.max(rx * 0.92, ry), 0, Math.PI * 2);
    } else {
      ctx.roundRect(cx - rx, cy - ry, rx * 2, ry * 2, Math.max(4, ry * 0.45));
    }
    ctx.fillStyle = 'rgba(235, 246, 255, 0.08)';
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = Math.max(1.5, rx * 0.14);
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.75, cy + ry * 0.65);
    ctx.lineTo(cx - rx * 0.05, cy - ry * 0.82);
    ctx.stroke();
    ctx.restore();
  };

  if (viewMode === 'front') {
    const lensW = eyeW * (isRound ? 0.86 : 0.96);
    const lensH = Math.max(eyeH * (isRound ? 1.56 : 1.32), fHeadH * 0.056);
    const lensY = eyeY + fHeadH * 0.01;

    [-1, 1].forEach((dir) => {
      const lx = faceCx + dir * eyeOffsetX;
      drawGlassTintAndSheen(lx, lensY, lensW, lensH);

      ctx.strokeStyle = frameColor;
      ctx.lineWidth = frameLineW;
      ctx.beginPath();
      if (isRound) {
        ctx.arc(lx, lensY, Math.max(lensW * 0.92, lensH), 0, Math.PI * 2);
      } else {
        ctx.roundRect(lx - lensW, lensY - lensH, lensW * 2, lensH * 2, Math.max(4, lensH * 0.45));
      }
      ctx.stroke();

      // Subtle rim specular highlight
      ctx.strokeStyle = highlightColor;
      ctx.lineWidth = Math.max(0.7, frameLineW * 0.35);
      ctx.beginPath();
      ctx.moveTo(lx - lensW * 0.5, lensY - lensH + frameLineW * 0.2);
      ctx.lineTo(lx + lensW * 0.45, lensY - lensH + frameLineW * 0.2);
      ctx.stroke();

      // Side temple arms connecting toward ears
      ctx.strokeStyle = frameColor;
      ctx.lineWidth = Math.max(1.1, frameLineW * 0.85);
      ctx.beginPath();
      ctx.moveTo(lx + dir * lensW * 0.98, lensY - lensH * 0.28);
      ctx.lineTo(faceCx + dir * fHeadW * 0.48, (earY ?? eyeY) - fHeadH * 0.03);
      ctx.stroke();
    });

    // Nose bridge
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = frameLineW;
    ctx.beginPath();
    ctx.moveTo(faceCx - (eyeOffsetX - lensW), lensY - lensH * 0.22);
    ctx.quadraticCurveTo(faceCx, lensY - lensH * 0.38, faceCx + (eyeOffsetX - lensW), lensY - lensH * 0.22);
    ctx.stroke();
  } else if (viewMode === 'threeQuarter') {
    const farX = params.farEyeX ?? faceCx - fHeadW * 0.23;
    const nearX = params.nearEyeX ?? faceCx - fHeadW * 0.008;
    const lensY = eyeY + fHeadH * 0.01;
    const farW = eyeW * 0.66;
    const nearW = eyeW * (isRound ? 0.84 : 0.94);
    const lensH = Math.max(eyeH * (isRound ? 1.54 : 1.3), fHeadH * 0.055);

    [
      { x: farX, w: farW },
      { x: nearX, w: nearW },
    ].forEach(({ x, w }) => {
      drawGlassTintAndSheen(x, lensY, w, lensH);
      ctx.strokeStyle = frameColor;
      ctx.lineWidth = frameLineW;
      ctx.beginPath();
      if (isRound) {
        ctx.ellipse(x, lensY, w * 0.95, lensH, 0, 0, Math.PI * 2);
      } else {
        ctx.roundRect(x - w, lensY - lensH, w * 2, lensH * 2, Math.max(4, lensH * 0.42));
      }
      ctx.stroke();
    });

    // Curved bridge across 3/4 nasal root
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = frameLineW;
    ctx.beginPath();
    ctx.moveTo(farX + farW * 0.96, lensY - lensH * 0.2);
    ctx.quadraticCurveTo(
      params.noseBridgeX ?? (farX + nearX) * 0.5,
      lensY - lensH * 0.42,
      nearX - nearW * 0.96,
      lensY - lensH * 0.2,
    );
    ctx.stroke();

    // Near temple arm back to near ear
    ctx.beginPath();
    ctx.moveTo(nearX + nearW * 0.96, lensY - lensH * 0.26);
    ctx.lineTo((earX ?? faceCx + fHeadW * 0.36) + fHeadW * 0.01, (earY ?? eyeY) - fHeadH * 0.028);
    ctx.stroke();
  } else {
    // Profile view: crisp edge-on lens rim, nose pad bracket & temple arm back over ear
    const lensX = (params.frontEdge ?? faceCx) + fHeadW * 0.025;
    const lensY = eyeY + fHeadH * 0.01;
    const lensH = Math.max(eyeH * 1.35, fHeadH * 0.056);

    ctx.strokeStyle = 'rgba(225, 240, 255, 0.34)';
    ctx.lineWidth = Math.max(2.2, frameLineW * 1.4);
    ctx.beginPath();
    ctx.moveTo(lensX, lensY - lensH * 0.95);
    ctx.lineTo(lensX, lensY + lensH * 0.95);
    ctx.stroke();

    ctx.strokeStyle = frameColor;
    ctx.lineWidth = frameLineW * 1.1;
    ctx.beginPath();
    ctx.moveTo(lensX, lensY - lensH);
    ctx.lineTo(lensX, lensY + lensH);
    ctx.stroke();

    // Temple arm back over ear helix
    const targetEarX = earX ?? faceCx + fHeadW * 0.14;
    const targetEarY = (earY ?? eyeY) - fHeadH * 0.032;
    ctx.lineWidth = Math.max(1.2, frameLineW * 0.92);
    ctx.beginPath();
    ctx.moveTo(lensX + fHeadW * 0.01, lensY - lensH * 0.26);
    ctx.lineTo(targetEarX - fHeadW * 0.02, targetEarY);
    ctx.quadraticCurveTo(targetEarX + fHeadW * 0.03, targetEarY, targetEarX + fHeadW * 0.05, targetEarY + fHeadH * 0.035);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawFrontHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  headW: number,
  headH: number,
  malarW: number,
  jawW: number,
  noseW: number,
  eyeTilt: number,
  traits: MorphoTraits,
  appearance: AvatarAppearance,
  colors: { skinHex: string; hairHex: string; eyeHex: string; lipHex: string },
  style: DrawingStyle,
  guides: GuideOverlays,
  guideStrokePrimary: string,
  guideStrokeSecondary: string,
  guideOpacity: number,
  anim: AnimFrame,
  pose?: HeadPoseInput,
) {
  ctx.save();
  const gMod = getGenderModifiers(appearance.gender);
  const skinSpec = getSkinToneSpec(colors.skinHex);
  const geom = resolveShapeGeometry(
    headW,
    headH,
    malarW,
    jawW * gMod.jawMult,
    noseW,
    traits,
    appearance,
    style,
  );
  const { fHeadW, fHeadH, fMalarW, fJawW, fNoseW, chinWidthMult, eyelid } = geom;

  const pitchRad = ((pose?.pitch ?? 0) * Math.PI) / 180;
  const yawRad = ((pose?.yaw ?? 0) * Math.PI) / 180;
  const pitchShiftY = -Math.sin(pitchRad) * (fHeadH * 0.14);
  const yawShiftX = Math.sin(yawRad) * (fHeadW * 0.22);

  // Realistic Craniofacial Proportions (with ZEPETO balanced cranium dome, compact midface & sculpted lower third)
  const isZepeto = style === 'zepeto';
  const topY = cy - fHeadH * 0.5;
  const chinProjDelta = isZepeto ? softMorphDelta(traits.chinProjection, 0.9) * (fHeadH * 0.008) : 0;
  const botY = cy + fHeadH * (isZepeto ? 0.476 : 0.495) + chinProjDelta + pitchShiftY * 0.22;
  const hairlineY = topY + fHeadH * (isZepeto ? 0.158 : 0.155) + pitchShiftY * 0.85;
  const browY =
    cy -
    fHeadH * ((isZepeto ? 0.088 : 0.102) + gMod.browLift) +
    (isZepeto ? softMorphDelta(traits.browRidge, 0.9) * (fHeadH * 0.011) : ((traits.browRidge - 50) / 50) * (fHeadH * 0.014)) +
    pitchShiftY;
  const eyeY = cy + fHeadH * (isZepeto ? 0.022 : -0.004) + pitchShiftY;
  const noseY =
    cy +
    fHeadH * (isZepeto ? 0.163 : 0.178) -
    (isZepeto ? softMorphDelta(traits.nasalTipTilt, 0.9) * (fHeadH * 0.018) : ((traits.nasalTipTilt - 50) / 50) * (fHeadH * 0.022)) +
    pitchShiftY * 0.85;
  const mouthY = cy + fHeadH * (isZepeto ? 0.276 : 0.296) + pitchShiftY * 0.65;
  const jawY = cy + fHeadH * (appearance.gender === 'Feminine' ? (isZepeto ? 0.228 : 0.244) : isZepeto ? 0.246 : 0.258) + pitchShiftY * 0.25;
  const isMascStruct = appearance.gender === 'Masculine' || appearance.gender === 'Non-Binary Sharp';

  drawHairBack(
    ctx,
    cx + yawShiftX * 0.25,
    topY,
    botY,
    fHeadW,
    fHeadH,
    colors.hairHex,
    appearance,
    anim.hairSwayX,
    traits.hairCurl,
    false,
    'front',
    pitchShiftY,
    yawShiftX,
    style,
  );

  const neckW = fHeadW * (isZepeto ? 0.328 : 0.345) * gMod.neckMult;
  const neckTop = cy + fHeadH * 0.22 + Math.min(0, pitchShiftY * 0.35);
  const neckBot = cy + fHeadH * 0.675 + anim.breathShiftY;
  drawShouldersAndCollar(
    ctx,
    cx,
    neckTop,
    neckBot,
    neckW,
    fHeadW,
    fHeadH,
    colors.skinHex,
    gMod.shoulderMult,
    style,
    false,
    'front',
    fJawW * (isZepeto ? 0.41 : 0.44),
    isMascStruct,
    appearance,
    false,
  );

  // Anatomical Ears aligned strictly between eyeline and nose base (matching Front/3Q/Profile reference)
  const earTopRef = browY * 0.25 + eyeY * 0.75;
  const earY = (earTopRef + noseY) * 0.515 - pitchShiftY * 1.15;
  const earH = Math.max(fHeadH * 0.195, (noseY - earTopRef) * 1.02);
  let earW = earH * 0.44;
  let earHAdj = earH;
  let earFlare = 0;
  if (appearance.earShape === 'Small / Compact') {
    earW *= 0.82;
    earHAdj *= 0.86;
  } else if (appearance.earShape === 'Elongated') {
    earHAdj *= 1.14;
    earW *= 0.92;
  } else if (appearance.earShape === 'Prominent / Flared') {
    earW *= 1.18;
    earFlare = fHeadW * 0.025;
  } else if (appearance.earShape === 'Pointed / Elfin') {
    earHAdj *= 1.1;
    earFlare = fHeadW * 0.018;
  }

  const faceCx = cx + yawShiftX * 0.45;
  [-1, 1].forEach((dir) => {
    const ex = cx + dir * (fHeadW * 0.468 + earFlare) - yawShiftX * 0.16;
    drawRealisticEar(ctx, ex, earY, earW, earHAdj, dir, 'front', colors.skinHex, skinSpec, appearance.earShape, style);
  });

  // Natural Craniofacial Contour (Cranial dome -> temples -> zygomatic arches -> mandible -> chin)
  const faceGrad = ctx.createRadialGradient(
    cx - fHeadW * 0.06,
    cy - fHeadH * 0.12,
    fHeadW * 0.08,
    cx,
    cy + fHeadH * 0.04,
    fHeadH * 0.65,
  );
  faceGrad.addColorStop(0, shadeHexColor(colors.skinHex, skinSpec.highlightBoost));
  faceGrad.addColorStop(0.64, colors.skinHex);
  faceGrad.addColorStop(1, shadeHexColor(colors.skinHex, skinSpec.shadowDepth));

  const jawCtrlW = isZepeto ? fJawW * (isMascStruct ? 0.46 : 0.42) : fJawW * 0.52;
  const chinCtrlY = isZepeto ? botY - fHeadH * 0.062 : botY - fHeadH * 0.04;
  const chinSpan = fHeadW * (isZepeto ? (isMascStruct ? 0.124 : 0.094) : 0.14) * chinWidthMult;

  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  // Right cranium & temple
  ctx.bezierCurveTo(
    cx + fHeadW * (isZepeto ? 0.352 : 0.34),
    topY,
    cx + fHeadW * (isZepeto ? 0.504 : 0.5),
    topY + fHeadH * (isZepeto ? 0.166 : 0.16),
    cx + fHeadW * (isZepeto ? 0.486 : 0.48),
    browY,
  );
  if (isZepeto) {
    // C1-continuous ZEPETO 3D clay cheek-to-jaw-to-chin contour (temple -> malar -> gonion -> rounded apex)
    const templeX = fHeadW * 0.486;
    const cheekY = cy + fHeadH * 0.11;
    const cheekAnchorW = fMalarW * 0.468 + fHeadW * 0.018;
    const cheekHandleDx = fMalarW * 0.018;
    const cheekHandleDy = fHeadH * 0.056;

    const jawEndY = jawY + fHeadH * 0.056;
    const jawAnchorW = clampMorphRange(jawCtrlW, fHeadW * 0.25, cheekAnchorW * (isMascStruct ? 0.94 : 0.87));
    const jawHandleDx = fJawW * (isMascStruct ? 0.056 : 0.048);
    const jawHandleDy = fHeadH * 0.054;
    const chinHandleW = chinSpan * (isMascStruct ? 1.38 : 1.28);

    // Right: Temple -> Cheek -> Mandible -> Chin Apex
    ctx.bezierCurveTo(
      cx + templeX - fHeadW * 0.005,
      browY + fHeadH * 0.064,
      cx + cheekAnchorW + cheekHandleDx,
      cheekY - cheekHandleDy,
      cx + cheekAnchorW,
      cheekY,
    );
    ctx.bezierCurveTo(
      cx + cheekAnchorW - cheekHandleDx * 1.15,
      cheekY + cheekHandleDy * 1.15,
      cx + jawAnchorW + jawHandleDx,
      jawEndY - jawHandleDy,
      cx + jawAnchorW,
      jawEndY,
    );
    ctx.bezierCurveTo(
      cx + jawAnchorW - jawHandleDx * 1.25,
      jawEndY + jawHandleDy * 1.25,
      cx + chinHandleW,
      botY,
      cx,
      botY,
    );
    // Left: Chin Apex -> Mandible -> Cheek -> Temple (exact mirror)
    ctx.bezierCurveTo(
      cx - chinHandleW,
      botY,
      cx - jawAnchorW + jawHandleDx * 1.25,
      jawEndY + jawHandleDy * 1.25,
      cx - jawAnchorW,
      jawEndY,
    );
    ctx.bezierCurveTo(
      cx - jawAnchorW - jawHandleDx,
      jawEndY - jawHandleDy,
      cx - cheekAnchorW + cheekHandleDx * 1.15,
      cheekY + cheekHandleDy * 1.15,
      cx - cheekAnchorW,
      cheekY,
    );
    ctx.bezierCurveTo(
      cx - cheekAnchorW - cheekHandleDx,
      cheekY - cheekHandleDy,
      cx - templeX + fHeadW * 0.005,
      browY + fHeadH * 0.064,
      cx - templeX,
      browY,
    );
  } else {
    // Right zygomatic cheekbone apex & gonial mandible
    ctx.quadraticCurveTo(cx + fMalarW * 0.525, cy + fHeadH * 0.035, cx + jawCtrlW, jawY);
    ctx.quadraticCurveTo(cx + fJawW * 0.4, chinCtrlY, cx + chinSpan, botY);
    ctx.quadraticCurveTo(cx, botY + fHeadH * 0.016, cx - chinSpan, botY);
    // Left gonial mandible & cheekbone
    ctx.quadraticCurveTo(cx - fJawW * 0.4, chinCtrlY, cx - jawCtrlW, jawY);
    ctx.quadraticCurveTo(cx - fMalarW * 0.525, cy + fHeadH * 0.035, cx - fHeadW * 0.48, browY);
  }
  // Left temple & cranium
  ctx.bezierCurveTo(
    cx - fHeadW * (isZepeto ? 0.504 : 0.5),
    topY + fHeadH * (isZepeto ? 0.166 : 0.16),
    cx - fHeadW * (isZepeto ? 0.352 : 0.34),
    topY,
    cx,
    topY,
  );
  ctx.closePath();
  ctx.fill();

  if (style === 'zepeto') {
    // True ZEPETO 3D studio key-to-rim lighting, clean porcelain/clay luminescence & soft rim falloff
    ctx.save();
    ctx.clip();

    // Directional upper-left warm key light across frontal facial planes
    const keyLight = ctx.createRadialGradient(
      cx - fHeadW * 0.08,
      cy - fHeadH * 0.14,
      fHeadW * 0.08,
      cx,
      cy - fHeadH * 0.02,
      fHeadH * 0.56,
    );
    keyLight.addColorStop(0, skinSpec.highlightRgba(0.32));
    keyLight.addColorStop(0.58, skinSpec.highlightRgba(0.11));
    keyLight.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = keyLight;
    ctx.fillRect(cx - fHeadW * 0.65, topY - 12, fHeadW * 1.3, fHeadH * 1.12);

    // Subtle rim falloff kept strictly to outer cranial/jaw edges so cheeks stay bright and smooth
    const edgeDepth = ctx.createRadialGradient(
      cx - fHeadW * 0.02,
      cy - fHeadH * 0.04,
      fHeadW * 0.34,
      cx,
      cy + fHeadH * 0.02,
      fHeadH * 0.52,
    );
    edgeDepth.addColorStop(0, 'rgba(0, 0, 0, 0)');
    edgeDepth.addColorStop(0.72, 'rgba(0, 0, 0, 0)');
    edgeDepth.addColorStop(0.88, skinSpec.shadowRgba(0.16, -20));
    edgeDepth.addColorStop(1, skinSpec.shadowRgba(0.34, -34));
    ctx.fillStyle = edgeDepth;
    ctx.fillRect(cx - fHeadW * 0.65, topY - 12, fHeadW * 1.3, fHeadH * 1.12);

    // Soft studio rim bounce along cheek/jaw silhouette
    ctx.strokeStyle = skinSpec.highlightRgba(0.28);
    ctx.lineWidth = Math.max(1.8, fHeadW * 0.018);
    ctx.stroke();

    const chinBounce = ctx.createRadialGradient(cx, botY - fHeadH * 0.025, 2, cx, botY - fHeadH * 0.015, fHeadW * 0.34);
    chinBounce.addColorStop(0, skinSpec.highlightRgba(0.28));
    chinBounce.addColorStop(1, skinSpec.highlightRgba(0));
    ctx.fillStyle = chinBounce;
    ctx.beginPath();
    ctx.ellipse(cx, botY - fHeadH * 0.025, fHeadW * 0.3, fHeadH * 0.065, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    drawStyleFaceOutlineAndShading(
      ctx,
      style,
      cx,
      cy,
      topY,
      botY,
      fHeadW,
      fHeadH,
      fMalarW,
      fJawW,
      jawY,
      colors.skinHex,
      skinSpec,
      gMod.cheekSoftness,
      traits.cheekboneProminence,
    );
  }

  // Authentic Human Cheekbone Warmth, Signature ZEPETO Brow-to-Bridge Socket & Warm Clay 3D Planes
  if (guides.subsurfacePlanes || style === 'zepeto' || style === 'atelier') {
    const blushAlpha = (style === 'zepeto' ? 0.225 : style === 'atelier' ? 0.08 : 0.06) * gMod.cheekSoftness;
    [-1, 1].forEach((dir) => {
      const bx = cx + dir * fMalarW * (style === 'zepeto' ? 0.295 : 0.28);
      const by = cy + fHeadH * (style === 'zepeto' ? 0.105 : 0.095);
      const blushR = fHeadW * (style === 'zepeto' ? 0.235 : 0.2);
      const blush = ctx.createRadialGradient(bx, by, 1, bx, by, blushR);
      blush.addColorStop(0, skinSpec.blushRgba(blushAlpha));
      blush.addColorStop(0.55, skinSpec.blushRgba(blushAlpha * 0.48));
      blush.addColorStop(1, skinSpec.blushRgba(0));
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.ellipse(bx, by, blushR, blushR * 0.78, dir * -0.18, 0, Math.PI * 2);
      ctx.fill();

      if (style === 'zepeto') {
        // Signature ZEPETO continuous curved orbital-to-nasal-bridge 3D socket sculpt
        const socketGrad = ctx.createRadialGradient(
          faceCx + dir * fNoseW * 0.44,
          (browY + eyeY) * 0.58,
          1,
          faceCx + dir * fNoseW * 0.44,
          (browY + eyeY) * 0.58,
          fHeadW * 0.115,
        );
        socketGrad.addColorStop(0, skinSpec.shadowRgba(0.38, -26));
        socketGrad.addColorStop(0.58, skinSpec.shadowRgba(0.16, -22));
        socketGrad.addColorStop(1, skinSpec.shadowRgba(0, -22));
        ctx.fillStyle = socketGrad;
        ctx.beginPath();
        ctx.ellipse(
          faceCx + dir * fNoseW * 0.44,
          (browY + eyeY) * 0.58,
          fHeadW * 0.088,
          fHeadH * 0.068,
          dir * 0.36,
          0,
          Math.PI * 2,
        );
        ctx.fill();

        // Smooth curved brow-underside into lateral bridge contour ribbon
        ctx.save();
        ctx.strokeStyle = skinSpec.shadowRgba(0.26, -28);
        ctx.lineWidth = Math.max(2.2, fHeadW * 0.036);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(faceCx + dir * fHeadW * 0.145, browY + fHeadH * 0.012);
        ctx.quadraticCurveTo(
          faceCx + dir * fNoseW * 0.46,
          eyeY - fHeadH * 0.025,
          faceCx + dir * fNoseW * 0.32,
          eyeY + fHeadH * 0.075,
        );
        ctx.stroke();
        ctx.restore();

        // Clean under-eye malar lift glow
        const malarLift = ctx.createRadialGradient(
          cx + dir * fMalarW * 0.23,
          eyeY + fHeadH * 0.085,
          1,
          cx + dir * fMalarW * 0.23,
          eyeY + fHeadH * 0.085,
          fHeadW * 0.15,
        );
        malarLift.addColorStop(0, skinSpec.highlightRgba(0.22));
        malarLift.addColorStop(1, skinSpec.highlightRgba(0));
        ctx.fillStyle = malarLift;
        ctx.beginPath();
        ctx.ellipse(cx + dir * fMalarW * 0.23, eyeY + fHeadH * 0.085, fHeadW * 0.14, fHeadH * 0.055, dir * -0.15, 0, Math.PI * 2);
        ctx.fill();

        const templeGrad = ctx.createRadialGradient(
          cx + dir * fHeadW * 0.43,
          browY + fHeadH * 0.01,
          1,
          cx + dir * fHeadW * 0.43,
          browY + fHeadH * 0.01,
          fHeadW * 0.14,
        );
        templeGrad.addColorStop(0, skinSpec.shadowRgba(0.18, -24));
        templeGrad.addColorStop(1, skinSpec.shadowRgba(0, -24));
        ctx.fillStyle = templeGrad;
        ctx.beginPath();
        ctx.ellipse(cx + dir * fHeadW * 0.43, browY + fHeadH * 0.01, fHeadW * 0.13, fHeadH * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft buccal shadow below malar apple (warm clay zygomatic sculpt)
      const hollowGrad = ctx.createRadialGradient(
        cx + dir * fMalarW * 0.35,
        cy + fHeadH * 0.2,
        1,
        cx + dir * fMalarW * 0.35,
        cy + fHeadH * 0.2,
        fHeadW * 0.17,
      );
      hollowGrad.addColorStop(0, style === 'zepeto' ? skinSpec.shadowRgba(0.32, -28) : 'rgba(22, 10, 8, 0.14)');
      hollowGrad.addColorStop(1, style === 'zepeto' ? skinSpec.shadowRgba(0, -28) : 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = hollowGrad;
      ctx.beginPath();
      ctx.ellipse(cx + dir * fMalarW * 0.35, cy + fHeadH * 0.2, fHeadW * 0.17, fHeadH * 0.12, dir * 0.24, 0, Math.PI * 2);
      ctx.fill();

      // Zygomatic cheekbone subtle specular plane
      const cheekGlow = ctx.createRadialGradient(
        cx + dir * fMalarW * 0.27,
        cy + fHeadH * (style === 'zepeto' ? 0.088 : 0.054),
        1,
        cx + dir * fMalarW * 0.27,
        cy + fHeadH * (style === 'zepeto' ? 0.088 : 0.054),
        fHeadW * (style === 'zepeto' ? 0.135 : 0.11),
      );
      cheekGlow.addColorStop(0, skinSpec.highlightRgba(style === 'zepeto' ? 0.26 : 0.1));
      cheekGlow.addColorStop(1, skinSpec.highlightRgba(0));
      ctx.fillStyle = cheekGlow;
      ctx.beginPath();
      ctx.ellipse(cx + dir * fMalarW * 0.27, cy + fHeadH * (style === 'zepeto' ? 0.088 : 0.054), fHeadW * 0.125, fHeadH * 0.075, dir * -0.2, 0, Math.PI * 2);
      ctx.fill();

      if (style !== 'zepeto') {
        ctx.strokeStyle = 'rgba(24, 10, 8, 0.09)';
        ctx.lineWidth = Math.max(1.0, fHeadW * 0.015);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + dir * fNoseW * 0.56, noseY + fHeadH * 0.006);
        ctx.quadraticCurveTo(cx + dir * fHeadW * 0.18, cy + fHeadH * 0.22, cx + dir * fHeadW * 0.215, mouthY + fHeadH * 0.02);
        ctx.stroke();
      }
    });

    // Forehead frontal eminence soft 3D dome sheen
    const fhGlow = ctx.createRadialGradient(
      cx,
      (hairlineY + browY) * 0.54,
      2,
      cx,
      (hairlineY + browY) * 0.54,
      fHeadW * 0.34,
    );
    fhGlow.addColorStop(0, skinSpec.highlightRgba(style === 'zepeto' ? 0.28 : 0.09));
    fhGlow.addColorStop(1, skinSpec.highlightRgba(0));
    ctx.fillStyle = fhGlow;
    ctx.beginPath();
    ctx.ellipse(cx, (hairlineY + browY) * 0.54, fHeadW * 0.3, (browY - hairlineY) * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glabella & dorsal bridge highlight
    ctx.fillStyle = skinSpec.highlightRgba(style === 'zepeto' ? 0.26 : 0.12);
    ctx.beginPath();
    ctx.ellipse(cx, (browY + noseY) * 0.48, fNoseW * 0.15, (noseY - browY) * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mentolabial fold depth below lower lip + crisp ZEPETO chin highlight dot
    const mentoGrad = ctx.createRadialGradient(cx, mouthY + fHeadH * 0.048, 1, cx, mouthY + fHeadH * 0.048, fHeadW * 0.11);
    mentoGrad.addColorStop(0, style === 'zepeto' ? skinSpec.shadowRgba(0.46, -34) : 'rgba(20, 10, 8, 0.12)');
    mentoGrad.addColorStop(1, style === 'zepeto' ? skinSpec.shadowRgba(0, -34) : 'rgba(20, 10, 8, 0)');
    ctx.fillStyle = mentoGrad;
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + fHeadH * 0.048, fHeadW * 0.105, fHeadH * 0.019, 0, 0, Math.PI * 2);
    ctx.fill();

    const chinGlow = ctx.createRadialGradient(cx, botY - fHeadH * 0.06, 1, cx, botY - fHeadH * 0.06, fHeadW * 0.12);
    chinGlow.addColorStop(0, skinSpec.highlightRgba(style === 'zepeto' ? 0.32 : 0.11));
    chinGlow.addColorStop(1, skinSpec.highlightRgba(0));
    ctx.fillStyle = chinGlow;
    ctx.beginPath();
    ctx.ellipse(cx, botY - fHeadH * 0.06, fHeadW * 0.11, fHeadH * 0.036, 0, 0, Math.PI * 2);
    ctx.fill();

    if (appearance.hairstyle !== 'Buzzcut / Shaved') {
      const foreheadShadowY = topY + (hairlineY - topY) * 0.9;
      const hairOcc = ctx.createLinearGradient(cx, topY, cx, foreheadShadowY + fHeadH * 0.075);
      hairOcc.addColorStop(0, style === 'zepeto' ? skinSpec.shadowRgba(0.42, -38) : 'rgba(0, 0, 0, 0.12)');
      hairOcc.addColorStop(0.65, style === 'zepeto' ? skinSpec.shadowRgba(0.14, -28) : 'rgba(0, 0, 0, 0.05)');
      hairOcc.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = hairOcc;
      ctx.beginPath();
      ctx.ellipse(cx, foreheadShadowY, fHeadW * 0.42, fHeadH * 0.095, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Eye Proportions (Iconic ZEPETO large expressive rounded-almond eyes vs all separated Draw styles)
  const frontStyleSpec = getDrawingStyleSpec(style);
  const eyeOffsetX =
    fHeadW *
    (style === 'zepeto'
      ? 0.214 + softMorphDelta(traits.interocularDistance, 0.95) * 0.017
      : 0.198 + ((traits.interocularDistance - 50) / 100) * 0.04);
  const apertureMod =
    style === 'zepeto'
      ? 0.985 + softMorphDelta(traits.eyeAperture, 0.9) * 0.095
      : 0.88 + (traits.eyeAperture / 100) * 0.22;
  let eyeW =
    fHeadW *
    (style === 'zepeto'
      ? (!isMascStruct ? 0.214 : 0.202) * 1.03
      : 0.155 * frontStyleSpec.eyeScaleW) *
    apertureMod;
  let eyeH =
    fHeadH *
    (style === 'zepeto'
      ? (!isMascStruct ? 0.086 : 0.078) * 1.03
      : style === 'atelier'
      ? 0.039 * 0.88
      : 0.044 * frontStyleSpec.eyeScaleH) *
    apertureMod;
  let tiltAngle = eyeTilt;

  if (appearance.eyeShape === 'Round / Doe') {
    eyeW *= 0.96;
    eyeH *= 1.16;
    tiltAngle *= 0.5;
  } else if (appearance.eyeShape === 'Upturned / Fox') {
    eyeW *= 1.07;
    eyeH *= 0.88;
    tiltAngle += 0.13;
  } else if (appearance.eyeShape === 'Downturned / Puppy') {
    eyeW *= 1.02;
    eyeH *= 0.96;
    tiltAngle -= 0.13;
  } else if (appearance.eyeShape === 'Deep-Set Narrow') {
    eyeW *= 1.04;
    eyeH *= 0.8;
  }

  const browThick =
    fHeadH *
    ((style === 'zepeto' ? 0.02 : 0.0165) + (traits.browRidge / 100) * 0.009) *
    gMod.browThickness *
    (appearance.browShape === 'Thick / Bushy' ? 1.34 : appearance.browShape === 'Thin / Tapered' ? 0.65 : 1);

  [-1, 1].forEach((dir) => {
    const ex = faceCx + dir * eyeOffsetX;

    // Natural orbital socket depth, supraorbital overhang & soft infraorbital cushion in ZEPETO 3D
    if (style === 'zepeto') {
      const browShadowScale = appearance.gender === 'Feminine' ? 0.78 : appearance.gender === 'Non-Binary Soft' ? 0.88 : 1.0;
      const browShadowAlpha = (0.34 + (traits.browRidge / 100) * 0.14) * browShadowScale;
      const upperTint = ctx.createRadialGradient(ex, eyeY - eyeH * 0.44, eyeW * 0.08, ex, eyeY - eyeH * 0.44, eyeW * 0.72);
      upperTint.addColorStop(0, skinSpec.shadowRgba(browShadowAlpha, -30));
      upperTint.addColorStop(0.65, skinSpec.shadowRgba(0.14 * browShadowScale, -24));
      upperTint.addColorStop(1, skinSpec.shadowRgba(0, -24));
      ctx.fillStyle = upperTint;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY - eyeH * 0.44, eyeW * 0.68, eyeH * 0.56, -dir * tiltAngle, 0, Math.PI * 2);
      ctx.fill();

      // Rich warm coral-peach ZEPETO upper & outer-lower eyeshadow blend
      if (gMod.lashBoost >= 1.05) {
        const shadowStrength = gMod.lashBoost >= 1.2 ? 0.23 : 0.14;
        const lidWarmth = ctx.createRadialGradient(ex, eyeY - eyeH * 0.26, eyeW * 0.05, ex, eyeY - eyeH * 0.26, eyeW * 0.62);
        lidWarmth.addColorStop(0, skinSpec.blushRgba(shadowStrength));
        lidWarmth.addColorStop(0.65, skinSpec.blushRgba(shadowStrength * 0.45));
        lidWarmth.addColorStop(1, skinSpec.blushRgba(0));
        ctx.fillStyle = lidWarmth;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY - eyeH * 0.26, eyeW * 0.58, eyeH * 0.44, -dir * tiltAngle, 0, Math.PI * 2);
        ctx.fill();

        const lowerOuterShade = ctx.createRadialGradient(ex + dir * eyeW * 0.22, eyeY + eyeH * 0.46, 1, ex + dir * eyeW * 0.22, eyeY + eyeH * 0.46, eyeW * 0.36);
        lowerOuterShade.addColorStop(0, skinSpec.blushRgba(shadowStrength * 0.65));
        lowerOuterShade.addColorStop(1, skinSpec.blushRgba(0));
        ctx.fillStyle = lowerOuterShade;
        ctx.beginPath();
        ctx.ellipse(ex + dir * eyeW * 0.22, eyeY + eyeH * 0.46, eyeW * 0.34, eyeH * 0.2, -dir * tiltAngle, 0, Math.PI * 2);
        ctx.fill();
      }

      // Delicate lower-eyelid orbicularis cushion highlight + warm fold shadow
      ctx.fillStyle = skinSpec.highlightRgba(appearance.gender === 'Feminine' ? 0.24 : 0.16);
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + eyeH * 0.68, eyeW * 0.42, eyeH * 0.15, -dir * tiltAngle, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skinSpec.shadowRgba(0.24, -26);
      ctx.beginPath();
      ctx.ellipse(ex - dir * eyeW * 0.05, eyeY + eyeH * 0.88, eyeW * 0.46, eyeH * 0.16, -dir * tiltAngle, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'manhwa' || style === 'manhua') {
      // Manhwa / Manhua rosy upper-lid & outer-lower guofeng/webtoon eye tint + delicate aegyo-sal glow
      const tintA = style === 'manhua' ? 0.24 : 0.16;
      const lidRose = ctx.createRadialGradient(ex + dir * eyeW * 0.18, eyeY - eyeH * 0.15, 1, ex + dir * eyeW * 0.12, eyeY - eyeH * 0.1, eyeW * 0.64);
      lidRose.addColorStop(0, skinSpec.blushRgba(tintA));
      lidRose.addColorStop(1, skinSpec.blushRgba(0));
      ctx.fillStyle = lidRose;
      ctx.beginPath();
      ctx.ellipse(ex + dir * eyeW * 0.14, eyeY - eyeH * 0.1, eyeW * 0.62, eyeH * 0.48, -dir * tiltAngle, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skinSpec.highlightRgba(0.2);
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + eyeH * 0.66, eyeW * 0.38, eyeH * 0.14, -dir * tiltAngle, 0, Math.PI * 2);
      ctx.fill();
    } else if (style !== 'cartoonNetwork' && style !== 'nickelodeon') {
      ctx.fillStyle = 'rgba(26, 12, 8, 0.1)';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY - eyeH * 0.55, eyeW * 0.64, eyeH * 0.6, -dir * tiltAngle, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(26, 12, 8, 0.065)';
      ctx.beginPath();
      ctx.ellipse(ex - dir * eyeW * 0.08, eyeY + eyeH * 0.95, eyeW * 0.52, eyeH * 0.3, -dir * tiltAngle, 0, Math.PI * 2);
      ctx.fill();
    }

    // Style-specific sculpted Eyebrow
    const bStartX = ex - dir * eyeW * 0.84;
    const bEndX = ex + dir * eyeW * 0.92;
    const bPeakY =
      browY -
      (appearance.browShape === 'High Arched'
        ? fHeadH * 0.036
        : appearance.browShape === 'Straight Korean'
        ? fHeadH * 0.008
        : fHeadH * 0.022);
    const bEndY =
      browY +
      (appearance.browShape === 'Angled Sharp'
        ? -fHeadH * 0.012
        : appearance.browShape === 'Straight Korean'
        ? -fHeadH * 0.004
        : fHeadH * 0.008);

    drawStyledEyebrow(
      ctx,
      style,
      bStartX,
      browY + fHeadH * 0.004,
      ex + dir * eyeW * 0.12,
      bPeakY,
      bEndX,
      bEndY,
      browThick,
      colors.hairHex,
      eyeW,
      dir,
    );

    const openRatio = Math.max(0.05, 1 - anim.blinkAmount);
    const curEyeH = Math.max(1.5, eyeH * openRatio);

    ctx.save();
    ctx.translate(ex, eyeY);
    ctx.rotate(-dir * tiltAngle);

    // Spherical Sclera
    const scleraGrad = ctx.createRadialGradient(0, 0, eyeW * 0.08, 0, 0, eyeW * 0.62);
    scleraGrad.addColorStop(0, style === 'atelier' ? '#f3f4f6' : '#ffffff');
    scleraGrad.addColorStop(0.76, style === 'atelier' ? '#e2e5ea' : style === 'zepeto' ? '#eef2f7' : style === 'cartoonNetwork' || style === 'nickelodeon' ? '#ffffff' : '#f7f8fb');
    scleraGrad.addColorStop(1, style === 'atelier' ? '#c5cbd4' : style === 'zepeto' ? '#d4dae6' : style === 'cartoonNetwork' || style === 'nickelodeon' ? '#f8fafc' : '#e0e5ee');
    ctx.fillStyle = scleraGrad;
    traceAlmondEyePath(ctx, eyeW, curEyeH, -dir, frontStyleSpec.eyeAspectMode);
    ctx.fill();

    // Medial caruncle (realistic / semi-real styles)
    if (openRatio > 0.25 && style !== 'cartoonNetwork' && style !== 'nickelodeon' && style !== 'anime' && style !== 'chibi') {
      ctx.fillStyle = style === 'zepeto' ? 'rgba(206, 110, 114, 0.54)' : 'rgba(184, 96, 98, 0.48)';
      ctx.beginPath();
      ctx.arc(-dir * eyeW * 0.47, curEyeH * 0.04, Math.max(0.95, curEyeH * 0.11), 0, Math.PI * 2);
      ctx.fill();
      if (style === 'zepeto') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(-dir * eyeW * 0.44, curEyeH * 0.09, Math.max(0.55, curEyeH * 0.045), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (openRatio > 0.22) {
      const irisMultW = style === 'zepeto' ? 0.34 : style === 'manhwa' || style === 'manhua' ? 0.275 : style === 'disney' || style === 'anime' || style === 'chibi' ? 0.295 : style === 'nickelodeon' || style === 'cartoonNetwork' ? 0.265 : 0.225;
      const irisMultH = style === 'zepeto' ? 0.64 : style === 'disney' || style === 'anime' || style === 'chibi' || style === 'nickelodeon' ? 0.58 : 0.52;
      const irisR = Math.min(eyeW * irisMultW, curEyeH * irisMultH);

      ctx.save();
      traceAlmondEyePath(ctx, eyeW, curEyeH, -dir, frontStyleSpec.eyeAspectMode);
      ctx.clip();

      drawRealisticIrisAndPupil(
        ctx,
        (anim.eyeLookX ?? 0) * eyeW * 0.05,
        -curEyeH * 0.015 + (anim.eyeLookY ?? 0) * curEyeH * 0.04,
        irisR,
        colors.eyeHex,
        style,
      );

      // Upper eyelid soft cast shadow inside eye fissure (skip flat CN cartoon)
      if (style !== 'cartoonNetwork') {
        const lidShadow = ctx.createLinearGradient(0, -curEyeH * 0.58, 0, -curEyeH * 0.02);
        lidShadow.addColorStop(0, style === 'zepeto' ? 'rgba(14, 10, 18, 0.36)' : 'rgba(12, 10, 14, 0.36)');
        lidShadow.addColorStop(1, 'rgba(12, 10, 14, 0)');
        ctx.fillStyle = lidShadow;
        ctx.fillRect(-eyeW * 0.6, -curEyeH * 0.6, eyeW * 1.2, curEyeH * 0.56);
      }

      ctx.restore();
    }

    if (style === 'cartoonNetwork' || style === 'nickelodeon') {
      // Bold enclosed graphic eye contour for CN & Nickelodeon
      ctx.strokeStyle = frontStyleSpec.outlineColor(colors.skinHex);
      ctx.lineWidth = style === 'cartoonNetwork' ? 2.45 : 2.15;
      traceAlmondEyePath(ctx, eyeW, curEyeH, -dir, frontStyleSpec.eyeAspectMode);
      ctx.stroke();
    } else {
      // Flesh-toned / pearlescent lower eyelid margin (waterline)
      ctx.strokeStyle = style === 'zepeto' && gMod.lashBoost >= 1.25 ? 'rgba(252, 240, 240, 0.58)' : shadeHexColor(colors.skinHex, -4);
      ctx.lineWidth = Math.max(0.85, curEyeH * 0.09);
      ctx.beginPath();
      ctx.moveTo(-dir * eyeW * 0.46, curEyeH * 0.08);
      ctx.bezierCurveTo(
        -dir * eyeW * 0.18,
        curEyeH * 0.56,
        dir * eyeW * 0.2,
        curEyeH * 0.58,
        dir * eyeW * 0.5,
        0,
      );
      ctx.stroke();
    }

    // Style-specific upper eyelash liner + feathered outer lashes
    const lashW =
      (style === 'zepeto'
        ? Math.max(1.3, fHeadW * 0.022)
        : style === 'disney'
        ? 2.65
        : style === 'cartoonNetwork'
        ? 2.85
        : style === 'nickelodeon'
        ? 2.45
        : style === 'anime'
        ? 2.45
        : style === 'chibi'
        ? 2.25
        : style === 'manhwa' || style === 'manhua'
        ? 2.1
        : style === 'indie'
        ? 2.0
        : style === 'comic'
        ? 2.2
        : 1.2) *
      (0.78 + gMod.lashBoost * 0.26);
    const lashColor =
      style === 'comic' || style === 'anime' || style === 'chibi' || style === 'cartoonNetwork' || style === 'disney'
        ? '#09090b'
        : style === 'nickelodeon'
        ? '#101016'
        : style === 'indie'
        ? '#241b18'
        : style === 'zepeto'
        ? shadeHexColor(colors.hairHex, -52)
        : shadeHexColor(colors.hairHex, -38);
    const wingOut =
      style === 'manhua'
        ? 0.66
        : style === 'manhwa' || style === 'anime' || style === 'chibi' || style === 'disney'
        ? 0.59
        : style === 'zepeto'
        ? gMod.lashBoost >= 1.25
          ? 0.59
          : 0.54
        : 0.52;
    const wingLift =
      style === 'manhua'
        ? 0.28
        : style === 'manhwa' || style === 'anime' || style === 'chibi' || style === 'disney'
        ? 0.16
        : style === 'zepeto'
        ? gMod.lashBoost >= 1.25
          ? 0.16
          : 0.08
        : 0.04;
    const lp0x = -dir * eyeW * 0.5;
    const lp0y = curEyeH * 0.04;
    const lp1x = -dir * eyeW * 0.22;
    const lp1y = -curEyeH * 0.62;
    const lp2x = dir * eyeW * 0.18;
    const lp2y = -curEyeH * 0.56;
    const lp3x = dir * eyeW * wingOut;
    const lp3y = -curEyeH * wingLift;

    ctx.strokeStyle = lashColor;
    ctx.lineWidth = lashW;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lp0x, lp0y);
    ctx.bezierCurveTo(lp1x, lp1y, lp2x, lp2y, lp3x, lp3y);
    ctx.stroke();

    if (
      (style === 'atelier' || style === 'zepeto' || style === 'anime' || style === 'manhwa' || style === 'manhua' || style === 'disney' || style === 'nickelodeon') &&
      anim.blinkAmount < 0.45
    ) {
      const lashCount = style === 'zepeto' ? (gMod.lashBoost >= 1.25 ? 10 : 7) : style === 'disney' || style === 'nickelodeon' ? 3 : style === 'manhwa' || style === 'manhua' ? 4 : style === 'anime' ? 4 : 7;
      ctx.lineWidth = style === 'zepeto' ? Math.max(0.65, fHeadW * 0.0085) : style === 'disney' || style === 'nickelodeon' ? 1.55 : style === 'anime' ? 1.15 : 0.78;
      ctx.globalAlpha = style === 'zepeto' ? 0.85 : 0.88;
      for (let l = 0; l < lashCount; l++) {
        const lt = (style === 'anime' || style === 'disney' || style === 'nickelodeon' ? 0.58 : style === 'zepeto' || style === 'manhwa' || style === 'manhua' ? 0.36 : 0.22) +
          (l / Math.max(1, lashCount - 1)) * (style === 'anime' || style === 'disney' || style === 'nickelodeon' ? 0.38 : style === 'zepeto' ? 0.62 : 0.58);
        const omt = 1 - lt;
        const lx = omt * omt * omt * lp0x + 3 * omt * omt * lt * lp1x + 3 * omt * lt * lt * lp2x + lt * lt * lt * lp3x;
        const ly = omt * omt * omt * lp0y + 3 * omt * omt * lt * lp1y + 3 * omt * lt * lt * lp2y + lt * lt * lt * lp3y;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo(
          lx + dir * eyeW * 0.04,
          ly - curEyeH * (0.09 + lt * 0.11) * gMod.lashBoost,
          lx + dir * eyeW * (0.08 + lt * 0.025),
          ly - curEyeH * (0.16 + lt * 0.18) * gMod.lashBoost,
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Subtle lower lash-line depth
    if (style !== 'cartoonNetwork' && style !== 'nickelodeon') {
      ctx.strokeStyle = style === 'zepeto' ? skinSpec.shadowRgba(0.45, -45) : style === 'indie' ? 'rgba(36, 27, 24, 0.56)' : 'rgba(42, 22, 18, 0.22)';
      ctx.lineWidth = style === 'zepeto' ? 0.88 : style === 'indie' ? 1.1 : 0.78;
      ctx.beginPath();
      ctx.moveTo(-dir * eyeW * 0.44, curEyeH * 0.14);
      ctx.bezierCurveTo(
        -dir * eyeW * 0.16,
        curEyeH * 0.64,
        dir * eyeW * 0.18,
        curEyeH * 0.66,
        dir * eyeW * 0.48,
        curEyeH * 0.06,
      );
      ctx.stroke();
    }

    if ((style === 'zepeto' || style === 'manhwa' || style === 'manhua') && anim.blinkAmount < 0.45 && gMod.lashBoost >= 1.0) {
      const lowerLashCount = gMod.lashBoost >= 1.2 ? 5 : 3;
      ctx.save();
      ctx.strokeStyle = lashColor;
      ctx.globalAlpha = style === 'zepeto' ? 0.74 : 0.54;
      ctx.lineWidth = Math.max(0.55, fHeadW * 0.0068);
      ctx.lineCap = 'round';
      for (let ll = 0; ll < lowerLashCount; ll++) {
        const frac = ll / Math.max(1, lowerLashCount - 1);
        const bx = dir * eyeW * (0.04 + frac * 0.38);
        const by = curEyeH * (0.56 - frac * 0.38);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(
          bx + dir * eyeW * 0.03,
          by + curEyeH * (0.11 + frac * 0.08),
          bx + dir * eyeW * (0.06 + frac * 0.02),
          by + curEyeH * (0.2 + frac * 0.14) * Math.min(1.25, gMod.lashBoost),
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    // Epicanthic Fold vs Double Eyelid Crease
    if (anim.blinkAmount < 0.6 && style !== 'cartoonNetwork' && style !== 'nickelodeon') {
      ctx.strokeStyle = style === 'zepeto' ? skinSpec.shadowRgba(0.62, -36) : style === 'indie' ? '#241b18' : skinSpec.creaseColor;
      ctx.globalAlpha = style === 'zepeto' ? 0.78 : style === 'anime' ? 0.55 : 0.88;
      ctx.lineWidth = style === 'zepeto' ? 0.95 : 0.92;
      if (eyelid === 'Monolid / Epicanthic') {
        ctx.beginPath();
        ctx.moveTo(-dir * eyeW * 0.32, -curEyeH * 0.34);
        ctx.quadraticCurveTo(-dir * eyeW * 0.52, -curEyeH * 0.14, -dir * eyeW * 0.52, curEyeH * 0.14);
        ctx.stroke();
      } else if (eyelid === 'Tapered Double') {
        ctx.beginPath();
        ctx.moveTo(-dir * eyeW * 0.42, -curEyeH * 0.08);
        ctx.quadraticCurveTo(0, -curEyeH * 0.74, dir * eyeW * 0.52, -curEyeH * 0.22);
        ctx.stroke();
      } else if (eyelid === 'Hooded') {
        ctx.beginPath();
        ctx.moveTo(-dir * eyeW * 0.44, -curEyeH * 0.34);
        ctx.quadraticCurveTo(dir * eyeW * 0.12, -curEyeH * 0.56, dir * eyeW * 0.54, -curEyeH * 0.06);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, -curEyeH * (style === 'zepeto' ? 0.32 : 0.28), eyeW * 0.52, eyeH * (style === 'zepeto' ? 0.42 : 0.36), 0, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  });

  // Style-Adapted Nose rendering honoring phenotype nasalWidth & nasalBridgeHeight
  const bridgeHFactor = 0.7 + (traits.nasalBridgeHeight / 100) * 0.5;
  if (style === 'zepeto') {
    // Authentic ZEPETO Outline-Free 3D Nose: warm lateral slopes + smooth dorsal sheen + glowing tip + soft nostrils
    const bridgeShade = -22 - (traits.nasalBridgeHeight / 100) * 10;
    const isAquiline = appearance.noseShape === 'Aquiline / Roman';
    const isButton = appearance.noseShape === 'Button / Upturned';
    const bridgeTopY = eyeY + fHeadH * (isButton ? 0.025 : 0.008);

    [-1, 1].forEach((dir) => {
      const sideGrad = ctx.createLinearGradient(faceCx, noseY, faceCx + dir * fNoseW * 0.52, noseY);
      sideGrad.addColorStop(0, skinSpec.shadowRgba(0, bridgeShade));
      sideGrad.addColorStop(0.5, skinSpec.shadowRgba(0.56, bridgeShade));
      sideGrad.addColorStop(1, skinSpec.shadowRgba(0, bridgeShade));
      ctx.fillStyle = sideGrad;
      ctx.beginPath();
      ctx.ellipse(faceCx + dir * fNoseW * 0.23, (bridgeTopY + noseY) * 0.54, fNoseW * 0.2, (noseY - bridgeTopY) * 0.56, -dir * 0.08, 0, Math.PI * 2);
      ctx.fill();
    });

    const tipShadow = ctx.createRadialGradient(faceCx, noseY + fHeadH * 0.011, 1, faceCx, noseY + fHeadH * 0.012, fNoseW * 0.48);
    tipShadow.addColorStop(0, skinSpec.shadowRgba(0.68, -36));
    tipShadow.addColorStop(0.58, skinSpec.shadowRgba(0.32, -24));
    tipShadow.addColorStop(1, skinSpec.shadowRgba(0, -24));
    ctx.fillStyle = tipShadow;
    ctx.beginPath();
    ctx.ellipse(faceCx, noseY + fHeadH * 0.011, fNoseW * 0.45, fHeadH * 0.017, 0, 0, Math.PI * 2);
    ctx.fill();

    [-1, 1].forEach((dir) => {
      const alarGrad = ctx.createRadialGradient(
        faceCx + dir * fNoseW * 0.36,
        noseY + fHeadH * 0.004,
        1,
        faceCx + dir * fNoseW * 0.38,
        noseY + fHeadH * 0.007,
        fNoseW * 0.24,
      );
      alarGrad.addColorStop(0, skinSpec.shadowRgba(0.36, -24));
      alarGrad.addColorStop(0.6, skinSpec.shadowRgba(0.16, -18));
      alarGrad.addColorStop(1, skinSpec.shadowRgba(0, -18));
      ctx.fillStyle = alarGrad;
      ctx.beginPath();
      ctx.ellipse(faceCx + dir * fNoseW * 0.38, noseY + fHeadH * 0.007, fNoseW * 0.22, fHeadH * 0.016, dir * 0.22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skinSpec.shadowRgba(0.76, -54);
      ctx.beginPath();
      ctx.ellipse(faceCx + dir * fNoseW * 0.21, noseY + fHeadH * 0.012, fNoseW * 0.072, fHeadH * 0.005, dir * 0.18, 0, Math.PI * 2);
      ctx.fill();
    });

    const bridgeGrad = ctx.createLinearGradient(faceCx, bridgeTopY, faceCx, noseY - fHeadH * 0.006);
    bridgeGrad.addColorStop(0, skinSpec.highlightRgba(0.24 * bridgeHFactor));
    bridgeGrad.addColorStop(isAquiline ? 0.45 : 0.6, skinSpec.highlightRgba(0.4 * bridgeHFactor));
    bridgeGrad.addColorStop(1, skinSpec.highlightRgba(0.28 * bridgeHFactor));
    ctx.fillStyle = bridgeGrad;
    ctx.beginPath();
    ctx.moveTo(faceCx - fNoseW * 0.105, bridgeTopY);
    ctx.quadraticCurveTo(faceCx - fNoseW * 0.06, (bridgeTopY + noseY) * 0.5, faceCx - fNoseW * 0.09, noseY - fHeadH * 0.01);
    ctx.lineTo(faceCx + fNoseW * 0.09, noseY - fHeadH * 0.01);
    ctx.quadraticCurveTo(faceCx + fNoseW * 0.06, (bridgeTopY + noseY) * 0.5, faceCx + fNoseW * 0.105, bridgeTopY);
    ctx.closePath();
    ctx.fill();

    const tipSss = ctx.createRadialGradient(faceCx, noseY - fHeadH * 0.002, 1, faceCx, noseY - fHeadH * 0.002, fNoseW * 0.28);
    tipSss.addColorStop(0, skinSpec.blushRgba(0.19));
    tipSss.addColorStop(1, skinSpec.blushRgba(0));
    ctx.fillStyle = tipSss;
    ctx.beginPath();
    ctx.ellipse(faceCx, noseY - fHeadH * 0.002, fNoseW * 0.27, fHeadH * 0.02, 0, 0, Math.PI * 2);
    ctx.fill();

    const tipGlow = ctx.createRadialGradient(faceCx - fNoseW * 0.02, noseY - fHeadH * 0.006, 0.5, faceCx, noseY - fHeadH * 0.004, fNoseW * 0.2);
    tipGlow.addColorStop(0, skinSpec.highlightRgba(0.56));
    tipGlow.addColorStop(0.55, skinSpec.highlightRgba(0.22));
    tipGlow.addColorStop(1, skinSpec.highlightRgba(0));
    ctx.fillStyle = tipGlow;
    ctx.beginPath();
    ctx.ellipse(faceCx - fNoseW * 0.015, noseY - fHeadH * 0.005, fNoseW * 0.17, fHeadH * 0.015, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style !== 'atelier' && style !== 'comic') {
    drawStyledNoseFront(ctx, style, faceCx, eyeY, noseY, fHeadH, fNoseW, colors.skinHex, skinSpec, bridgeHFactor);
  } else {
    const isInk = style === 'comic';
    [-1, 1].forEach((dir) => {
      ctx.strokeStyle = isInk ? '#09090b' : skinSpec.creaseColor;
      ctx.globalAlpha = isInk ? (dir === -1 ? 0.76 : 0.22) : dir === -1 ? 0.3 : 0.18;
      ctx.lineWidth = isInk ? (dir === -1 ? 1.65 : 0.9) : Math.max(2.0, fNoseW * 0.18);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(faceCx + dir * fNoseW * 0.17, eyeY + fHeadH * 0.02);
      ctx.quadraticCurveTo(faceCx + dir * fNoseW * 0.15, cy + fHeadH * 0.08, faceCx + dir * fNoseW * 0.23, noseY - fHeadH * 0.014);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    ctx.strokeStyle = skinSpec.highlightRgba(0.22 * bridgeHFactor);
    ctx.lineWidth = Math.max(1.8, fNoseW * 0.17);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(faceCx, eyeY + fHeadH * 0.025);
    ctx.lineTo(faceCx, noseY - fHeadH * 0.01);
    ctx.stroke();

    ctx.fillStyle = shadeHexColor(colors.skinHex, -22);
    ctx.beginPath();
    ctx.ellipse(faceCx, noseY + fHeadH * 0.011, fNoseW * 0.42, fHeadH * 0.013, 0, 0, Math.PI * 2);
    ctx.fill();

    const tipGrad = ctx.createRadialGradient(faceCx, noseY - fHeadH * 0.005, 1, faceCx, noseY, fNoseW * 0.28);
    tipGrad.addColorStop(0, shadeHexColor(colors.skinHex, 6));
    tipGrad.addColorStop(0.65, shadeHexColor(colors.skinHex, -3));
    tipGrad.addColorStop(1, shadeHexColor(colors.skinHex, -16));
    ctx.fillStyle = tipGrad;
    ctx.beginPath();
    ctx.ellipse(faceCx, noseY, fNoseW * 0.25, fHeadH * 0.024, 0, 0, Math.PI * 2);
    ctx.fill();

    [-1, 1].forEach((dir) => {
      ctx.fillStyle = shadeHexColor(colors.skinHex, -12);
      ctx.beginPath();
      ctx.ellipse(faceCx + dir * fNoseW * 0.42, noseY + fHeadH * 0.008, fNoseW * 0.21, fHeadH * 0.016, dir * 0.22, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isInk ? '#09090b' : skinSpec.creaseColor;
      ctx.globalAlpha = isInk ? 0.85 : 0.72;
      ctx.lineWidth = isInk ? 1.25 : 0.9;
      ctx.beginPath();
      ctx.arc(faceCx + dir * fNoseW * 0.42, noseY + fHeadH * 0.006, fNoseW * 0.19, dir === 1 ? -0.55 : Math.PI * 0.55, dir === 1 ? Math.PI * 0.42 : Math.PI * 1.52);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.fillStyle = 'rgba(24, 10, 8, 0.38)';
      ctx.beginPath();
      ctx.ellipse(faceCx + dir * fNoseW * 0.24, noseY + fHeadH * 0.013, fNoseW * 0.085, fHeadH * 0.006, dir * 0.18, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  if (style === 'zepeto' || style === 'atelier' || guides.subsurfacePlanes) {
    if (style !== 'zepeto') {
      ctx.fillStyle = skinSpec.highlightRgba(0.28);
      ctx.beginPath();
      ctx.ellipse(faceCx, noseY - fHeadH * 0.004, Math.max(1.4, fNoseW * 0.12), Math.max(1.1, fHeadH * 0.009), 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle philtrum dimple & columns
    ctx.fillStyle = style === 'zepeto' ? 'rgba(22, 10, 8, 0.05)' : 'rgba(22, 10, 8, 0.07)';
    ctx.beginPath();
    ctx.ellipse(faceCx, (noseY + mouthY) * 0.5, fNoseW * 0.11, (mouthY - noseY) * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = skinSpec.highlightRgba(style === 'zepeto' ? 0.22 : 0.14);
    ctx.lineWidth = 1;
    [-1, 1].forEach((dir) => {
      ctx.beginPath();
      ctx.moveTo(faceCx + dir * fNoseW * 0.12, noseY + fHeadH * 0.022);
      ctx.lineTo(faceCx + dir * fNoseW * 0.15, mouthY - fHeadH * 0.024);
      ctx.stroke();
    });
  }

  // Style-Adapted Lips & Oral Commissure Corner Dimples
  const lipFullBoost = 0.78 + (traits.lipFullness / 100) * 0.52;
  const lipW = fHeadW * (appearance.lipShape === 'Wide Smile' ? 0.265 : 0.215) * gMod.lipFullness;
  const lipH =
    fHeadH *
    (appearance.lipShape === 'Full / Plump' || appearance.lipShape === 'Heart / Pouty'
      ? 0.048
      : appearance.lipShape === 'Thin / Subtle'
      ? 0.024
      : 0.036) *
    gMod.lipFullness *
    lipFullBoost;

  const isDeepCupid = appearance.lipShape === "Cupid's Bow" || appearance.lipShape === 'Heart / Pouty';
  const bowPeakY = mouthY - lipH * (isDeepCupid ? 0.8 : 0.7);
  const cupidCenterY = mouthY - lipH * (isDeepCupid ? 0.44 : 0.56);

  const baseSmileLift =
    appearance.lipShape === 'Wide Smile'
      ? lipH * 0.34
      : style === 'zepeto' || style === 'disney'
      ? lipH * 0.12
      : style === 'nickelodeon'
      ? lipH * 0.24
      : style === 'chibi'
      ? lipH * 0.2
      : 0;
  const smileLift = baseSmileLift + (style === 'zepeto' ? (anim.smileBoost ?? 0) * lipH * 0.08 : 0);
  const effectiveLipHex = resolveZepetoLipHex(colors.lipHex, colors.skinHex, appearance, style, Boolean(pose?.zepetoMapped));

  if (style !== 'zepeto' && style !== 'atelier' && style !== 'comic') {
    drawStyledLipsFront(
      ctx,
      style,
      faceCx,
      mouthY,
      lipW,
      lipH,
      bowPeakY,
      cupidCenterY,
      smileLift,
      effectiveLipHex,
      colors.skinHex,
      fHeadW,
    );
  } else {
    if (style === 'zepeto' || style === 'atelier') {
      ctx.fillStyle = skinSpec.highlightRgba(style === 'zepeto' ? 0.22 : 0.15);
      ctx.beginPath();
      ctx.ellipse(faceCx, cupidCenterY - lipH * 0.14, lipW * 0.24, lipH * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();

      if (style === 'zepeto') {
        const featherHalo = ctx.createRadialGradient(faceCx, mouthY + lipH * 0.12, lipW * 0.25, faceCx, mouthY + lipH * 0.12, lipW * 1.12);
        featherHalo.addColorStop(0, skinSpec.blushRgba(0.14));
        featherHalo.addColorStop(1, skinSpec.blushRgba(0));
        ctx.fillStyle = featherHalo;
        ctx.beginPath();
        ctx.ellipse(faceCx, mouthY + lipH * 0.12, lipW * 1.08, lipH * 0.98, 0, 0, Math.PI * 2);
        ctx.fill();

        const subLabial = ctx.createRadialGradient(faceCx, mouthY + lipH * 1.1, 1, faceCx, mouthY + lipH * 1.1, lipW * 0.58);
        subLabial.addColorStop(0, skinSpec.shadowRgba(0.55, -36));
        subLabial.addColorStop(1, skinSpec.shadowRgba(0, -36));
        ctx.fillStyle = subLabial;
        ctx.beginPath();
        ctx.ellipse(faceCx, mouthY + lipH * 1.1, lipW * 0.54, lipH * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      [-1, 1].forEach((dir) => {
        ctx.fillStyle = style === 'zepeto' ? skinSpec.shadowRgba(0.5, -38) : 'rgba(20, 10, 8, 0.18)';
        ctx.beginPath();
        ctx.ellipse(faceCx + dir * lipW * 0.98, mouthY - smileLift * 0.85 + lipH * 0.02, lipW * 0.09, lipH * 0.15, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    const upperLipGrad = ctx.createLinearGradient(faceCx, bowPeakY, faceCx, mouthY + lipH * 0.16);
    upperLipGrad.addColorStop(0, shadeHexColor(effectiveLipHex, style === 'zepeto' ? -4 : -8));
    upperLipGrad.addColorStop(0.68, shadeHexColor(effectiveLipHex, style === 'zepeto' ? -15 : -18));
    upperLipGrad.addColorStop(1, shadeHexColor(effectiveLipHex, style === 'zepeto' ? -28 : -24));
    ctx.fillStyle = upperLipGrad;
    ctx.beginPath();
    ctx.moveTo(faceCx - lipW, mouthY - smileLift);
    ctx.quadraticCurveTo(faceCx - lipW * 0.52, bowPeakY - lipH * 0.06, faceCx - lipW * 0.18, bowPeakY);
    ctx.quadraticCurveTo(faceCx - lipW * 0.08, cupidCenterY, faceCx, cupidCenterY);
    ctx.quadraticCurveTo(faceCx + lipW * 0.08, cupidCenterY, faceCx + lipW * 0.18, bowPeakY);
    ctx.quadraticCurveTo(faceCx + lipW * 0.52, bowPeakY - lipH * 0.06, faceCx + lipW, mouthY - smileLift);
    ctx.quadraticCurveTo(faceCx + lipW * 0.42, mouthY + lipH * 0.08, faceCx, mouthY + lipH * 0.17);
    ctx.quadraticCurveTo(faceCx - lipW * 0.42, mouthY + lipH * 0.08, faceCx - lipW, mouthY - smileLift);
    ctx.closePath();
    ctx.fill();

    const lowerLipGrad = ctx.createRadialGradient(faceCx, mouthY + lipH * 0.24, lipH * 0.08, faceCx, mouthY + lipH * 0.36, lipW * 0.85);
    lowerLipGrad.addColorStop(0, shadeHexColor(effectiveLipHex, style === 'zepeto' ? 8 : -10));
    lowerLipGrad.addColorStop(0.55, shadeHexColor(effectiveLipHex, style === 'zepeto' ? 16 : 8));
    lowerLipGrad.addColorStop(1, shadeHexColor(effectiveLipHex, style === 'zepeto' ? -12 : -8));
    ctx.fillStyle = lowerLipGrad;
    ctx.beginPath();
    ctx.moveTo(faceCx - lipW * 0.96, mouthY - smileLift);
    ctx.quadraticCurveTo(faceCx - lipW * 0.42, mouthY + lipH * 0.08, faceCx, mouthY + lipH * 0.17);
    ctx.quadraticCurveTo(faceCx + lipW * 0.42, mouthY + lipH * 0.08, faceCx + lipW * 0.96, mouthY - smileLift);
    ctx.bezierCurveTo(faceCx + lipW * 0.64, mouthY + lipH * 0.96, faceCx + lipW * 0.24, mouthY + lipH * 0.98, faceCx, mouthY + lipH * 0.92);
    ctx.bezierCurveTo(faceCx - lipW * 0.24, mouthY + lipH * 0.98, faceCx - lipW * 0.64, mouthY + lipH * 0.96, faceCx - lipW * 0.96, mouthY - smileLift);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = style === 'zepeto' ? 'rgba(36, 10, 14, 0.56)' : 'rgba(28, 8, 12, 0.48)';
    ctx.lineWidth = style === 'zepeto' ? Math.max(0.9, fHeadW * 0.011) : 1.05;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(faceCx - lipW * 0.95, mouthY - smileLift);
    ctx.quadraticCurveTo(faceCx - lipW * 0.42, mouthY + lipH * 0.08, faceCx, mouthY + lipH * 0.18);
    ctx.quadraticCurveTo(faceCx + lipW * 0.42, mouthY + lipH * 0.08, faceCx + lipW * 0.95, mouthY - smileLift);
    ctx.stroke();

    if (style === 'zepeto' || style === 'atelier' || guides.subsurfacePlanes) {
      const lipGlossAlpha =
        style === 'atelier'
          ? 0.16
          : appearance.gender === 'Masculine'
          ? 0.18
          : appearance.gender === 'Non-Binary Sharp'
          ? 0.28
          : 0.58;
      ctx.fillStyle = `rgba(255, 250, 248, ${lipGlossAlpha})`;
      ctx.beginPath();
      ctx.ellipse(faceCx - lipW * 0.04, mouthY + lipH * 0.44, lipW * 0.38, lipH * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();

      if (style === 'zepeto' && appearance.gender !== 'Masculine') {
        ctx.fillStyle = `rgba(255, 255, 255, ${lipGlossAlpha * 0.72})`;
        ctx.beginPath();
        ctx.ellipse(faceCx - lipW * 0.12, bowPeakY + lipH * 0.12, lipW * 0.1, lipH * 0.07, -0.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawEyewear(ctx, appearance.eyewear, 'front', {
    faceCx,
    eyeY,
    eyeOffsetX,
    eyeW,
    eyeH,
    earY,
    fHeadW,
    fHeadH,
  });

  drawHairFront(
    ctx,
    cx,
    topY,
    browY,
    fHeadW,
    fHeadH,
    fMalarW,
    colors.hairHex,
    appearance,
    anim.hairSwayX,
    false,
    'front',
    colors.skinHex,
    pitchShiftY,
    yawShiftX,
    fJawW,
    traits.hairCurl,
    style,
  );

  // Construction Guides
  ctx.save();
  ctx.globalAlpha = guideOpacity;
  if (guides.thirdsAndFifths) {
    ctx.strokeStyle = guideStrokeSecondary;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, topY - 12);
    ctx.lineTo(cx, botY + 12);
    ctx.stroke();
    [hairlineY, browY, noseY, mouthY, botY].forEach((ly) => {
      ctx.beginPath();
      ctx.moveTo(cx - fHeadW * 0.62, ly);
      ctx.lineTo(cx + fHeadW * 0.62, ly);
      ctx.stroke();
    });
  }
  if (guides.cranialSphere) {
    ctx.strokeStyle = guideStrokePrimary;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy - fHeadH * 0.04, fHeadW * 0.48, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (guides.jawPlanes) {
    ctx.strokeStyle = guideStrokePrimary;
    ctx.setLineDash([]);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(cx - fMalarW * 0.49, cy + fHeadH * 0.1);
    ctx.lineTo(cx - fJawW * 0.46, botY - fHeadH * 0.14);
    ctx.lineTo(cx, botY);
    ctx.lineTo(cx + fJawW * 0.46, botY - fHeadH * 0.14);
    ctx.lineTo(cx + fMalarW * 0.49, cy + fHeadH * 0.1);
    ctx.stroke();
  }
  if (guides.landmarkPins) {
    const pts = [
      { x: cx, y: eyeY + 2, label: 'Nasion' },
      { x: cx - fMalarW * 0.49, y: cy + fHeadH * 0.1, label: 'Zygion' },
      { x: cx - fJawW * 0.46, y: botY - fHeadH * 0.14, label: 'Gonion' },
      { x: cx, y: botY, label: 'Gnathion' },
    ];
    pts.forEach((pt) => {
      ctx.fillStyle = guideStrokePrimary;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = guideStrokeSecondary;
      ctx.font = '600 9px monospace';
      ctx.fillText(pt.label, pt.x + 5, pt.y + 3);
    });
  }
  ctx.restore();

  ctx.restore();
}

export function drawThreeQuarterHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  headW: number,
  headH: number,
  malarW: number,
  jawW: number,
  noseW: number,
  eyeTilt: number,
  traits: MorphoTraits,
  appearance: AvatarAppearance,
  colors: { skinHex: string; hairHex: string; eyeHex: string; lipHex: string },
  style: DrawingStyle,
  guides: GuideOverlays,
  guideStrokePrimary: string,
  guideStrokeSecondary: string,
  guideOpacity: number,
  anim: AnimFrame,
  pose?: HeadPoseInput,
) {
  ctx.save();
  const gMod = getGenderModifiers(appearance.gender);
  const skinSpec = getSkinToneSpec(colors.skinHex);
  const threeQStyleSpec = getDrawingStyleSpec(style);
  const geom = resolveShapeGeometry(
    headW,
    headH,
    malarW,
    jawW * gMod.jawMult,
    noseW,
    traits,
    appearance,
    style,
  );
  const { fHeadW: baseHeadW, fHeadH, fMalarW: baseMalarW, fJawW: baseJawW, fNoseW, chinWidthMult, eyelid } = geom;
  const fHeadW = baseHeadW * 0.965;
  const fMalarW = baseMalarW * 0.97;
  const fJawW = baseJawW * 0.94;

  const pitchRad = ((pose?.pitch ?? 0) * Math.PI) / 180;
  const pitchShiftY = -Math.sin(pitchRad) * (fHeadH * 0.14);

  const isZepeto = style === 'zepeto';
  const topY = cy - fHeadH * 0.5;
  const chinProjDelta3Q = isZepeto ? softMorphDelta(traits.chinProjection, 0.9) * (fHeadH * 0.008) : 0;
  const botY = cy + fHeadH * (isZepeto ? 0.476 : 0.495) + chinProjDelta3Q + pitchShiftY * 0.22;
  const hairlineY = topY + fHeadH * (isZepeto ? 0.158 : 0.155) + pitchShiftY * 0.85;
  const browY =
    cy -
    fHeadH * ((isZepeto ? 0.088 : 0.102) + gMod.browLift) +
    (isZepeto ? softMorphDelta(traits.browRidge, 0.9) * (fHeadH * 0.011) : ((traits.browRidge - 50) / 50) * (fHeadH * 0.014)) +
    pitchShiftY;
  const eyeY = cy + fHeadH * (isZepeto ? 0.022 : -0.004) + pitchShiftY;
  const noseY =
    cy +
    fHeadH * (isZepeto ? 0.163 : 0.178) -
    (isZepeto ? softMorphDelta(traits.nasalTipTilt, 0.9) * (fHeadH * 0.018) : ((traits.nasalTipTilt - 50) / 50) * (fHeadH * 0.022)) +
    pitchShiftY * 0.85;
  const mouthY = cy + fHeadH * (isZepeto ? 0.276 : 0.296) + pitchShiftY * 0.65;
  const isMascStruct = appearance.gender === 'Masculine' || appearance.gender === 'Non-Binary Sharp';

  drawHairBack(
    ctx,
    cx + fHeadW * 0.05,
    topY,
    botY,
    fHeadW,
    fHeadH,
    colors.hairHex,
    appearance,
    anim.hairSwayX,
    traits.hairCurl,
    true,
    'threeQuarter',
    pitchShiftY,
    0,
    style,
  );

  const neckW = fHeadW * (isZepeto ? 0.332 : 0.35) * gMod.neckMult;
  const neckTop = cy + fHeadH * 0.21 + Math.min(0, pitchShiftY * 0.35);
  const neckBot = cy + fHeadH * 0.675 + anim.breathShiftY;
  drawShouldersAndCollar(
    ctx,
    cx + fHeadW * 0.09,
    neckTop,
    neckBot,
    neckW,
    fHeadW,
    fHeadH,
    colors.skinHex,
    gMod.shoulderMult,
    style,
    true,
    'threeQuarter',
    fJawW * (isZepeto ? 0.41 : 0.44),
    isMascStruct,
    appearance,
    false,
  );

  // 3/4 Craniofacial Silhouette (realistic receding brow, nasion dip, far malar cheekbone, nasal profile & jaw)
  const faceGrad = ctx.createLinearGradient(cx - fHeadW * 0.45, cy, cx + fHeadW * 0.48, cy);
  faceGrad.addColorStop(0, shadeHexColor(colors.skinHex, skinSpec.highlightBoost));
  faceGrad.addColorStop(0.58, colors.skinHex);
  faceGrad.addColorStop(1, shadeHexColor(colors.skinHex, skinSpec.shadowDepth - 2));

  const dorsalBump =
    (isZepeto ? softMorphDelta(traits.nasalBridgeHeight, 0.95) * (fNoseW * 0.14) : ((traits.nasalBridgeHeight - 50) / 50) * (fNoseW * 0.18)) +
    (isZepeto ? softMorphDelta(traits.nasalBridgeCurve, 0.9) * (fNoseW * 0.09) : ((traits.nasalBridgeCurve - 50) / 50) * (fNoseW * 0.12));
  const jawProg = isZepeto ? softMorphDelta(traits.prognathism, 0.95) * (fHeadW * 0.019) : ((traits.prognathism - 50) / 50) * (fHeadW * 0.025);

  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.moveTo(cx + fHeadW * 0.05, topY);
  if (isZepeto) {
    const farMalarEdge = cx - fHeadW * 0.145 - fMalarW * 0.184;
    const chinTargetX = cx - fHeadW * (0.146 + (1 - chinWidthMult) * 0.018);
    // Rounded ZEPETO occipital cranium -> near cheek/jaw smooth taper -> soft rounded chin & far malar contour
    ctx.bezierCurveTo(cx + fHeadW * 0.45, topY, cx + fHeadW * 0.545, topY + fHeadH * 0.22, cx + fHeadW * 0.485, cy + fHeadH * 0.065);
    ctx.bezierCurveTo(
      cx + fMalarW * 0.47,
      cy + fHeadH * 0.205,
      cx + fJawW * 0.455,
      cy + fHeadH * 0.335,
      chinTargetX,
      botY,
    );
    ctx.quadraticCurveTo(cx - fHeadW * 0.236, botY - fHeadH * 0.014, cx - fHeadW * 0.232 - jawProg * 0.4, mouthY + fHeadH * 0.052);
    ctx.quadraticCurveTo(cx - fHeadW * 0.278 - jawProg * 0.65, mouthY + fHeadH * 0.028, cx - fHeadW * 0.26 - jawProg * 0.55, mouthY);
    ctx.quadraticCurveTo(cx - fHeadW * 0.298 - jawProg * 0.9, mouthY - fHeadH * 0.024, cx - fHeadW * 0.274, noseY + fHeadH * 0.026);
    ctx.quadraticCurveTo(farMalarEdge, cy + fHeadH * 0.085, cx - fHeadW * 0.288, eyeY + fHeadH * 0.014);
    ctx.quadraticCurveTo(cx - fHeadW * 0.308, browY + fHeadH * 0.01, cx - fHeadW * 0.298, browY - fHeadH * 0.018);
    ctx.bezierCurveTo(cx - fHeadW * 0.342, topY + fHeadH * 0.142, cx - fHeadW * 0.18, topY, cx + fHeadW * 0.05, topY);
  } else {
    // Occipital cranium (right/back)
    ctx.bezierCurveTo(cx + fHeadW * 0.44, topY, cx + fHeadW * 0.54, topY + fHeadH * 0.22, cx + fHeadW * 0.48, cy + fHeadH * 0.06);
    // Near gonial jaw angle & tapered chin
    ctx.quadraticCurveTo(cx + fJawW * 0.46, cy + fHeadH * 0.295, cx - fHeadW * (0.145 + (1 - chinWidthMult) * 0.02), botY);
    // Chin apex, mentolabial sulcus, & lip profile
    ctx.quadraticCurveTo(cx - fHeadW * 0.24, botY - fHeadH * 0.015, cx - fHeadW * 0.235 - jawProg * 0.4, mouthY + fHeadH * 0.055);
    ctx.quadraticCurveTo(cx - fHeadW * 0.285 - jawProg * 0.7, mouthY + fHeadH * 0.03, cx - fHeadW * 0.265 - jawProg * 0.6, mouthY);
    ctx.quadraticCurveTo(cx - fHeadW * 0.305 - jawProg, mouthY - fHeadH * 0.025, cx - fHeadW * 0.28, noseY + fHeadH * 0.028);
    // Far cheekbone contour (zygomatic apex below far eye) -> glabella brow -> forehead
    ctx.quadraticCurveTo(cx - fHeadW * 0.33, cy + fHeadH * 0.08, cx - fHeadW * 0.29, eyeY + fHeadH * 0.015);
    ctx.quadraticCurveTo(cx - fHeadW * 0.31, browY + fHeadH * 0.01, cx - fHeadW * 0.3, browY - fHeadH * 0.02);
    ctx.bezierCurveTo(cx - fHeadW * 0.34, topY + fHeadH * 0.14, cx - fHeadW * 0.18, topY, cx + fHeadW * 0.05, topY);
  }
  ctx.closePath();
  ctx.fill();

  if (style === 'zepeto') {
    // 3/4 ZEPETO 3D studio key-to-rim light, bright smooth cheeks & subtle edge falloff
    ctx.save();
    ctx.clip();
    const keyLight = ctx.createRadialGradient(cx - fHeadW * 0.14, cy - fHeadH * 0.14, fHeadW * 0.06, cx - fHeadW * 0.06, cy, fHeadH * 0.56);
    keyLight.addColorStop(0, skinSpec.highlightRgba(0.32));
    keyLight.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = keyLight;
    ctx.fillRect(cx - fHeadW * 0.6, topY - 12, fHeadW * 1.3, fHeadH * 1.12);

    const edgeDepth = ctx.createRadialGradient(cx - fHeadW * 0.05, cy - fHeadH * 0.04, fHeadW * 0.3, cx + fHeadW * 0.04, cy, fHeadH * 0.54);
    edgeDepth.addColorStop(0, 'rgba(0, 0, 0, 0)');
    edgeDepth.addColorStop(0.72, 'rgba(0, 0, 0, 0)');
    edgeDepth.addColorStop(0.88, skinSpec.shadowRgba(0.16, -20));
    edgeDepth.addColorStop(1, skinSpec.shadowRgba(0.34, -34));
    ctx.fillStyle = edgeDepth;
    ctx.fillRect(cx - fHeadW * 0.6, topY - 12, fHeadW * 1.3, fHeadH * 1.12);

    ctx.strokeStyle = skinSpec.highlightRgba(0.28);
    ctx.lineWidth = Math.max(1.8, fHeadW * 0.018);
    ctx.stroke();
    ctx.restore();
  } else {
    if (threeQStyleSpec.outlineWidth > 0) {
      ctx.save();
      ctx.strokeStyle = threeQStyleSpec.outlineColor(colors.skinHex);
      ctx.globalAlpha = style === 'atelier' ? 0.46 : 0.94;
      ctx.lineWidth = threeQStyleSpec.outlineWidth;
      ctx.lineJoin = 'round';
      ctx.stroke();
      if (threeQStyleSpec.secondarySketchLine) {
        ctx.save();
        ctx.translate(fHeadW * 0.008, fHeadH * 0.005);
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    if (style === 'comic') {
      ctx.save();
      ctx.fillStyle = shadeHexColor(colors.skinHex, skinSpec.shadowDepth - 12);
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.moveTo(cx + fMalarW * 0.28, cy + fHeadH * 0.06);
      ctx.quadraticCurveTo(cx + fJawW * 0.16, cy + fHeadH * 0.22, cx + fJawW * 0.24, cy + fHeadH * 0.34);
      ctx.lineTo(cx + fJawW * 0.38, cy + fHeadH * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.globalAlpha = 0.36;
      ctx.lineWidth = 0.9;
      for (let h = 0; h < 5; h++) {
        const hx = cx + fJawW * (0.14 + h * 0.042);
        const hy = cy + fHeadH * (0.28 + h * 0.014);
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + fHeadW * 0.036, hy - fHeadH * 0.022);
        ctx.stroke();
      }
      ctx.restore();
    } else if (style === 'anime' || style === 'chibi') {
      ctx.save();
      const cAlpha = (style === 'chibi' ? 0.24 : 0.16) * gMod.cheekSoftness;
      [
        { bx: cx + fMalarW * 0.06, by: cy + fHeadH * (style === 'chibi' ? 0.11 : 0.095), rx: fHeadW * 0.15 },
        { bx: cx - fMalarW * 0.23, by: cy + fHeadH * (style === 'chibi' ? 0.11 : 0.095), rx: fHeadW * 0.09 },
      ].forEach(({ bx, by, rx }) => {
        const g = ctx.createRadialGradient(bx, by, 1, bx, by, rx);
        g.addColorStop(0, skinSpec.blushRgba(cAlpha));
        g.addColorStop(1, skinSpec.blushRgba(0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(bx, by, rx, fHeadH * 0.055, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = skinSpec.blushRgba(0.32);
        ctx.lineWidth = 1.05;
        ctx.lineCap = 'round';
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(bx + k * fHeadW * 0.028 - fHeadW * 0.01, by + fHeadH * 0.012);
          ctx.lineTo(bx + k * fHeadW * 0.028 + fHeadW * 0.01, by - fHeadH * 0.012);
          ctx.stroke();
        }
      });
      ctx.fillStyle = shadeHexColor(colors.skinHex, skinSpec.shadowDepth - 4);
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.ellipse(cx - fHeadW * 0.14, botY - fHeadH * 0.028, fJawW * 0.18, fHeadH * 0.022, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (style === 'manhwa' || style === 'manhua' || style === 'disney') {
      ctx.save();
      const bAlpha = (style === 'manhua' ? 0.22 : style === 'manhwa' ? 0.18 : 0.2) * gMod.cheekSoftness;
      [
        { bx: cx + fMalarW * 0.06, by: cy + fHeadH * 0.095, rx: fHeadW * 0.17 },
        { bx: cx - fMalarW * 0.22, by: cy + fHeadH * 0.095, rx: fHeadW * 0.1 },
      ].forEach(({ bx, by, rx }) => {
        const g = ctx.createRadialGradient(bx, by, 1, bx, by, rx);
        g.addColorStop(0, skinSpec.blushRgba(bAlpha));
        g.addColorStop(0.6, skinSpec.blushRgba(bAlpha * 0.4));
        g.addColorStop(1, skinSpec.blushRgba(0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(bx, by, rx, rx * 0.72, -0.15, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = skinSpec.shadowRgba(style === 'disney' ? 0.22 : 0.16, -24);
      ctx.beginPath();
      ctx.ellipse(cx - fHeadW * 0.14, botY - fHeadH * 0.03, fJawW * 0.18, fHeadH * 0.022, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (style === 'cartoonNetwork') {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = shadeHexColor(colors.skinHex, skinSpec.shadowDepth - 6);
      ctx.globalAlpha = 0.24;
      ctx.fillRect(cx + fHeadW * 0.26, topY, fHeadW * 0.36, fHeadH);
      ctx.restore();
    } else if (style === 'nickelodeon') {
      ctx.save();
      ctx.fillStyle = skinSpec.blushRgba(0.24 * gMod.cheekSoftness);
      ctx.beginPath();
      ctx.ellipse(cx + fMalarW * 0.07, cy + fHeadH * 0.105, fHeadW * 0.105, fHeadH * 0.048, -0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shadeHexColor(colors.skinHex, skinSpec.shadowDepth - 6);
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.ellipse(cx - fHeadW * 0.14, botY - fHeadH * 0.026, fJawW * 0.2, fHeadH * 0.022, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (style === 'indie') {
      ctx.save();
      const wash = ctx.createRadialGradient(cx + fMalarW * 0.08, cy + fHeadH * 0.125, 1, cx + fMalarW * 0.08, cy + fHeadH * 0.125, fHeadW * 0.17);
      wash.addColorStop(0, skinSpec.blushRgba(0.16 * gMod.cheekSoftness));
      wash.addColorStop(1, skinSpec.blushRgba(0));
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.arc(cx + fMalarW * 0.08, cy + fHeadH * 0.125, fHeadW * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#241b18';
      ctx.globalAlpha = 0.26;
      ctx.lineWidth = 0.85;
      for (let h = 0; h < 6; h++) {
        const hx = cx + fJawW * (0.14 + h * 0.04);
        const hy = cy + fHeadH * (0.27 + h * 0.014);
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + fHeadW * 0.036, hy - fHeadH * 0.022);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Near-side Anatomical Ear aligned strictly between eyeline and nose base
  const earTopRef3Q = browY * 0.25 + eyeY * 0.75;
  const earY = (earTopRef3Q + noseY) * 0.515;
  const earH = Math.max(fHeadH * 0.195, (noseY - earTopRef3Q) * 1.02);
  const earW = earH * 0.47;
  const earX = cx + fHeadW * 0.368;
  drawRealisticEar(ctx, earX, earY, earW, earH, 1, 'threeQuarter', colors.skinHex, skinSpec, appearance.earShape, style);

  // Cheekbone anatomical blush, warm orbital socket & soft human 3D highlights
  if (guides.subsurfacePlanes || style === 'zepeto' || style === 'atelier') {
    const blushR = fHeadW * (style === 'zepeto' ? 0.23 : 0.2);
    const blush = ctx.createRadialGradient(
      cx + fMalarW * 0.04,
      cy + fHeadH * (style === 'zepeto' ? 0.105 : 0.09),
      2,
      cx + fMalarW * 0.04,
      cy + fHeadH * (style === 'zepeto' ? 0.105 : 0.09),
      blushR,
    );
    blush.addColorStop(0, skinSpec.blushRgba((style === 'zepeto' ? 0.22 : 0.11) * gMod.cheekSoftness));
    blush.addColorStop(0.55, skinSpec.blushRgba((style === 'zepeto' ? 0.1 : 0.04) * gMod.cheekSoftness));
    blush.addColorStop(1, skinSpec.blushRgba(0));
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.ellipse(cx + fMalarW * 0.04, cy + fHeadH * (style === 'zepeto' ? 0.105 : 0.09), blushR, blushR * 0.78, -0.18, 0, Math.PI * 2);
    ctx.fill();

    if (style === 'zepeto') {
      // Inner brow-to-nasal-root continuous 3D socket shadow
      const bridgeSocket3Q = ctx.createRadialGradient(
        cx - fHeadW * 0.11,
        (browY + eyeY) * 0.56,
        1,
        cx - fHeadW * 0.11,
        (browY + eyeY) * 0.56,
        fHeadW * 0.095,
      );
      bridgeSocket3Q.addColorStop(0, skinSpec.shadowRgba(0.36, -26));
      bridgeSocket3Q.addColorStop(1, skinSpec.shadowRgba(0, -26));
      ctx.fillStyle = bridgeSocket3Q;
      ctx.beginPath();
      ctx.ellipse(cx - fHeadW * 0.11, (browY + eyeY) * 0.56, fHeadW * 0.078, fHeadH * 0.06, 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Near temple contour & sub-zygomatic buccal shading
      const templeGrad = ctx.createRadialGradient(cx + fHeadW * 0.33, browY + fHeadH * 0.02, 1, cx + fHeadW * 0.33, browY + fHeadH * 0.02, fHeadW * 0.15);
      templeGrad.addColorStop(0, skinSpec.shadowRgba(0.18, -24));
      templeGrad.addColorStop(1, skinSpec.shadowRgba(0, -24));
      ctx.fillStyle = templeGrad;
      ctx.beginPath();
      ctx.ellipse(cx + fHeadW * 0.33, browY + fHeadH * 0.02, fHeadW * 0.14, fHeadH * 0.095, 0, 0, Math.PI * 2);
      ctx.fill();

      const hollowGrad = ctx.createRadialGradient(
        cx + fMalarW * 0.1,
        cy + fHeadH * 0.2,
        1,
        cx + fMalarW * 0.1,
        cy + fHeadH * 0.2,
        fHeadW * 0.16,
      );
      hollowGrad.addColorStop(0, skinSpec.shadowRgba(0.32, -28));
      hollowGrad.addColorStop(1, skinSpec.shadowRgba(0, -28));
      ctx.fillStyle = hollowGrad;
      ctx.beginPath();
      ctx.ellipse(cx + fMalarW * 0.1, cy + fHeadH * 0.2, fHeadW * 0.16, fHeadH * 0.11, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Mentolabial crease shadow below lower lip
      const mento3Q = ctx.createRadialGradient(cx - fHeadW * 0.17, mouthY + fHeadH * 0.048, 1, cx - fHeadW * 0.17, mouthY + fHeadH * 0.048, fHeadW * 0.085);
      mento3Q.addColorStop(0, skinSpec.shadowRgba(0.45, -34));
      mento3Q.addColorStop(1, skinSpec.shadowRgba(0, -34));
      ctx.fillStyle = mento3Q;
      ctx.beginPath();
      ctx.ellipse(cx - fHeadW * 0.17, mouthY + fHeadH * 0.048, fHeadW * 0.075, fHeadH * 0.017, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = skinSpec.highlightRgba(style === 'zepeto' ? 0.26 : 0.11);
    ctx.beginPath();
    ctx.ellipse(cx + fMalarW * 0.06, cy + fHeadH * (style === 'zepeto' ? 0.078 : 0.045), fHeadW * 0.11, fHeadH * 0.036, -0.18, 0, Math.PI * 2);
    ctx.fill();

    if (style === 'zepeto') {
      ctx.fillStyle = skinSpec.highlightRgba(0.26);
      ctx.beginPath();
      ctx.ellipse(cx - fHeadW * 0.1, (hairlineY + browY) * 0.54, fHeadW * 0.19, (browY - hairlineY) * 0.38, -0.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skinSpec.highlightRgba(0.3);
      ctx.beginPath();
      ctx.ellipse(cx - fHeadW * 0.14, botY - fHeadH * 0.055, fHeadW * 0.085, fHeadH * 0.03, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Foreshortened Far Eye & Near Eye (Iconic ZEPETO proportions vs all separated Draw styles)
  const openRatio = Math.max(0.05, 1 - anim.blinkAmount);
  const apertureScale =
    style === 'zepeto'
      ? 0.985 + softMorphDelta(traits.eyeAperture, 0.9) * 0.095
      : 0.88 + (traits.eyeAperture / 100) * 0.22;
  let eyeShapeWMult = 1;
  let eyeShapeHMult = 1;
  let eyeShapeTiltDelta = 0;
  if (appearance.eyeShape === 'Round / Doe') {
    eyeShapeWMult = 0.96;
    eyeShapeHMult = 1.16;
  } else if (appearance.eyeShape === 'Upturned / Fox') {
    eyeShapeWMult = 1.07;
    eyeShapeHMult = 0.88;
    eyeShapeTiltDelta = 0.1;
  } else if (appearance.eyeShape === 'Downturned / Puppy') {
    eyeShapeWMult = 1.02;
    eyeShapeHMult = 0.96;
    eyeShapeTiltDelta = -0.1;
  } else if (appearance.eyeShape === 'Deep-Set Narrow') {
    eyeShapeWMult = 1.04;
    eyeShapeHMult = 0.8;
  }

  const eyeSpecs = [
    {
      ex: cx - fHeadW * (style === 'zepeto' ? 0.23 : 0.225),
      ew:
        fHeadW *
        (style === 'zepeto'
          ? (!isMascStruct ? 0.152 : 0.144) * 1.03
          : 0.116 * threeQStyleSpec.eyeScaleW) *
        apertureScale *
        eyeShapeWMult,
      eh:
        fHeadH *
        (style === 'zepeto'
          ? (!isMascStruct ? 0.084 : 0.076) * 1.03
          : style === 'atelier'
          ? 0.038 * 0.88
          : 0.043 * threeQStyleSpec.eyeScaleH) *
        apertureScale *
        openRatio *
        eyeShapeHMult,
      tilt: (eyeTilt + eyeShapeTiltDelta) * 0.8,
      isFar: true,
    },
    {
      ex: cx + fHeadW * (style === 'zepeto' ? 0.015 : 0.008),
      ew:
        fHeadW *
        (style === 'zepeto'
          ? (!isMascStruct ? 0.204 : 0.194) * 1.03
          : 0.155 * threeQStyleSpec.eyeScaleW) *
        apertureScale *
        eyeShapeWMult,
      eh:
        fHeadH *
        (style === 'zepeto'
          ? (!isMascStruct ? 0.086 : 0.078) * 1.03
          : style === 'atelier'
          ? 0.039 * 0.88
          : 0.044 * threeQStyleSpec.eyeScaleH) *
        apertureScale *
        openRatio *
        eyeShapeHMult,
      tilt: -(eyeTilt + eyeShapeTiltDelta) * 0.8,
      isFar: false,
    },
  ];

  const threeQBrowThick =
    fHeadH *
    ((style === 'zepeto' ? 0.02 : 0.0165) + (traits.browRidge / 100) * 0.009) *
    gMod.browThickness *
    (appearance.browShape === 'Thick / Bushy' ? 1.3 : appearance.browShape === 'Thin / Tapered' ? 0.65 : 1);

  eyeSpecs.forEach(({ ex, ew, eh, tilt, isFar }) => {
    if (style === 'zepeto') {
      const upperTint = ctx.createRadialGradient(ex, eyeY - eh * 0.42, ew * 0.08, ex, eyeY - eh * 0.42, ew * 0.7);
      upperTint.addColorStop(0, skinSpec.shadowRgba(0.28, -26));
      upperTint.addColorStop(1, skinSpec.shadowRgba(0, -26));
      ctx.fillStyle = upperTint;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY - eh * 0.42, ew * 0.66, eh * 0.54, tilt, 0, Math.PI * 2);
      ctx.fill();

      if (gMod.lashBoost >= 1.05) {
        const lidWarm3Q = ctx.createRadialGradient(ex, eyeY - eh * 0.24, ew * 0.05, ex, eyeY - eh * 0.24, ew * 0.58);
        lidWarm3Q.addColorStop(0, skinSpec.blushRgba(gMod.lashBoost >= 1.2 ? 0.2 : 0.12));
        lidWarm3Q.addColorStop(1, skinSpec.blushRgba(0));
        ctx.fillStyle = lidWarm3Q;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY - eh * 0.24, ew * 0.54, eh * 0.42, tilt, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft lower-eyelid orbicularis shelf
      ctx.fillStyle = skinSpec.highlightRgba(0.22);
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + eh * 0.68, ew * 0.4, eh * 0.15, tilt, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'manhwa' || style === 'manhua') {
      const tintA = style === 'manhua' ? 0.24 : 0.16;
      const lidRose3Q = ctx.createRadialGradient(ex, eyeY - eh * 0.14, 1, ex, eyeY - eh * 0.1, ew * 0.62);
      lidRose3Q.addColorStop(0, skinSpec.blushRgba(tintA));
      lidRose3Q.addColorStop(1, skinSpec.blushRgba(0));
      ctx.fillStyle = lidRose3Q;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY - eh * 0.1, ew * 0.6, eh * 0.46, tilt, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skinSpec.highlightRgba(0.2);
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + eh * 0.66, ew * 0.36, eh * 0.14, tilt, 0, Math.PI * 2);
      ctx.fill();
    }

    // Style-specific sculpted brow
    const bPeakY3Q =
      browY -
      (appearance.browShape === 'High Arched'
        ? fHeadH * 0.032
        : appearance.browShape === 'Straight Korean'
        ? fHeadH * 0.008
        : fHeadH * 0.02);
    const bEndY3Q =
      browY +
      (appearance.browShape === 'Angled Sharp'
        ? -fHeadH * 0.01
        : appearance.browShape === 'Straight Korean'
        ? -fHeadH * 0.003
        : fHeadH * 0.006);
    drawStyledEyebrow(
      ctx,
      style,
      ex - ew * 0.66,
      browY + fHeadH * 0.004,
      ex,
      bPeakY3Q,
      ex + ew * 0.74,
      bEndY3Q,
      threeQBrowThick * (isFar ? 0.92 : 1.0),
      colors.hairHex,
      ew,
      isFar ? -1 : 1,
    );

    ctx.save();
    ctx.translate(ex, eyeY);
    ctx.rotate(tilt);

    const scleraGrad = ctx.createRadialGradient(-ew * 0.05, 0, ew * 0.06, 0, 0, ew * 0.58);
    scleraGrad.addColorStop(0, style === 'atelier' ? '#f3f4f6' : '#ffffff');
    scleraGrad.addColorStop(
      0.75,
      style === 'atelier' ? '#e2e5ea' : style === 'zepeto' ? '#eef2f7' : style === 'cartoonNetwork' || style === 'nickelodeon' ? '#ffffff' : '#f7f8fb',
    );
    scleraGrad.addColorStop(
      1,
      style === 'atelier' ? '#c5cbd4' : style === 'zepeto' ? '#d4dae6' : style === 'cartoonNetwork' || style === 'nickelodeon' ? '#f8fafc' : '#e0e5ee',
    );
    ctx.fillStyle = scleraGrad;
    traceAlmondEyePath(ctx, ew, eh, isFar ? 1 : -1, threeQStyleSpec.eyeAspectMode);
    ctx.fill();

    if (openRatio > 0.22) {
      const irisMultW =
        style === 'zepeto'
          ? 0.325
          : style === 'manhwa' || style === 'manhua'
          ? 0.275
          : style === 'disney' || style === 'anime' || style === 'chibi'
          ? 0.29
          : style === 'nickelodeon' || style === 'cartoonNetwork'
          ? 0.265
          : 0.23;
      const irisMultH =
        style === 'zepeto' ? 0.6 : style === 'disney' || style === 'anime' || style === 'chibi' || style === 'nickelodeon' ? 0.58 : 0.52;
      const irisR = Math.min(ew * irisMultW, eh * irisMultH);
      const irisX = -ew * 0.06 + (anim.eyeLookX ?? 0) * ew * 0.04;
      const irisY = -eh * 0.015 + (anim.eyeLookY ?? 0) * eh * 0.04;

      ctx.save();
      traceAlmondEyePath(ctx, ew, eh, isFar ? 1 : -1, threeQStyleSpec.eyeAspectMode);
      ctx.clip();

      drawRealisticIrisAndPupil(ctx, irisX, irisY, irisR, colors.eyeHex, style);

      if (style !== 'cartoonNetwork') {
        const lidShadow = ctx.createLinearGradient(0, -eh * 0.56, 0, -eh * 0.03);
        lidShadow.addColorStop(0, style === 'zepeto' ? 'rgba(14, 10, 18, 0.36)' : 'rgba(12, 10, 14, 0.36)');
        lidShadow.addColorStop(1, 'rgba(12, 10, 14, 0)');
        ctx.fillStyle = lidShadow;
        ctx.fillRect(-ew * 0.6, -eh * 0.6, ew * 1.2, eh * 0.54);
      }

      ctx.restore();
    }

    if (style === 'cartoonNetwork' || style === 'nickelodeon') {
      ctx.strokeStyle = threeQStyleSpec.outlineColor(colors.skinHex);
      ctx.lineWidth = style === 'cartoonNetwork' ? 2.35 : 2.05;
      traceAlmondEyePath(ctx, ew, eh, isFar ? 1 : -1, threeQStyleSpec.eyeAspectMode);
      ctx.stroke();
    } else {
      // Lower lid waterline
      ctx.strokeStyle = style === 'zepeto' && gMod.lashBoost >= 1.25 ? 'rgba(252, 240, 240, 0.55)' : shadeHexColor(colors.skinHex, -4);
      ctx.lineWidth = Math.max(0.85, eh * 0.09);
      ctx.beginPath();
      ctx.ellipse(0, 0, ew * 0.48, Math.max(1.2, eh * 0.5), 0, Math.PI * 0.08, Math.PI * 0.92);
      ctx.stroke();
    }

    const lashColor3Q =
      style === 'comic' || style === 'anime' || style === 'chibi' || style === 'cartoonNetwork' || style === 'disney'
        ? '#09090b'
        : style === 'nickelodeon'
        ? '#101016'
        : style === 'indie'
        ? '#241b18'
        : style === 'zepeto'
        ? shadeHexColor(colors.hairHex, -52)
        : shadeHexColor(colors.hairHex, -32);
    const wingExt3Q =
      style === 'manhua'
        ? 0.64
        : style === 'manhwa' || style === 'anime' || style === 'chibi' || style === 'disney'
        ? 0.58
        : style === 'zepeto'
        ? gMod.lashBoost >= 1.25
          ? 0.57
          : 0.53
        : 0.52;
    ctx.strokeStyle = lashColor3Q;
    ctx.lineWidth =
      (isFar
        ? style === 'zepeto'
          ? Math.max(1.15, fHeadW * 0.019)
          : style === 'cartoonNetwork'
          ? 2.55
          : style === 'disney' || style === 'anime' || style === 'nickelodeon'
          ? 2.15
          : style === 'manhwa' || style === 'manhua' || style === 'chibi' || style === 'indie' || style === 'comic'
          ? 1.85
          : 1.25
        : style === 'zepeto'
        ? Math.max(1.3, fHeadW * 0.022)
        : style === 'cartoonNetwork'
        ? 2.8
        : style === 'disney' || style === 'anime' || style === 'nickelodeon'
        ? 2.35
        : style === 'manhwa' || style === 'manhua' || style === 'chibi' || style === 'indie' || style === 'comic'
        ? 2.05
        : 1.35) *
      (0.78 + gMod.lashBoost * 0.25);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, 0, ew * wingExt3Q, Math.max(1.4, eh * 0.52), 0, Math.PI * 1.04, Math.PI * 1.96);
    ctx.stroke();

    if (
      (style === 'atelier' || style === 'zepeto' || style === 'anime' || style === 'manhwa' || style === 'manhua' || style === 'disney' || style === 'nickelodeon') &&
      anim.blinkAmount < 0.45
    ) {
      const lashDir = isFar ? -1 : 1;
      const lashCount =
        style === 'zepeto'
          ? gMod.lashBoost >= 1.25
            ? 9
            : 7
          : style === 'disney' || style === 'nickelodeon'
          ? 3
          : style === 'manhwa' || style === 'manhua' || style === 'anime'
          ? 4
          : 5;
      ctx.lineWidth =
        style === 'zepeto'
          ? Math.max(0.62, fHeadW * 0.0085)
          : style === 'disney' || style === 'nickelodeon'
          ? 1.45
          : style === 'anime'
          ? 1.1
          : 0.72;
      ctx.globalAlpha = style === 'zepeto' ? 0.84 : 0.85;
      const rx = ew * wingExt3Q;
      const ry = Math.max(1.4, eh * 0.52);
      for (let l = 0; l < lashCount; l++) {
        const lt =
          (style === 'anime' || style === 'disney' || style === 'nickelodeon' ? 0.56 : style === 'zepeto' ? 0.34 : 0.28) +
          (l / Math.max(1, lashCount - 1)) * (style === 'anime' || style === 'disney' || style === 'nickelodeon' ? 0.38 : 0.62);
        const theta = lashDir === 1 ? Math.PI * (1.06 + lt * 0.86) : Math.PI * (1.94 - lt * 0.86);
        const lx = Math.cos(theta) * rx;
        const ly = Math.sin(theta) * ry;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo(
          lx + lashDir * ew * 0.04,
          ly - eh * (0.1 + lt * 0.11) * gMod.lashBoost,
          lx + lashDir * ew * 0.085,
          ly - eh * (0.16 + lt * 0.16) * gMod.lashBoost,
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      if ((style === 'zepeto' || style === 'manhwa' || style === 'manhua') && gMod.lashBoost >= 1.0) {
        const lowerCount3Q = gMod.lashBoost >= 1.2 ? 4 : 3;
        ctx.lineWidth = Math.max(0.55, fHeadW * 0.0068);
        ctx.globalAlpha = style === 'zepeto' ? 0.72 : 0.52;
        for (let ll = 0; ll < lowerCount3Q; ll++) {
          const frac = ll / Math.max(1, lowerCount3Q - 1);
          const bx = lashDir * ew * (0.06 + frac * 0.36);
          const by = eh * (0.5 - frac * 0.32);
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(
            bx + lashDir * ew * 0.03,
            by + eh * 0.13,
            bx + lashDir * ew * 0.06,
            by + eh * (0.2 + frac * 0.12),
          );
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }

    if (style !== 'cartoonNetwork' && style !== 'nickelodeon' && anim.blinkAmount < 0.55) {
      ctx.strokeStyle = style === 'zepeto' ? skinSpec.shadowRgba(0.62, -36) : style === 'indie' ? '#241b18' : skinSpec.creaseColor;
      ctx.globalAlpha = style === 'zepeto' ? 0.78 : style === 'anime' ? 0.55 : 0.92;
      ctx.lineWidth = style === 'zepeto' ? 0.94 : 0.92;
      ctx.beginPath();
      ctx.ellipse(0, -eh * (style === 'zepeto' ? 0.31 : 0.26), ew * 0.5, eh * (style === 'zepeto' ? 0.42 : 0.34), 0, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  });

  // 3/4 Nose Bridge, Smooth 3D Shading Plane & Soft Alar Highlight
  const noseBridgeTopX = cx - fHeadW * 0.145;
  const noseTip3QX = cx - fHeadW * 0.335 - dorsalBump * 0.7;
  if (style === 'cartoonNetwork') {
    // Crisp bold angular geometric black-ink wedge nose
    ctx.save();
    ctx.fillStyle = shadeHexColor(colors.skinHex, -16);
    ctx.beginPath();
    ctx.moveTo(noseBridgeTopX - fHeadW * 0.03, eyeY - fHeadH * 0.01);
    ctx.lineTo(noseTip3QX, noseY + fHeadH * 0.008);
    ctx.lineTo(cx - fHeadW * 0.185, noseY + fHeadH * 0.016);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = Math.max(1.9, fNoseW * 0.12);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(noseBridgeTopX - fHeadW * 0.03, eyeY - fHeadH * 0.01);
    ctx.lineTo(noseTip3QX, noseY + fHeadH * 0.006);
    ctx.lineTo(cx - fHeadW * 0.195, noseY + fHeadH * 0.016);
    ctx.stroke();
    ctx.restore();
  } else if (style === 'nickelodeon') {
    // Bouncy curved upturned cartoon nose with bold ink border + highlight pill
    ctx.save();
    ctx.fillStyle = shadeHexColor(colors.skinHex, 4);
    ctx.strokeStyle = '#101016';
    ctx.lineWidth = Math.max(1.85, fNoseW * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(noseBridgeTopX - fHeadW * 0.04, eyeY + fHeadH * 0.015);
    ctx.bezierCurveTo(
      cx - fHeadW * 0.33,
      noseY - fHeadH * 0.03,
      noseTip3QX - fHeadW * 0.02,
      noseY + fHeadH * 0.024,
      cx - fHeadW * 0.2,
      noseY + fHeadH * 0.014,
    );
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skinSpec.highlightRgba(0.45);
    ctx.beginPath();
    ctx.ellipse(noseTip3QX + fHeadW * 0.028, noseY - fHeadH * 0.006, Math.max(1.5, fNoseW * 0.11), Math.max(1.0, fHeadH * 0.006), -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (style === 'anime' || style === 'chibi') {
    ctx.save();
    ctx.fillStyle = shadeHexColor(colors.skinHex, -20);
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(noseTip3QX + fHeadW * 0.02, noseY - fHeadH * 0.008);
    ctx.lineTo(noseTip3QX, noseY + fHeadH * 0.01);
    ctx.lineTo(cx - fHeadW * 0.2, noseY + fHeadH * 0.015);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = shadeHexColor(colors.skinHex, -46);
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(noseBridgeTopX - fHeadW * 0.03, eyeY - fHeadH * 0.01);
    ctx.quadraticCurveTo(cx - fHeadW * 0.31 - dorsalBump * 0.65, noseY - fHeadH * 0.022, noseTip3QX, noseY + fHeadH * 0.006);
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.fillStyle =
      style === 'zepeto' || style === 'manhwa' || style === 'manhua'
        ? skinSpec.shadowRgba(style === 'zepeto' ? 0.56 : 0.34, -24)
        : style === 'indie'
        ? skinSpec.shadowRgba(0.28, -26)
        : shadeHexColor(colors.skinHex, -8);
    ctx.beginPath();
    ctx.moveTo(noseBridgeTopX, browY + fHeadH * 0.015);
    ctx.quadraticCurveTo(cx - fHeadW * 0.27 - dorsalBump * 0.4, (eyeY + noseY) * 0.52, noseTip3QX, noseY);
    ctx.quadraticCurveTo(cx - fHeadW * 0.26, noseY + fHeadH * 0.022, cx - fHeadW * 0.17, noseY + fHeadH * 0.015);
    ctx.quadraticCurveTo(cx - fHeadW * 0.15, (eyeY + noseY) * 0.52, noseBridgeTopX, browY + fHeadH * 0.015);
    ctx.closePath();
    ctx.fill();

    if (style === 'zepeto') {
      ctx.strokeStyle = skinSpec.highlightRgba(0.32);
      ctx.lineWidth = Math.max(1.7, fNoseW * 0.15);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(noseBridgeTopX - fHeadW * 0.035, eyeY - fHeadH * 0.012);
      ctx.quadraticCurveTo(cx - fHeadW * 0.31 - dorsalBump * 0.65, (eyeY + noseY) * 0.55, noseTip3QX + fHeadW * 0.02, noseY - fHeadH * 0.006);
      ctx.stroke();
    } else if (style === 'manhwa' || style === 'manhua') {
      ctx.strokeStyle = skinSpec.highlightRgba(0.4);
      ctx.lineWidth = Math.max(1.4, fNoseW * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(noseBridgeTopX - fHeadW * 0.03, eyeY - fHeadH * 0.008);
      ctx.quadraticCurveTo(cx - fHeadW * 0.3 - dorsalBump * 0.6, (eyeY + noseY) * 0.55, noseTip3QX + fHeadW * 0.02, noseY - fHeadH * 0.005);
      ctx.stroke();
      ctx.strokeStyle = shadeHexColor(colors.skinHex, -36);
      ctx.globalAlpha = 0.68;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(noseTip3QX + fHeadW * 0.01, noseY + fHeadH * 0.002);
      ctx.quadraticCurveTo(cx - fHeadW * 0.28, noseY + fHeadH * 0.02, cx - fHeadW * 0.2, noseY + fHeadH * 0.014);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle =
        style === 'indie'
          ? '#241b18'
          : style === 'disney'
          ? shadeHexColor(colors.skinHex, -46)
          : style === 'comic'
          ? '#09090b'
          : skinSpec.creaseColor;
      ctx.globalAlpha = style === 'comic' || style === 'indie' ? 0.84 : style === 'disney' ? 0.78 : 0.52;
      ctx.lineWidth = style === 'indie' || style === 'disney' ? 1.35 : 1.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(noseBridgeTopX - fHeadW * 0.03, eyeY - fHeadH * 0.02);
      ctx.quadraticCurveTo(cx - fHeadW * 0.32 - dorsalBump * 0.75, noseY - fHeadH * 0.025, noseTip3QX, noseY + fHeadH * 0.005);
      ctx.quadraticCurveTo(cx - fHeadW * 0.29, noseY + fHeadH * 0.022, cx - fHeadW * 0.185, noseY + fHeadH * 0.014);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Near nostril & alar wing fold
    ctx.fillStyle = style === 'zepeto' ? skinSpec.shadowRgba(0.76, -54) : 'rgba(24, 10, 8, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx - fHeadW * 0.23, noseY + fHeadH * 0.013, fNoseW * 0.075, fHeadH * 0.0055, 0.15, 0, Math.PI * 2);
    ctx.fill();

    if (style === 'zepeto' || style === 'atelier' || style === 'manhwa' || style === 'manhua' || style === 'disney') {
      if (style === 'zepeto' || style === 'manhua') {
        const tipSss = ctx.createRadialGradient(noseTip3QX + fHeadW * 0.015, noseY, 1, noseTip3QX + fHeadW * 0.015, noseY, fNoseW * 0.24);
        tipSss.addColorStop(0, skinSpec.blushRgba(style === 'manhua' ? 0.2 : 0.14));
        tipSss.addColorStop(1, skinSpec.blushRgba(0));
        ctx.fillStyle = tipSss;
        ctx.beginPath();
        ctx.arc(noseTip3QX + fHeadW * 0.015, noseY, fNoseW * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = skinSpec.highlightRgba(style === 'zepeto' || style === 'manhua' ? 0.45 : 0.26);
      ctx.beginPath();
      ctx.arc(noseTip3QX + fHeadW * 0.022, noseY - fHeadH * 0.005, Math.max(1.5, fNoseW * 0.13), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3/4 Lips customized across ZEPETO & all 10 other Draw styles
  const lipW = fHeadW * 0.185 * gMod.lipFullness;
  const lipH = fHeadH * 0.036 * gMod.lipFullness * (0.8 + (traits.lipFullness / 100) * 0.45);
  const lipCx = cx - fHeadW * 0.175 - jawProg * 0.5;
  const baseCornerLift =
    appearance.lipShape === 'Wide Smile'
      ? lipH * 0.26
      : style === 'zepeto' || style === 'disney' || style === 'nickelodeon' || style === 'cartoonNetwork'
      ? lipH * 0.14
      : 0;
  const smileCornerLift = baseCornerLift + (style === 'zepeto' ? (anim.smileBoost ?? 0) * lipH * 0.07 : 0);

  if (style === 'zepeto') {
    const feather3Q = ctx.createRadialGradient(lipCx + lipW * 0.08, mouthY + lipH * 0.1, lipW * 0.18, lipCx + lipW * 0.08, mouthY + lipH * 0.1, lipW * 0.85);
    feather3Q.addColorStop(0, skinSpec.blushRgba(0.14));
    feather3Q.addColorStop(1, skinSpec.blushRgba(0));
    ctx.fillStyle = feather3Q;
    ctx.beginPath();
    ctx.ellipse(lipCx + lipW * 0.08, mouthY + lipH * 0.1, lipW * 0.82, lipH * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = skinSpec.shadowRgba(0.5, -38);
    ctx.beginPath();
    ctx.arc(lipCx + lipW * 0.76, mouthY - smileCornerLift, Math.max(1.1, lipH * 0.12), 0, Math.PI * 2);
    ctx.fill();
  }

  const effectiveLipHex3Q = resolveZepetoLipHex(colors.lipHex, colors.skinHex, appearance, style, Boolean(pose?.zepetoMapped));
  if (style === 'anime') {
    ctx.save();
    ctx.strokeStyle = shadeHexColor(colors.skinHex, -52);
    ctx.lineWidth = Math.max(1.15, fHeadW * 0.012);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lipCx - lipW * 0.52, mouthY - smileCornerLift * 0.35);
    ctx.quadraticCurveTo(lipCx, mouthY + lipH * 0.1, lipCx + lipW * 0.68, mouthY - smileCornerLift);
    ctx.stroke();
    ctx.strokeStyle = shadeHexColor(effectiveLipHex3Q, -10);
    ctx.globalAlpha = 0.56;
    ctx.lineWidth = Math.max(1.2, lipH * 0.3);
    ctx.beginPath();
    ctx.moveTo(lipCx - lipW * 0.22, mouthY + lipH * 0.58);
    ctx.quadraticCurveTo(lipCx + lipW * 0.04, mouthY + lipH * 0.68, lipCx + lipW * 0.28, mouthY + lipH * 0.56);
    ctx.stroke();
    ctx.restore();
  } else if (style === 'cartoonNetwork') {
    ctx.save();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = Math.max(2.05, fHeadW * 0.02);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lipCx - lipW * 0.55, mouthY - smileCornerLift * 0.5);
    ctx.quadraticCurveTo(lipCx + lipW * 0.08, mouthY + lipH * 0.26, lipCx + lipW * 0.74, mouthY - smileCornerLift * 1.1);
    ctx.stroke();
    ctx.fillStyle = effectiveLipHex3Q;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.moveTo(lipCx - lipW * 0.36, mouthY + lipH * 0.12);
    ctx.quadraticCurveTo(lipCx + lipW * 0.08, mouthY + lipH * 0.82, lipCx + lipW * 0.48, mouthY + lipH * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (style === 'nickelodeon') {
    ctx.save();
    ctx.fillStyle = effectiveLipHex3Q;
    ctx.beginPath();
    ctx.moveTo(lipCx - lipW * 0.56, mouthY - smileCornerLift * 0.6);
    ctx.quadraticCurveTo(lipCx + lipW * 0.1, mouthY + lipH * 0.2, lipCx + lipW * 0.76, mouthY - smileCornerLift * 1.2);
    ctx.quadraticCurveTo(lipCx + lipW * 0.08, mouthY + lipH * 0.94, lipCx - lipW * 0.56, mouthY - smileCornerLift * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#101016';
    ctx.lineWidth = Math.max(1.85, fHeadW * 0.018);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lipCx - lipW * 0.58, mouthY - smileCornerLift * 0.6);
    ctx.quadraticCurveTo(lipCx + lipW * 0.1, mouthY + lipH * 0.24, lipCx + lipW * 0.78, mouthY - smileCornerLift * 1.2);
    ctx.stroke();
    ctx.restore();
  } else if (style === 'manhwa' || style === 'manhua') {
    const isManhua = style === 'manhua';
    const bitten3Q = ctx.createRadialGradient(lipCx + lipW * 0.04, mouthY + lipH * 0.18, lipW * 0.1, lipCx + lipW * 0.04, mouthY + lipH * 0.18, lipW * 0.78);
    bitten3Q.addColorStop(0, shadeHexColor(effectiveLipHex3Q, isManhua ? -28 : -20));
    bitten3Q.addColorStop(0.55, effectiveLipHex3Q);
    bitten3Q.addColorStop(1, 'rgba(255, 220, 220, 0)');
    ctx.fillStyle = bitten3Q;
    ctx.beginPath();
    ctx.ellipse(lipCx + lipW * 0.04, mouthY + lipH * 0.18, lipW * 0.74, lipH * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = shadeHexColor(effectiveLipHex3Q, isManhua ? -36 : -28);
    ctx.globalAlpha = 0.86;
    ctx.beginPath();
    ctx.ellipse(lipCx + lipW * 0.02, mouthY + lipH * 0.08, lipW * 0.36, lipH * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = shadeHexColor(effectiveLipHex3Q, -50);
    ctx.lineWidth = Math.max(0.9, fHeadW * 0.01);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lipCx - lipW * 0.54, mouthY - smileCornerLift * 0.4);
    ctx.quadraticCurveTo(lipCx + lipW * 0.08, mouthY + lipH * 0.14, lipCx + lipW * 0.72, mouthY - smileCornerLift);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.ellipse(lipCx - lipW * 0.04, mouthY + lipH * 0.44, lipW * 0.24, lipH * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const isIndie = style === 'indie';
    const isDisney = style === 'disney';
    const threeQUpperGrad = ctx.createLinearGradient(lipCx, mouthY - lipH, lipCx, mouthY + lipH * 0.15);
    threeQUpperGrad.addColorStop(0, shadeHexColor(effectiveLipHex3Q, style === 'zepeto' || isDisney ? -4 : -10));
    threeQUpperGrad.addColorStop(1, shadeHexColor(effectiveLipHex3Q, style === 'zepeto' ? -26 : -24));
    ctx.fillStyle = threeQUpperGrad;
    ctx.beginPath();
    ctx.moveTo(lipCx - lipW * 0.56, mouthY - smileCornerLift * 0.4);
    ctx.quadraticCurveTo(lipCx - lipW * 0.36, mouthY - lipH * 0.76, lipCx - lipW * 0.2, mouthY - lipH * 0.66);
    ctx.quadraticCurveTo(lipCx - lipW * 0.1, mouthY - lipH * 0.52, lipCx - lipW * 0.04, mouthY - lipH * 0.64);
    ctx.quadraticCurveTo(lipCx + lipW * 0.28, mouthY - lipH * 0.74, lipCx + lipW * 0.76, mouthY - smileCornerLift);
    ctx.quadraticCurveTo(lipCx + lipW * 0.1, mouthY + lipH * 0.14, lipCx - lipW * 0.56, mouthY - smileCornerLift * 0.4);
    ctx.closePath();
    ctx.fill();

    const threeQLowerGrad = ctx.createLinearGradient(lipCx, mouthY, lipCx, mouthY + lipH);
    threeQLowerGrad.addColorStop(0, shadeHexColor(effectiveLipHex3Q, -4));
    threeQLowerGrad.addColorStop(1, shadeHexColor(effectiveLipHex3Q, style === 'zepeto' ? 16 : isIndie ? -2 : 10));
    ctx.fillStyle = threeQLowerGrad;
    ctx.beginPath();
    ctx.moveTo(lipCx - lipW * 0.54, mouthY - smileCornerLift * 0.4);
    ctx.quadraticCurveTo(lipCx + lipW * 0.1, mouthY + lipH * 0.14, lipCx + lipW * 0.74, mouthY - smileCornerLift);
    ctx.quadraticCurveTo(lipCx + lipW * 0.12, mouthY + lipH * 0.96, lipCx - lipW * 0.54, mouthY - smileCornerLift * 0.4);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isIndie ? '#241b18' : isDisney ? shadeHexColor(colors.skinHex, -50) : style === 'zepeto' ? 'rgba(36, 10, 14, 0.56)' : 'rgba(28, 8, 12, 0.44)';
    ctx.lineWidth = isIndie || isDisney ? 1.25 : style === 'zepeto' ? Math.max(0.85, fHeadW * 0.011) : 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lipCx - lipW * 0.55, mouthY - smileCornerLift * 0.4);
    ctx.quadraticCurveTo(lipCx + lipW * 0.08, mouthY + lipH * 0.12, lipCx + lipW * 0.74, mouthY - smileCornerLift);
    ctx.stroke();

    if (style === 'zepeto' || style === 'atelier' || isDisney || style === 'chibi') {
      const lipGlossAlpha3Q =
        style === 'atelier'
          ? 0.2
          : isDisney || style === 'chibi'
          ? 0.42
          : appearance.gender === 'Masculine'
          ? 0.18
          : appearance.gender === 'Non-Binary Sharp'
          ? 0.28
          : 0.58;
      ctx.fillStyle = `rgba(255, 250, 248, ${lipGlossAlpha3Q})`;
      ctx.beginPath();
      ctx.ellipse(lipCx - lipW * 0.02, mouthY + lipH * 0.42, lipW * 0.28, lipH * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawEyewear(ctx, appearance.eyewear, 'threeQuarter', {
    faceCx: cx,
    eyeY,
    eyeOffsetX: fHeadW * 0.18,
    eyeW: eyeSpecs[1].ew,
    eyeH: eyeSpecs[1].eh,
    farEyeX: eyeSpecs[0].ex,
    nearEyeX: eyeSpecs[1].ex,
    noseBridgeX: noseBridgeTopX,
    earX,
    earY,
    fHeadW,
    fHeadH,
  });

  drawHairFront(
    ctx,
    cx + fHeadW * 0.05,
    topY,
    browY,
    fHeadW,
    fHeadH,
    fMalarW * 0.94,
    colors.hairHex,
    appearance,
    anim.hairSwayX,
    true,
    'threeQuarter',
    colors.skinHex,
    pitchShiftY,
    0,
    fJawW,
    traits.hairCurl,
    style,
  );

  ctx.save();
  ctx.globalAlpha = guideOpacity;
  if (guides.thirdsAndFifths) {
    ctx.strokeStyle = guideStrokeSecondary;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    [hairlineY, browY, noseY, mouthY, botY].forEach((ly) => {
      ctx.beginPath();
      ctx.moveTo(cx - fHeadW * 0.52, ly);
      ctx.lineTo(cx + fHeadW * 0.52, ly);
      ctx.stroke();
    });
  }
  if (guides.cranialSphere) {
    ctx.strokeStyle = guideStrokePrimary;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx + fHeadW * 0.18, cy - fHeadH * 0.02, fHeadW * 0.24, fHeadH * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

export function drawProfileHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  headW: number,
  headH: number,
  malarW: number,
  jawW: number,
  noseW: number,
  eyeTilt: number,
  traits: MorphoTraits,
  appearance: AvatarAppearance,
  colors: { skinHex: string; hairHex: string; eyeHex: string; lipHex: string },
  style: DrawingStyle,
  guides: GuideOverlays,
  guideStrokePrimary: string,
  guideStrokeSecondary: string,
  guideOpacity: number,
  anim: AnimFrame,
  pose?: HeadPoseInput,
) {
  ctx.save();
  const gMod = getGenderModifiers(appearance.gender);
  const skinSpec = getSkinToneSpec(colors.skinHex);
  const profStyleSpec = getDrawingStyleSpec(style);
  const geom = resolveShapeGeometry(
    headW,
    headH,
    malarW,
    jawW * gMod.jawMult,
    noseW,
    traits,
    appearance,
    style,
  );
  const { fHeadW, fHeadH, fNoseW } = geom;
  const isZepeto = style === 'zepeto';
  const occDepth = isZepeto
    ? fHeadW * (0.945 - softMorphDelta(traits.cephalicIndex, 0.9) * 0.055)
    : fHeadW * (0.94 + ((50 - traits.cephalicIndex) / 50) * 0.08);

  const pitchRad = ((pose?.pitch ?? 0) * Math.PI) / 180;
  const pitchShiftY = -Math.sin(pitchRad) * (fHeadH * 0.14);

  const topY = cy - fHeadH * 0.5;
  const chinProjDeltaProf = isZepeto ? softMorphDelta(traits.chinProjection, 0.9) * (fHeadH * 0.008) : 0;
  const botY = cy + fHeadH * (isZepeto ? 0.476 : 0.495) + chinProjDeltaProf + pitchShiftY * 0.22;
  const hairlineY = topY + fHeadH * (isZepeto ? 0.158 : 0.155) + pitchShiftY * 0.85;
  const browY =
    cy -
    fHeadH * ((isZepeto ? 0.088 : 0.102) + gMod.browLift) +
    (isZepeto ? softMorphDelta(traits.browRidge, 0.9) * (fHeadH * 0.011) : ((traits.browRidge - 50) / 50) * (fHeadH * 0.014)) +
    pitchShiftY;
  const eyeY = cy + fHeadH * (isZepeto ? 0.022 : -0.004) + pitchShiftY;
  const noseY =
    cy +
    fHeadH * (isZepeto ? 0.163 : 0.178) -
    (isZepeto ? softMorphDelta(traits.nasalTipTilt, 0.9) * (fHeadH * 0.018) : ((traits.nasalTipTilt - 50) / 50) * (fHeadH * 0.022)) +
    pitchShiftY * 0.85;
  const mouthY = cy + fHeadH * (isZepeto ? 0.276 : 0.296) + pitchShiftY * 0.65;
  const isMascStruct = appearance.gender === 'Masculine' || appearance.gender === 'Non-Binary Sharp';

  drawHairBack(
    ctx,
    cx + occDepth * 0.06,
    topY,
    botY,
    occDepth,
    fHeadH,
    colors.hairHex,
    appearance,
    anim.hairSwayX,
    traits.hairCurl,
    true,
    'profile',
    pitchShiftY,
    0,
    style,
  );

  const neckW = occDepth * (isZepeto ? 0.375 : 0.4) * gMod.neckMult;
  const neckTop = cy + fHeadH * 0.23 + Math.min(0, pitchShiftY * 0.35);
  const neckBot = cy + fHeadH * 0.675 + anim.breathShiftY;
  drawShouldersAndCollar(
    ctx,
    cx + occDepth * 0.06,
    neckTop,
    neckBot,
    neckW,
    occDepth,
    fHeadH,
    colors.skinHex,
    gMod.shoulderMult * 0.88,
    style,
    true,
    'profile',
    undefined,
    isMascStruct,
    appearance,
    false,
  );

  // Side-profile facial silhouette facing left with authentic nasion dip, philtrum, & mentolabial fold
  const faceGrad = ctx.createLinearGradient(cx - occDepth * 0.52, cy, cx + occDepth * 0.5, cy);
  faceGrad.addColorStop(0, shadeHexColor(colors.skinHex, skinSpec.highlightBoost));
  faceGrad.addColorStop(0.55, colors.skinHex);
  faceGrad.addColorStop(1, shadeHexColor(colors.skinHex, skinSpec.shadowDepth - 4));

  const bridgeProj = isZepeto
    ? fHeadW * (0.094 + (traits.nasalBridgeHeight / 100) * 0.062)
    : fHeadW * (0.1 + (traits.nasalBridgeHeight / 100) * 0.08);
  const dorsalArch = isZepeto
    ? softMorphDelta(traits.nasalBridgeCurve, 0.9) * (fHeadW * 0.024)
    : ((traits.nasalBridgeCurve - 50) / 50) * (fHeadW * 0.032);
  const tipLift = isZepeto
    ? softMorphDelta(traits.nasalTipTilt, 0.9) * (fHeadH * 0.015)
    : ((traits.nasalTipTilt - 50) / 50) * (fHeadH * 0.018);
  const jawProg = isZepeto
    ? softMorphDelta(traits.prognathism, 0.95) * (fHeadW * 0.026)
    : ((traits.prognathism - 50) / 50) * (fHeadW * 0.038);
  const chinProj = isZepeto
    ? softMorphDelta(traits.chinProjection, 0.95) * (fHeadW * 0.031)
    : ((traits.chinProjection - 50) / 50) * (fHeadW * 0.042);

  const frontEdge = cx - occDepth * 0.36;
  const noseTipX = frontEdge - bridgeProj;

  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.moveTo(cx + occDepth * 0.06, topY);
  // Occipital curve & back of skull
  ctx.bezierCurveTo(cx + occDepth * 0.48, topY, cx + occDepth * 0.56, cy - fHeadH * 0.04, cx + occDepth * 0.46, cy + fHeadH * 0.16);
  // Jaw ramus & chin
  ctx.quadraticCurveTo(cx + occDepth * 0.24, cy + fHeadH * 0.38, frontEdge + fHeadW * 0.07 - chinProj, botY);
  // Chin rounded apex -> mentolabial sulcus dip -> lower lip
  ctx.quadraticCurveTo(frontEdge - fHeadW * 0.06 - chinProj, botY, frontEdge - fHeadW * 0.025 - jawProg * 0.2, mouthY + fHeadH * 0.055);
  ctx.quadraticCurveTo(frontEdge - fHeadW * 0.075 - jawProg, mouthY + fHeadH * 0.022, frontEdge - fHeadW * 0.045 - jawProg * 0.6, mouthY);
  // Upper lip -> philtrum concavity -> subnasale
  ctx.quadraticCurveTo(frontEdge - fHeadW * 0.095 - jawProg, mouthY - fHeadH * 0.024, frontEdge - fHeadW * 0.025, noseY + fHeadH * 0.026);
  // Columella -> nasal tip -> dorsal bridge -> recessed nasion at eye level -> supraorbital brow -> forehead
  ctx.lineTo(noseTipX + fHeadW * 0.03, noseY + fHeadH * 0.008);
  ctx.quadraticCurveTo(noseTipX - fHeadW * 0.022, noseY - tipLift, noseTipX + fHeadW * 0.02 - dorsalArch, (eyeY + noseY) * 0.52);
  ctx.quadraticCurveTo(frontEdge + fHeadW * 0.015, eyeY - fHeadH * 0.015, frontEdge - fHeadW * 0.012, browY - fHeadH * 0.01);
  ctx.bezierCurveTo(frontEdge - fHeadW * 0.02, topY + fHeadH * 0.16, cx - occDepth * 0.18, topY, cx + occDepth * 0.06, topY);
  ctx.closePath();
  ctx.fill();

  if (style === 'zepeto') {
    ctx.save();
    ctx.clip();
    const keyLight = ctx.createRadialGradient(frontEdge + fHeadW * 0.18, cy - fHeadH * 0.14, occDepth * 0.06, frontEdge + fHeadW * 0.22, cy, fHeadH * 0.56);
    keyLight.addColorStop(0, skinSpec.highlightRgba(0.32));
    keyLight.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = keyLight;
    ctx.fillRect(cx - occDepth * 0.65, topY - 12, occDepth * 1.35, fHeadH * 1.12);

    const edgeDepth = ctx.createRadialGradient(frontEdge + fHeadW * 0.22, cy - fHeadH * 0.04, occDepth * 0.28, cx + occDepth * 0.04, cy, fHeadH * 0.54);
    edgeDepth.addColorStop(0, 'rgba(0, 0, 0, 0)');
    edgeDepth.addColorStop(0.72, 'rgba(0, 0, 0, 0)');
    edgeDepth.addColorStop(0.88, skinSpec.shadowRgba(0.16, -20));
    edgeDepth.addColorStop(1, skinSpec.shadowRgba(0.34, -34));
    ctx.fillStyle = edgeDepth;
    ctx.fillRect(cx - occDepth * 0.65, topY - 12, occDepth * 1.35, fHeadH * 1.12);

    ctx.strokeStyle = skinSpec.highlightRgba(0.28);
    ctx.lineWidth = Math.max(1.8, fHeadW * 0.018);
    ctx.stroke();
    ctx.restore();
  } else {
    if (profStyleSpec.outlineWidth > 0) {
      ctx.save();
      ctx.strokeStyle = profStyleSpec.outlineColor(colors.skinHex);
      ctx.globalAlpha = style === 'atelier' ? 0.46 : 0.94;
      ctx.lineWidth = profStyleSpec.outlineWidth;
      ctx.lineJoin = 'round';
      ctx.stroke();
      if (profStyleSpec.secondarySketchLine) {
        ctx.save();
        ctx.translate(occDepth * 0.008, fHeadH * 0.005);
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    if (style === 'comic') {
      ctx.save();
      ctx.strokeStyle = '#09090b';
      ctx.globalAlpha = 0.36;
      ctx.lineWidth = 0.9;
      for (let h = 0; h < 5; h++) {
        const hx = cx + occDepth * (0.04 + h * 0.04);
        const hy = cy + fHeadH * (0.28 + h * 0.014);
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + occDepth * 0.035, hy - fHeadH * 0.022);
        ctx.stroke();
      }
      ctx.restore();
    } else if (style === 'anime' || style === 'chibi') {
      ctx.save();
      const bx = frontEdge + fHeadW * 0.21;
      const by = cy + fHeadH * (style === 'chibi' ? 0.105 : 0.092);
      const celBlush = ctx.createRadialGradient(bx, by, 1, bx, by, fHeadW * 0.14);
      celBlush.addColorStop(0, skinSpec.blushRgba((style === 'chibi' ? 0.24 : 0.16) * gMod.cheekSoftness));
      celBlush.addColorStop(1, skinSpec.blushRgba(0));
      ctx.fillStyle = celBlush;
      ctx.beginPath();
      ctx.ellipse(bx, by, fHeadW * 0.14, fHeadH * 0.055, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = skinSpec.blushRgba(0.32);
      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(bx + k * fHeadW * 0.028 - fHeadW * 0.01, by + fHeadH * 0.012);
        ctx.lineTo(bx + k * fHeadW * 0.028 + fHeadW * 0.01, by - fHeadH * 0.012);
        ctx.stroke();
      }
      ctx.restore();
    } else if (style === 'manhwa' || style === 'manhua' || style === 'disney') {
      ctx.save();
      const bx = frontEdge + fHeadW * 0.21;
      const by = cy + fHeadH * 0.095;
      const bAlpha = (style === 'manhua' ? 0.22 : style === 'manhwa' ? 0.18 : 0.2) * gMod.cheekSoftness;
      const r = fHeadW * 0.17;
      const g = ctx.createRadialGradient(bx, by, 1, bx, by, r);
      g.addColorStop(0, skinSpec.blushRgba(bAlpha));
      g.addColorStop(0.6, skinSpec.blushRgba(bAlpha * 0.4));
      g.addColorStop(1, skinSpec.blushRgba(0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(bx, by, r, r * 0.72, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (style === 'cartoonNetwork') {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = shadeHexColor(colors.skinHex, skinSpec.shadowDepth - 6);
      ctx.globalAlpha = 0.24;
      ctx.fillRect(cx + occDepth * 0.22, topY, occDepth * 0.4, fHeadH);
      ctx.restore();
    } else if (style === 'nickelodeon') {
      ctx.save();
      ctx.fillStyle = skinSpec.blushRgba(0.24 * gMod.cheekSoftness);
      ctx.beginPath();
      ctx.ellipse(frontEdge + fHeadW * 0.21, cy + fHeadH * 0.105, fHeadW * 0.095, fHeadH * 0.045, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (style === 'indie') {
      ctx.save();
      const wash = ctx.createRadialGradient(frontEdge + fHeadW * 0.21, cy + fHeadH * 0.12, 1, frontEdge + fHeadW * 0.21, cy + fHeadH * 0.12, fHeadW * 0.16);
      wash.addColorStop(0, skinSpec.blushRgba(0.16 * gMod.cheekSoftness));
      wash.addColorStop(1, skinSpec.blushRgba(0));
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.arc(frontEdge + fHeadW * 0.21, cy + fHeadH * 0.12, fHeadW * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#241b18';
      ctx.globalAlpha = 0.26;
      ctx.lineWidth = 0.85;
      for (let h = 0; h < 6; h++) {
        const hx = cx + occDepth * (0.04 + h * 0.04);
        const hy = cy + fHeadH * (0.28 + h * 0.014);
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + occDepth * 0.036, hy - fHeadH * 0.022);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Full Anatomical Side-Profile Ear aligned strictly between eyeline and nose base
  const earTopRefProf = browY * 0.25 + eyeY * 0.75;
  const earY = (earTopRefProf + noseY) * 0.515;
  const earH = Math.max(fHeadH * 0.195, (noseY - earTopRefProf) * 1.02);
  const earW = earH * 0.55;
  const earX = cx + occDepth * 0.14;
  drawRealisticEar(ctx, earX, earY, earW, earH, 1, 'profile', colors.skinHex, skinSpec, appearance.earShape, style);

  // Cheekbone blush & subtle anatomical ZEPETO cheek/jawline planes
  if (guides.subsurfacePlanes || style === 'atelier' || style === 'zepeto') {
    const blushR = fHeadW * 0.195;
    const pBlush = ctx.createRadialGradient(
      frontEdge + fHeadW * 0.21,
      cy + fHeadH * (style === 'zepeto' ? 0.105 : 0.094),
      1,
      frontEdge + fHeadW * 0.21,
      cy + fHeadH * (style === 'zepeto' ? 0.105 : 0.094),
      blushR,
    );
    pBlush.addColorStop(0, skinSpec.blushRgba((style === 'zepeto' ? 0.22 : 0.08) * gMod.cheekSoftness));
    pBlush.addColorStop(1, skinSpec.blushRgba(0));
    ctx.fillStyle = pBlush;
    ctx.beginPath();
    ctx.ellipse(frontEdge + fHeadW * 0.21, cy + fHeadH * (style === 'zepeto' ? 0.105 : 0.094), blushR, blushR * 0.78, 0.12, 0, Math.PI * 2);
    ctx.fill();

    if (style === 'zepeto') {
      ctx.fillStyle = skinSpec.highlightRgba(0.26);
      ctx.beginPath();
      ctx.ellipse(frontEdge + fHeadW * 0.19, cy + fHeadH * 0.072, fHeadW * 0.078, fHeadH * 0.028, 0.1, 0, Math.PI * 2);
      ctx.fill();

      const pTipSss = ctx.createRadialGradient(noseTipX + fHeadW * 0.014, noseY - tipLift, 1, noseTipX + fHeadW * 0.014, noseY - tipLift, fNoseW * 0.2);
      pTipSss.addColorStop(0, skinSpec.blushRgba(0.14));
      pTipSss.addColorStop(1, skinSpec.blushRgba(0));
      ctx.fillStyle = pTipSss;
      ctx.beginPath();
      ctx.arc(noseTipX + fHeadW * 0.014, noseY - tipLift, fNoseW * 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skinSpec.highlightRgba(0.42);
      ctx.beginPath();
      ctx.arc(noseTipX + fHeadW * 0.015, noseY - tipLift - fHeadH * 0.004, Math.max(1.5, fNoseW * 0.12), 0, Math.PI * 2);
      ctx.fill();

      // Soft warm mandibular shading instead of hard crease line in ZEPETO
      const jawSoftShade = ctx.createLinearGradient(earX - earW * 0.2, earY + earH * 0.52, cx + occDepth * 0.02, cy + fHeadH * 0.42);
      jawSoftShade.addColorStop(0, skinSpec.shadowRgba(0.32, -30));
      jawSoftShade.addColorStop(1, skinSpec.shadowRgba(0, -30));
      ctx.strokeStyle = jawSoftShade;
      ctx.lineWidth = Math.max(2.0, fHeadW * 0.02);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(earX - earW * 0.2, earY + earH * 0.52);
      ctx.quadraticCurveTo(cx + occDepth * 0.02, cy + fHeadH * 0.38, frontEdge + fHeadW * 0.08, botY - fHeadH * 0.04);
      ctx.stroke();
    } else {
      ctx.strokeStyle = skinSpec.creaseColor;
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(earX - earW * 0.2, earY + earH * 0.52);
      ctx.quadraticCurveTo(cx + occDepth * 0.02, cy + fHeadH * 0.38, frontEdge + fHeadW * 0.08, botY - fHeadH * 0.04);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Curved Eye in Side Profile (Iconic ZEPETO proportions vs all separated Draw styles)
  const profEyeX = frontEdge + fHeadW * 0.098;
  const openRatio = Math.max(0.05, 1 - anim.blinkAmount);
  const profEyeShapeW = appearance.eyeShape === 'Round / Doe' ? 0.96 : appearance.eyeShape === 'Upturned / Fox' ? 1.06 : 1;
  const profEyeShapeH = appearance.eyeShape === 'Round / Doe' ? 1.16 : appearance.eyeShape === 'Deep-Set Narrow' ? 0.8 : 1;
  const pEyeW =
    fHeadW *
    (style === 'zepeto' ? (!isMascStruct ? 0.136 : 0.128) * 1.03 : 0.106 * profStyleSpec.eyeScaleW) *
    profEyeShapeW;
  const pEyeH =
    fHeadH *
    (style === 'zepeto'
      ? (!isMascStruct ? 0.082 : 0.074) * 1.03
      : style === 'atelier'
      ? 0.037 * 0.88
      : 0.041 * profStyleSpec.eyeScaleH) *
    openRatio *
    profEyeShapeH;

  if (style === 'zepeto') {
    const upperTint = ctx.createRadialGradient(profEyeX, eyeY - pEyeH * 0.4, pEyeW * 0.08, profEyeX, eyeY - pEyeH * 0.4, pEyeW * 0.74);
    upperTint.addColorStop(0, skinSpec.shadowRgba(0.28, -26));
    upperTint.addColorStop(1, skinSpec.shadowRgba(0, -26));
    ctx.fillStyle = upperTint;
    ctx.beginPath();
    ctx.ellipse(profEyeX, eyeY - pEyeH * 0.4, pEyeW * 0.64, pEyeH * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = skinSpec.highlightRgba(0.22);
    ctx.beginPath();
    ctx.ellipse(profEyeX, eyeY + pEyeH * 0.68, pEyeW * 0.4, pEyeH * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'manhwa' || style === 'manhua') {
    const tintA = style === 'manhua' ? 0.24 : 0.16;
    const lidRoseProf = ctx.createRadialGradient(profEyeX, eyeY - pEyeH * 0.14, 1, profEyeX, eyeY - pEyeH * 0.1, pEyeW * 0.64);
    lidRoseProf.addColorStop(0, skinSpec.blushRgba(tintA));
    lidRoseProf.addColorStop(1, skinSpec.blushRgba(0));
    ctx.fillStyle = lidRoseProf;
    ctx.beginPath();
    ctx.ellipse(profEyeX, eyeY - pEyeH * 0.1, pEyeW * 0.6, pEyeH * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyebrow in Profile
  const profBrowThick = fHeadH * (style === 'zepeto' ? 0.02 : 0.0165) * gMod.browThickness;
  drawStyledEyebrow(
    ctx,
    style,
    frontEdge - fHeadW * 0.002,
    browY + fHeadH * 0.002,
    profEyeX + pEyeW * 0.35,
    browY - fHeadH * 0.018,
    profEyeX + pEyeW * 0.96,
    browY + fHeadH * 0.008,
    profBrowThick,
    colors.hairHex,
    pEyeW,
    1,
  );

  // Corneal eyeball & upper/lower eyelid contours
  ctx.save();
  ctx.translate(profEyeX, eyeY);
  ctx.rotate(eyeTilt * 0.45);
  const profSclera = ctx.createRadialGradient(-pEyeW * 0.1, 0, pEyeW * 0.05, 0, 0, pEyeW * 0.56);
  profSclera.addColorStop(0, style === 'atelier' ? '#e5e7eb' : '#ffffff');
  profSclera.addColorStop(1, style === 'zepeto' ? '#d4dae6' : style === 'cartoonNetwork' || style === 'nickelodeon' ? '#f8fafc' : '#e5e7eb');
  ctx.fillStyle = profSclera;
  const traceProfEye = () => {
    ctx.beginPath();
    ctx.moveTo(-pEyeW * 0.4, -pEyeH * 0.04);
    ctx.bezierCurveTo(-pEyeW * 0.44, -pEyeH * 0.42, 0, -pEyeH * 0.56, pEyeW * 0.55, -pEyeH * 0.06);
    ctx.quadraticCurveTo(0, pEyeH * 0.56, -pEyeW * 0.36, pEyeH * 0.12);
    ctx.quadraticCurveTo(-pEyeW * 0.42, pEyeH * 0.04, -pEyeW * 0.4, -pEyeH * 0.04);
    ctx.closePath();
  };
  traceProfEye();
  ctx.fill();

  if (openRatio > 0.22) {
    ctx.save();
    ctx.clip();
    const lookDx = (anim.eyeLookX ?? 0) * pEyeW * 0.028;
    const lookDy = (anim.eyeLookY ?? 0) * pEyeH * 0.04;
    const irisCxP = -pEyeW * 0.24 + lookDx;
    if (style === 'cartoonNetwork') {
      ctx.fillStyle = colors.eyeHex;
      ctx.beginPath();
      ctx.ellipse(irisCxP, lookDy, pEyeW * 0.24, pEyeH * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.ellipse(irisCxP - pEyeW * 0.02, lookDy, pEyeW * 0.11, pEyeH * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(irisCxP - pEyeW * 0.06, lookDy - pEyeH * 0.16, Math.max(1.1, pEyeW * 0.06), 0, Math.PI * 2);
      ctx.fill();
    } else {
      const profIrisGrad = ctx.createRadialGradient(irisCxP, lookDy, pEyeW * 0.04, irisCxP, lookDy, pEyeH * 0.54);
      profIrisGrad.addColorStop(0, shadeHexColor(colors.eyeHex, style === 'zepeto' || style === 'disney' ? 22 : 12));
      profIrisGrad.addColorStop(0.62, colors.eyeHex);
      profIrisGrad.addColorStop(1, shadeHexColor(colors.eyeHex, -60));
      ctx.fillStyle = profIrisGrad;
      ctx.beginPath();
      ctx.ellipse(irisCxP, lookDy, pEyeW * (style === 'zepeto' ? 0.255 : 0.2), pEyeH * (style === 'zepeto' || style === 'disney' || style === 'anime' || style === 'chibi' ? 0.56 : 0.48), 0, 0, Math.PI * 2);
      ctx.fill();

      if (style === 'zepeto' || style === 'manhwa' || style === 'manhua') {
        const lidShade = ctx.createLinearGradient(0, -pEyeH * 0.54, 0, 0);
        lidShade.addColorStop(0, 'rgba(10, 8, 16, 0.36)');
        lidShade.addColorStop(1, 'rgba(10, 8, 16, 0)');
        ctx.fillStyle = lidShade;
        ctx.fillRect(-pEyeW * 0.5, -pEyeH * 0.6, pEyeW * 1.1, pEyeH * 0.62);
      }

      if (style === 'chibi' || style === 'anime' || style === 'zepeto' || style === 'manhwa' || style === 'manhua' || style === 'disney') {
        ctx.fillStyle = shadeHexColor(colors.eyeHex, 54);
        ctx.globalAlpha = 0.52;
        ctx.beginPath();
        ctx.ellipse(irisCxP, pEyeH * 0.18 + lookDy, pEyeW * 0.14, pEyeH * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = style === 'indie' ? '#181210' : '#07070a';
      ctx.beginPath();
      ctx.ellipse(-pEyeW * 0.27 + lookDx, lookDy, pEyeW * (style === 'zepeto' ? 0.1 : 0.08), pEyeH * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = style === 'indie' ? 'rgba(255, 250, 240, 0.9)' : 'rgba(255,255,255,0.99)';
      ctx.beginPath();
      ctx.arc(-pEyeW * 0.3 + lookDx, -pEyeH * 0.14 + lookDy, Math.max(1.1, pEyeW * (style === 'zepeto' || style === 'disney' || style === 'anime' ? 0.068 : 0.05)), 0, Math.PI * 2);
      ctx.fill();

      if (style === 'manhua') {
        const sx = -pEyeW * 0.2 + lookDx;
        const sy = pEyeH * 0.14 + lookDy;
        const sr = Math.max(1.1, pEyeW * 0.058);
        ctx.beginPath();
        ctx.moveTo(sx, sy - sr);
        ctx.lineTo(sx + sr * 0.32, sy - sr * 0.32);
        ctx.lineTo(sx + sr, sy);
        ctx.lineTo(sx + sr * 0.32, sy + sr * 0.32);
        ctx.lineTo(sx, sy + sr);
        ctx.lineTo(sx - sr * 0.32, sy + sr * 0.32);
        ctx.lineTo(sx - sr, sy);
        ctx.lineTo(sx - sr * 0.32, sy - sr * 0.32);
        ctx.closePath();
        ctx.fill();
      } else if (style === 'zepeto' || style === 'chibi' || style === 'manhwa' || style === 'disney') {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.arc(-pEyeW * 0.19 + lookDx, pEyeH * 0.16 + lookDy, Math.max(0.75, pEyeW * 0.04), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  if (style === 'cartoonNetwork' || style === 'nickelodeon') {
    ctx.strokeStyle = profStyleSpec.outlineColor(colors.skinHex);
    ctx.lineWidth = style === 'cartoonNetwork' ? 2.3 : 2.0;
    traceProfEye();
    ctx.stroke();
  }

  // Upper eyelid, crease & sweeping lashes + lower eyelid waterline
  const profLashColor =
    style === 'comic' || style === 'anime' || style === 'chibi' || style === 'cartoonNetwork' || style === 'disney'
      ? '#09090b'
      : style === 'nickelodeon'
      ? '#101016'
      : style === 'indie'
      ? '#241b18'
      : style === 'zepeto'
      ? shadeHexColor(colors.hairHex, -52)
      : shadeHexColor(colors.hairHex, -30);
  ctx.strokeStyle = profLashColor;
  ctx.lineWidth =
    (style === 'zepeto'
      ? Math.max(1.25, fHeadW * 0.021)
      : style === 'cartoonNetwork'
      ? 2.65
      : style === 'disney' || style === 'anime' || style === 'nickelodeon'
      ? 2.25
      : style === 'manhwa' || style === 'manhua' || style === 'chibi' || style === 'indie' || style === 'comic'
      ? 1.95
      : 1.35) *
    (0.78 + gMod.lashBoost * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-pEyeW * (style === 'manhua' ? 0.56 : 0.45), -pEyeH * (style === 'manhua' ? 0.16 : 0.06));
  ctx.quadraticCurveTo(0, -pEyeH * 0.6, pEyeW * 0.55, -pEyeH * 0.07);
  ctx.stroke();

  if (anim.blinkAmount < 0.5 && style !== 'cartoonNetwork') {
    if (style !== 'nickelodeon') {
      ctx.strokeStyle = style === 'zepeto' ? skinSpec.shadowRgba(0.62, -36) : style === 'indie' ? '#241b18' : skinSpec.creaseColor;
      ctx.globalAlpha = style === 'zepeto' ? 0.78 : style === 'anime' ? 0.55 : 0.9;
      ctx.lineWidth = style === 'zepeto' ? 0.92 : 0.85;
      ctx.beginPath();
      ctx.moveTo(-pEyeW * 0.38, -pEyeH * 0.34);
      ctx.quadraticCurveTo(pEyeW * 0.08, -pEyeH * 0.84, pEyeW * 0.52, -pEyeH * 0.26);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = profLashColor;
    ctx.lineWidth = style === 'zepeto' ? Math.max(0.62, fHeadW * 0.0085) : style === 'disney' || style === 'nickelodeon' ? 1.4 : 0.88;
    const pLashCount = style === 'disney' || style === 'nickelodeon' ? 3 : 4;
    for (let l = 0; l < pLashCount; l++) {
      const lx = -pEyeW * (0.42 - l * 0.12);
      const ly = -pEyeH * (0.12 + l * 0.1);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.quadraticCurveTo(lx - pEyeW * 0.12, ly - pEyeH * 0.2, lx - pEyeW * 0.25, ly - pEyeH * (0.34 - l * 0.04) * gMod.lashBoost);
      ctx.stroke();
    }
  }

  if (style !== 'cartoonNetwork' && style !== 'nickelodeon') {
    ctx.strokeStyle = style === 'zepeto' ? skinSpec.shadowRgba(0.45, -45) : style === 'indie' ? 'rgba(36, 27, 24, 0.56)' : 'rgba(34, 16, 12, 0.24)';
    ctx.lineWidth = style === 'indie' ? 1.1 : 0.85;
    ctx.beginPath();
    ctx.moveTo(-pEyeW * 0.35, pEyeH * 0.14);
    ctx.quadraticCurveTo(0, pEyeH * 0.56, pEyeW * 0.5, -pEyeH * 0.02);
    ctx.stroke();
  }
  ctx.restore();

  // Nostril wing recess & side-profile sculpted lips
  ctx.fillStyle = style === 'zepeto' ? skinSpec.shadowRgba(0.76, -54) : style === 'cartoonNetwork' || style === 'nickelodeon' ? '#09090b' : 'rgba(24, 10, 8, 0.34)';
  ctx.beginPath();
  ctx.ellipse(noseTipX + fNoseW * 0.28, noseY + fHeadH * 0.008, fNoseW * 0.1, fHeadH * 0.006, -0.2, 0, Math.PI * 2);
  ctx.fill();

  const profMouthBackX = frontEdge + fHeadW * 0.045;
  const profSmileLift =
    appearance.lipShape === 'Wide Smile'
      ? fHeadH * 0.009
      : style === 'zepeto' || style === 'disney' || style === 'nickelodeon' || style === 'cartoonNetwork'
      ? fHeadH * 0.004
      : style === 'chibi'
      ? fHeadH * 0.006
      : -fHeadH * 0.002;
  const profCornerY = mouthY - profSmileLift - (style === 'zepeto' ? (anim.smileBoost ?? 0) * fHeadH * 0.002 : 0);
  if (style === 'zepeto') {
    ctx.fillStyle = skinSpec.shadowRgba(0.5, -38);
    ctx.beginPath();
    ctx.arc(profMouthBackX + fHeadW * 0.01, profCornerY, Math.max(1.1, fHeadH * 0.0044), 0, Math.PI * 2);
    ctx.fill();
  }

  const effectiveLipHexProf = resolveZepetoLipHex(colors.lipHex, colors.skinHex, appearance, style, Boolean(pose?.zepetoMapped));
  if (style === 'anime') {
    ctx.save();
    ctx.strokeStyle = shadeHexColor(colors.skinHex, -52);
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(frontEdge - fHeadW * 0.045 - jawProg * 0.6, mouthY);
    ctx.quadraticCurveTo((frontEdge + profMouthBackX) * 0.5, mouthY + fHeadH * 0.004, profMouthBackX + fHeadW * 0.008, profCornerY);
    ctx.stroke();
    ctx.restore();
  } else if (style === 'cartoonNetwork' || style === 'nickelodeon') {
    ctx.save();
    ctx.fillStyle = effectiveLipHexProf;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(frontEdge - fHeadW * 0.045 - jawProg * 0.6, mouthY);
    ctx.quadraticCurveTo((frontEdge + profMouthBackX) * 0.5, mouthY + fHeadH * 0.005, profMouthBackX, profCornerY);
    ctx.quadraticCurveTo(frontEdge - fHeadW * 0.055 - jawProg, mouthY + fHeadH * 0.026, frontEdge - fHeadW * 0.045 - jawProg * 0.6, mouthY);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = style === 'cartoonNetwork' ? '#09090b' : '#101016';
    ctx.lineWidth = style === 'cartoonNetwork' ? 2.0 : 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(frontEdge - fHeadW * 0.045 - jawProg * 0.6, mouthY);
    ctx.quadraticCurveTo((frontEdge + profMouthBackX) * 0.5, mouthY + fHeadH * 0.005, profMouthBackX + fHeadW * 0.012, profCornerY);
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.fillStyle = shadeHexColor(effectiveLipHexProf, style === 'zepeto' ? -6 : style === 'manhua' ? -18 : -12);
    ctx.beginPath();
    ctx.moveTo(frontEdge - fHeadW * 0.045 - jawProg * 0.6, mouthY);
    ctx.quadraticCurveTo(frontEdge - fHeadW * 0.095 - jawProg, mouthY - fHeadH * 0.022, profMouthBackX, profCornerY);
    ctx.quadraticCurveTo((frontEdge + profMouthBackX) * 0.5, mouthY + fHeadH * 0.005, frontEdge - fHeadW * 0.045 - jawProg * 0.6, mouthY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shadeHexColor(effectiveLipHexProf, style === 'zepeto' || style === 'manhua' || style === 'manhwa' ? 14 : 4);
    ctx.beginPath();
    ctx.moveTo(frontEdge - fHeadW * 0.045 - jawProg * 0.6, mouthY);
    ctx.quadraticCurveTo((frontEdge + profMouthBackX) * 0.5, mouthY + fHeadH * 0.005, profMouthBackX, profCornerY);
    ctx.quadraticCurveTo(frontEdge - fHeadW * 0.055 - jawProg, mouthY + fHeadH * 0.029, frontEdge - fHeadW * 0.045 - jawProg * 0.6, mouthY);
    ctx.closePath();
    ctx.fill();

    if (style === 'zepeto' || style === 'manhwa' || style === 'manhua' || style === 'disney') {
      const lipGlossAlphaProf =
        style === 'manhwa' || style === 'manhua'
          ? 0.66
          : style === 'disney'
          ? 0.42
          : appearance.gender === 'Masculine'
          ? 0.18
          : appearance.gender === 'Non-Binary Sharp'
          ? 0.26
          : 0.52;
      ctx.fillStyle = `rgba(255, 250, 248, ${lipGlossAlphaProf})`;
      ctx.beginPath();
      ctx.ellipse(frontEdge - fHeadW * 0.036 - jawProg * 0.6, mouthY + fHeadH * 0.011, fHeadW * 0.028, fHeadH * 0.0055, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = style === 'indie' ? '#241b18' : style === 'zepeto' ? 'rgba(36, 10, 14, 0.52)' : 'rgba(28, 8, 12, 0.45)';
    ctx.lineWidth = style === 'indie' ? 1.25 : style === 'zepeto' ? 1.15 : 1.05;
    ctx.beginPath();
    ctx.moveTo(frontEdge - fHeadW * 0.045 - jawProg * 0.6, mouthY);
    ctx.quadraticCurveTo((frontEdge + profMouthBackX) * 0.5, mouthY + fHeadH * 0.005, profMouthBackX + fHeadW * 0.01, profCornerY + fHeadH * 0.001);
    ctx.stroke();
  }

  drawEyewear(ctx, appearance.eyewear, 'profile', {
    faceCx: cx,
    eyeY,
    eyeOffsetX: 0,
    eyeW: pEyeW,
    eyeH: pEyeH,
    frontEdge,
    earX,
    earY,
    fHeadW,
    fHeadH,
  });

  drawHairFront(
    ctx,
    cx + occDepth * 0.06,
    topY,
    browY,
    occDepth,
    fHeadH,
    occDepth * 0.9,
    colors.hairHex,
    appearance,
    anim.hairSwayX,
    true,
    'profile',
    colors.skinHex,
    pitchShiftY,
    0,
    occDepth * 0.72,
    traits.hairCurl,
    style,
  );

  ctx.save();
  ctx.globalAlpha = guideOpacity;
  if (guides.thirdsAndFifths) {
    ctx.strokeStyle = guideStrokeSecondary;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    [hairlineY, browY, noseY, mouthY, botY].forEach((ly) => {
      ctx.beginPath();
      ctx.moveTo(cx - occDepth * 0.54, ly);
      ctx.lineTo(cx + occDepth * 0.54, ly);
      ctx.stroke();
    });
  }
  if (guides.cranialSphere) {
    ctx.strokeStyle = guideStrokePrimary;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx + occDepth * 0.06, cy - fHeadH * 0.04, occDepth * 0.44, fHeadH * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

export function drawRearHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  headW: number,
  headH: number,
  malarW: number,
  jawW: number,
  noseW: number,
  traits: MorphoTraits,
  appearance: AvatarAppearance,
  colors: { skinHex: string; hairHex: string; eyeHex: string; lipHex: string },
  style: DrawingStyle,
  anim: AnimFrame,
  pose?: HeadPoseInput,
) {
  ctx.save();
  const gMod = getGenderModifiers(appearance.gender);
  const skinSpec = getSkinToneSpec(colors.skinHex);
  const geom = resolveShapeGeometry(headW, headH, malarW, jawW * gMod.jawMult, noseW, traits, appearance, style);
  const { fHeadW, fHeadH } = geom;

  const pitchRad = ((pose?.pitch ?? 0) * Math.PI) / 180;
  const pitchShiftY = -Math.sin(pitchRad) * (fHeadH * 0.14);
  const topY = cy - fHeadH * 0.5;
  const botY = cy + fHeadH * 0.5 + pitchShiftY * 0.2;

  const neckW = fHeadW * 0.38 * gMod.neckMult;
  const neckTop = cy + fHeadH * 0.16;
  const neckBot = cy + fHeadH * 0.675 + anim.breathShiftY;
  const isMascStruct = appearance.gender === 'Masculine' || appearance.gender === 'Non-Binary Sharp';
  drawShouldersAndCollar(
    ctx,
    cx,
    neckTop,
    neckBot,
    neckW,
    fHeadW,
    fHeadH,
    colors.skinHex,
    gMod.shoulderMult,
    style,
    false,
    'front',
    fHeadW * 0.36,
    isMascStruct,
    appearance,
    true,
  );

  // Ears visible symmetrically from rear view
  const earY = cy + fHeadH * 0.025 - pitchShiftY * 0.8;
  const earH = fHeadH * 0.21;
  const earW = earH * 0.42;
  [-1, 1].forEach((dir) => {
    drawRealisticEar(ctx, cx + dir * fHeadW * 0.48, earY, earW, earH, dir, 'front', colors.skinHex, skinSpec, appearance.earShape, style);
  });

  // Occipital cranium base
  ctx.fillStyle = shadeHexColor(colors.skinHex, -8);
  ctx.beginPath();
  ctx.ellipse(cx, cy - fHeadH * 0.04, fHeadW * 0.48, fHeadH * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Full rear hair wrap covering crown, occiput & nape
  const rearStyleSpec = getDrawingStyleSpec(style);
  const volFactor = Math.max(1.015, 0.93 + (appearance.hairVolume / 100) * 0.26 + (traits.hairCurl / 100) * 0.12);
  const crownY = topY - fHeadH * 0.056 * volFactor;
  const hs = appearance.hairstyle;

  const strokeRearHair = (widthMult = 1.0) => {
    if (rearStyleSpec.hairOutlineAlpha <= 0.15) return;
    ctx.save();
    ctx.strokeStyle = rearStyleSpec.hairOutlineColor(colors.hairHex);
    ctx.globalAlpha = rearStyleSpec.hairOutlineAlpha;
    ctx.lineWidth = Math.max(0.85, rearStyleSpec.hairOutlineWidth * widthMult);
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  };

  const fillFullRearOcciput = (alpha = 1, widthMult = 0.51) => {
    const occGrad = ctx.createLinearGradient(cx, crownY, cx, cy + fHeadH * 0.4);
    occGrad.addColorStop(0, shadeHexColor(colors.hairHex, 12));
    occGrad.addColorStop(0.55, colors.hairHex);
    occGrad.addColorStop(1, shadeHexColor(colors.hairHex, -22));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = occGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy - fHeadH * 0.04, fHeadW * widthMult, fHeadH * 0.445, 0, 0, Math.PI * 2);
    ctx.fill();
    strokeRearHair(0.92);
    ctx.restore();
  };

  if (hs === 'Buzzcut / Shaved' || hs === '360 Waves / Low Taper' || hs === 'ZEPETO Soft Down-Perm Crop') {
    fillFullRearOcciput(hs === '360 Waves / Low Taper' ? 0.94 : hs === 'ZEPETO Soft Down-Perm Crop' ? 0.98 : 0.86, 0.495);
    if (hs === 'ZEPETO Soft Down-Perm Crop') {
      // Neat tapered Korean down-perm nape silhouette
      drawHairStrandFlow(ctx, colors.hairHex, [
        { x1: cx - fHeadW * 0.2, y1: crownY + fHeadH * 0.14, cx: cx - fHeadW * 0.16, cy: cy + fHeadH * 0.15, x2: cx - fHeadW * 0.12, y2: cy + fHeadH * 0.36, light: true },
        { x1: cx, y1: crownY + fHeadH * 0.12, cx, cy: cy + fHeadH * 0.16, x2: cx, y2: cy + fHeadH * 0.38, light: false },
        { x1: cx + fHeadW * 0.2, y1: crownY + fHeadH * 0.14, cx: cx + fHeadW * 0.16, cy: cy + fHeadH * 0.15, x2: cx + fHeadW * 0.12, y2: cy + fHeadH * 0.36, light: true },
      ]);
    }
  } else if (hs === 'Flat Top Hi-Top Fade') {
    const fadeH = fHeadH * 0.22 * volFactor;
    fillFullRearOcciput(0.9, 0.495);
    const flatGrad = ctx.createLinearGradient(cx, topY - fadeH, cx, cy - fHeadH * 0.08);
    flatGrad.addColorStop(0, shadeHexColor(colors.hairHex, 10));
    flatGrad.addColorStop(1, shadeHexColor(colors.hairHex, -18));
    ctx.fillStyle = flatGrad;
    ctx.beginPath();
    ctx.roundRect(cx - fHeadW * 0.48, topY - fadeH, fHeadW * 0.96, fadeH + fHeadH * 0.26, 10);
    ctx.fill();
    strokeRearHair(0.95);
  } else if (hs === 'Man Bun / Top Knot Undercut') {
    fillFullRearOcciput(0.88, 0.495);
    const topGrad = ctx.createLinearGradient(cx, crownY, cx, cy);
    topGrad.addColorStop(0, shadeHexColor(colors.hairHex, 12));
    topGrad.addColorStop(1, shadeHexColor(colors.hairHex, -16));
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy - fHeadH * 0.14, fHeadW * 0.46, fHeadH * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    strokeRearHair(0.9);
    ctx.fillStyle = shadeHexColor(colors.hairHex, -10);
    ctx.beginPath();
    ctx.arc(cx, crownY + fHeadH * 0.04, fHeadW * 0.18, 0, Math.PI * 2);
    ctx.fill();
    strokeRearHair(0.85);
  } else if (hs === 'ZEPETO Wispy Messy Bun') {
    fillFullRearOcciput(0.98, 0.505);
    const bunX = cx;
    const bunY = crownY + fHeadH * 0.02;
    const bunR = fHeadW * 0.21 * volFactor;
    const bunGrad = ctx.createRadialGradient(bunX - bunR * 0.2, bunY - bunR * 0.2, 2, bunX, bunY, bunR);
    bunGrad.addColorStop(0, shadeHexColor(colors.hairHex, 14));
    bunGrad.addColorStop(1, shadeHexColor(colors.hairHex, -22));
    ctx.fillStyle = bunGrad;
    ctx.beginPath();
    ctx.arc(bunX, bunY, bunR, 0, Math.PI * 2);
    ctx.fill();
    strokeRearHair(0.9);

    const spikeAngles = [-2.55, -2.05, -1.5, -0.95, -0.42, 0.18];
    spikeAngles.forEach((ang, idx) => {
      const sx = bunX + Math.cos(ang) * bunR * 0.65;
      const sy = bunY + Math.sin(ang) * bunR * 0.65;
      const tipX = bunX + Math.cos(ang) * bunR * (1.34 + (idx % 2) * 0.18) + anim.hairSwayX * 0.25;
      const tipY = bunY + Math.sin(ang) * bunR * (1.34 + (idx % 2) * 0.18);
      ctx.fillStyle = shadeHexColor(colors.hairHex, idx % 2 === 0 ? 6 : -14);
      ctx.beginPath();
      ctx.moveTo(sx - Math.sin(ang) * bunR * 0.2, sy + Math.cos(ang) * bunR * 0.2);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(sx + Math.sin(ang) * bunR * 0.2, sy - Math.cos(ang) * bunR * 0.2);
      ctx.closePath();
      ctx.fill();
    });
    ctx.strokeStyle = shadeHexColor(appearance.topAccentColor || '#e11d48', -6);
    ctx.lineWidth = Math.max(2.2, fHeadW * 0.025);
    ctx.beginPath();
    ctx.ellipse(bunX, bunY + bunR * 0.72, bunR * 0.65, bunR * 0.22, 0, 0, Math.PI);
    ctx.stroke();
  } else if (hs === 'ZEPETO Fluffy Space Loops') {
    fillFullRearOcciput(1, 0.505);
    [-1, 1].forEach((dir) => {
      const bx = cx + dir * fHeadW * 0.36;
      const by = crownY + fHeadH * 0.05;
      const br = fHeadW * 0.175 * volFactor;
      const g = ctx.createRadialGradient(bx - br * 0.2, by - br * 0.2, 2, bx, by, br);
      g.addColorStop(0, shadeHexColor(colors.hairHex, 16));
      g.addColorStop(1, shadeHexColor(colors.hairHex, -24));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(bx, by, br * 0.92, br * 1.15, dir * 0.22, 0, Math.PI * 2);
      ctx.fill();
      strokeRearHair(0.88);
      ctx.fillStyle = shadeHexColor(colors.hairHex, -10);
      ctx.beginPath();
      ctx.moveTo(bx - dir * br * 0.18, by + br * 0.45);
      ctx.quadraticCurveTo(bx + dir * br * 0.62, by + br * 1.15, bx + dir * br * 0.92 + anim.hairSwayX * 0.35, by + br * 1.72);
      ctx.quadraticCurveTo(bx + dir * br * 0.18, by + br * 1.25, bx - dir * br * 0.32, by + br * 0.55);
      ctx.closePath();
      ctx.fill();
      drawHairRibbonBow(ctx, bx, by + br * 0.72, fHeadW * 0.11, colors.hairHex, appearance.topAccentColor || '#ec4899');
    });
  } else if (hs === 'Twin Afro Puffs') {
    fillFullRearOcciput(1, 0.51);
    [-1, 1].forEach((dir) => {
      drawCoilClusters(
        ctx,
        [
          { x: cx + dir * fHeadW * 0.42, y: topY - fHeadH * 0.02, r: fHeadW * 0.2 },
          { x: cx + dir * fHeadW * 0.48, y: topY + fHeadH * 0.06, r: fHeadW * 0.16 },
        ],
        colors.hairHex,
      );
    });
  } else {
    drawHairBack(ctx, cx, topY, botY, fHeadW * 1.04, fHeadH, colors.hairHex, appearance, anim.hairSwayX, traits.hairCurl, false, 'front', pitchShiftY, 0, style);
    fillFullRearOcciput(hs === 'Faux Hawk / Burst Fade' ? 0.88 : 1, Math.max(0.51, 0.505 * volFactor));
    if (hs === 'Faux Hawk / Burst Fade') {
      const ridgeGrad = ctx.createLinearGradient(cx, crownY, cx, cy + fHeadH * 0.36);
      ridgeGrad.addColorStop(0, shadeHexColor(colors.hairHex, 14));
      ridgeGrad.addColorStop(1, shadeHexColor(colors.hairHex, -18));
      ctx.fillStyle = ridgeGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy - fHeadH * 0.08, fHeadW * 0.24 * volFactor, fHeadH * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      strokeRearHair(0.9);
    }

    if (hs === 'Crown Milkmaid Braids') {
      drawChevronBraid(ctx, cx - fHeadW * 0.42, crownY + fHeadH * 0.12, cx, crownY + fHeadH * 0.06, fHeadW * 0.12, colors.hairHex, 5);
      drawChevronBraid(ctx, cx, crownY + fHeadH * 0.06, cx + fHeadW * 0.42, crownY + fHeadH * 0.12, fHeadW * 0.12, colors.hairHex, 5);
    } else if (hs === 'Fishtail Single Braid') {
      drawChevronBraid(ctx, cx, cy - fHeadH * 0.08, cx + anim.hairSwayX, botY + fHeadH * 0.25, fHeadW * 0.22, colors.hairHex, 10);
    } else if (hs === 'Sleek Low Ponytail') {
      const tailLen = fHeadH * (0.38 + (appearance.hairLength / 100) * 0.36);
      ctx.fillStyle = shadeHexColor(colors.hairHex, -10);
      ctx.beginPath();
      ctx.moveTo(cx - fHeadW * 0.12, cy + fHeadH * 0.18);
      ctx.quadraticCurveTo(cx + anim.hairSwayX * 0.7, cy + fHeadH * 0.24 + tailLen, cx + fHeadW * 0.12, cy + fHeadH * 0.18);
      ctx.closePath();
      ctx.fill();
      strokeRearHair(0.88);
    } else if (hs === 'Half-Up Claw Clip Twist') {
      ctx.fillStyle = shadeHexColor(colors.hairHex, -20);
      ctx.beginPath();
      ctx.ellipse(cx, cy - fHeadH * 0.08, fHeadW * 0.15, fHeadH * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (hs === 'ZEPETO Ribbon Half-Up Waves') {
      drawHairRibbonBow(ctx, cx, crownY + fHeadH * 0.26, fHeadW * 0.18, colors.hairHex, appearance.topAccentColor || '#e11d48');
    } else if (hs === 'ZEPETO Air-Bangs Wolf Cut' || hs === 'ZEPETO Messy Mullet Shag') {
      // Feathered rear mullet/wolf layered tips flaring outward around nape
      [-1, 1].forEach((dir) => {
        ctx.fillStyle = shadeHexColor(colors.hairHex, -12);
        ctx.beginPath();
        ctx.moveTo(cx + dir * fHeadW * 0.38, cy + fHeadH * 0.16);
        ctx.quadraticCurveTo(cx + dir * fHeadW * 0.62, cy + fHeadH * 0.32, cx + dir * fHeadW * 0.7 + anim.hairSwayX * 0.5, cy + fHeadH * 0.44);
        ctx.quadraticCurveTo(cx + dir * fHeadW * 0.44, cy + fHeadH * 0.38, cx + dir * fHeadW * 0.32, cy + fHeadH * 0.26);
        ctx.closePath();
        ctx.fill();
        strokeRearHair(0.85);
      });
    } else if (hs === 'ZEPETO Tassel Layered Bob') {
      // Clean horizontal tassel-notched bob rear finish
      ctx.strokeStyle = shadeHexColor(colors.hairHex, -32);
      ctx.lineWidth = Math.max(1.0, fHeadW * 0.012);
      for (let i = -3; i <= 3; i++) {
        const tx = cx + i * fHeadW * 0.12;
        ctx.beginPath();
        ctx.moveTo(tx, cy + fHeadH * 0.16);
        ctx.lineTo(tx + i * fHeadW * 0.012, cy + fHeadH * 0.39);
        ctx.stroke();
      }
    }

    drawHairStrandFlow(ctx, colors.hairHex, [
      { x1: cx - fHeadW * 0.25, y1: crownY + fHeadH * 0.1, cx: cx - fHeadW * 0.2, cy, x2: cx - fHeadW * 0.24, y2: cy + fHeadH * 0.25, light: true },
      { x1: cx, y1: crownY + fHeadH * 0.08, cx, cy, x2: cx, y2: cy + fHeadH * 0.28, light: false },
      { x1: cx + fHeadW * 0.25, y1: crownY + fHeadH * 0.1, cx: cx + fHeadW * 0.2, cy, x2: cx + fHeadW * 0.24, y2: cy + fHeadH * 0.25, light: true },
    ]);

    if ((style === 'zepeto' || style === 'manhwa' || style === 'manhua' || style === 'disney') && traits.hairCurl < 68) {
      drawStyleHairShine(
        ctx,
        cx,
        cy - fHeadH * 0.08,
        fHeadW * 0.44,
        fHeadH * 0.045,
        colors.hairHex,
        fHeadW,
        style === 'manhwa' || style === 'manhua' || style === 'disney' ? style : 'zepeto',
      );
    }
  }
  ctx.restore();
}

export const PortraitCanvas = forwardRef<PortraitCanvasHandle, PortraitCanvasProps>(
  function PortraitCanvas(
    {
      traits,
      appearance,
      colors,
      style,
      viewAngle,
      guides,
      customConfig,
      refPhotos = [],
      photoDisplayMode = 'side',
      photoOpacity = 85,
      animate = false,
      caption,
      compact = false,
      zepetoMapped = false,
      className = '',
    },
    ref,
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const loadedImgsRef = useRef<Record<string, HTMLImageElement>>({});

    useEffect(() => {
      refPhotos.forEach((p) => {
        if (!loadedImgsRef.current[p.id]) {
          const img = new Image();
          img.onload = () => {
            loadedImgsRef.current[p.id] = img;
          };
          img.src = p.dataUrl;
        }
      });
    }, [refPhotos]);

    const perf = resolvePerformanceProfile(customConfig.performanceMode ?? 'auto');

    const renderFrame = (canvas: HTMLCanvasElement, now: number, exportScale = 1) => {
      const parent = canvas.parentElement;
      const cssW = parent ? parent.clientWidth || 500 : 500;
      const cssH = parent ? parent.clientHeight || 420 : 420;
      const dpr = exportScale > 1 ? exportScale : Math.min(perf.maxDpr, window.devicePixelRatio || 1);

      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      const W = cssW;
      const H = cssH;

      const isPaper = customConfig.themeMode === 'paper';
      const isZepetoCompactBackdrop = compact && style === 'zepeto' && !isPaper;
      if (compact && perf.simplifyCardShadows) {
        ctx.fillStyle = isPaper
          ? '#f4efe4'
          : isZepetoCompactBackdrop
          ? '#f1eff6'
          : customConfig.themeMode === 'crimson'
          ? '#190b0d'
          : customConfig.themeMode === 'ochre'
          ? '#16130b'
          : '#140c0f';
        ctx.fillRect(0, 0, W, H);
      } else {
        const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.4, 24, W * 0.5, H * 0.5, W * 0.78);
        if (isPaper) {
          bgGrad.addColorStop(0, '#fcfaf5');
          bgGrad.addColorStop(0.6, '#f4efe4');
          bgGrad.addColorStop(1, '#e6e0d2');
        } else if (isZepetoCompactBackdrop) {
          bgGrad.addColorStop(0, '#f8f7fb');
          bgGrad.addColorStop(0.62, '#efedf4');
          bgGrad.addColorStop(1, '#e2e0ea');
        } else if (customConfig.themeMode === 'crimson') {
          bgGrad.addColorStop(0, '#36161b');
          bgGrad.addColorStop(0.55, '#190b0d');
          bgGrad.addColorStop(1, '#09090b');
        } else if (customConfig.themeMode === 'ochre') {
          bgGrad.addColorStop(0, '#2e2615');
          bgGrad.addColorStop(0.55, '#16130b');
          bgGrad.addColorStop(1, '#09090b');
        } else {
          bgGrad.addColorStop(0, '#2d181a');
          bgGrad.addColorStop(0.55, '#140c0f');
          bgGrad.addColorStop(1, '#09090b');
        }
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);
      }

      if (customConfig.gridVisible && (!compact || perf.allowGridInCompact)) {
        ctx.strokeStyle = isPaper || isZepetoCompactBackdrop ? 'rgba(17, 17, 19, 0.05)' : 'rgba(250, 204, 21, 0.055)';
        ctx.lineWidth = 1;
        for (let x = 0; x < W; x += 24) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
        }
        for (let y = 0; y < H; y += 24) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
      }

      const anim: AnimFrame = computeZepetoIdleAnim(now, animate && customConfig.liveAnimation);

      const guidePrimary =
        customConfig.guideLineColor === 'yellow'
          ? customConfig.secondaryColor
          : customConfig.accentColor;
      const guideSecondary =
        customConfig.guideLineColor === 'yellow'
          ? customConfig.accentColor
          : customConfig.secondaryColor;
      const guideOpacity = customConfig.guideOpacity / 100;

      const facialIdx = 72 + (100 - traits.facialWidth) * 0.28;
      const aspectFactor = 86 / facialIdx;
      const isDual = viewAngle === 'dual';
      const hasSidePhotos = refPhotos.length > 0 && photoDisplayMode === 'side';
      const hasCollage = hasSidePhotos && isDual;

      const unit = Math.min(W * (isDual || hasCollage ? 0.45 : 0.72), H * 0.71);
      const isCompactSingleBust = compact && !isDual && !hasSidePhotos;
      const headH = isCompactSingleBust ? Math.min(W * 0.62, H * 0.485) : unit * 0.66;
      const headW = headH * 0.72 * aspectFactor;
      const malarW = headW * (0.94 + (traits.cheekboneProminence - 50) * 0.0028);
      const jawW = headW * (0.66 + (traits.jawAngularity - 50) * 0.0035);
      const noseW = headW * (0.19 + (traits.nasalWidth - 50) * 0.0022);
      const eyeTilt = (traits.canthalTilt - 50) * 0.0035;

      const renderSinglePose = (angle: ViewAngle, posX: number, posY: number, scaleMult = 1.0) => {
        ctx.save();
        ctx.translate(posX + anim.headShiftX, posY + anim.headShiftY);
        ctx.rotate(anim.headTilt);

        const sW = headW * scaleMult;
        const sH = headH * scaleMult;
        const sM = malarW * scaleMult;
        const sJ = jawW * scaleMult;
        const sN = noseW * scaleMult;

        const poseArg: HeadPoseInput | undefined = zepetoMapped ? { zepetoMapped: true } : undefined;
        if (angle === 'threeQuarterRight') {
          ctx.scale(-1, 1);
          drawThreeQuarterHead(ctx, 0, 0, sW, sH, sM, sJ, sN, eyeTilt, traits, appearance, colors, style, guides, guidePrimary, guideSecondary, guideOpacity, anim, poseArg);
        } else if (angle === 'profile') {
          drawProfileHead(ctx, 0, 0, sW, sH, sM, sJ, sN, eyeTilt, traits, appearance, colors, style, guides, guidePrimary, guideSecondary, guideOpacity, anim, poseArg);
        } else if (angle === 'profileRight') {
          ctx.scale(-1, 1);
          drawProfileHead(ctx, 0, 0, sW, sH, sM, sJ, sN, eyeTilt, traits, appearance, colors, style, guides, guidePrimary, guideSecondary, guideOpacity, anim, poseArg);
        } else if (angle === 'threeQuarter') {
          drawThreeQuarterHead(ctx, 0, 0, sW, sH, sM, sJ, sN, eyeTilt, traits, appearance, colors, style, guides, guidePrimary, guideSecondary, guideOpacity, anim, poseArg);
        } else {
          drawFrontHead(ctx, 0, 0, sW, sH, sM, sJ, sN, eyeTilt, traits, appearance, colors, style, guides, guidePrimary, guideSecondary, guideOpacity, anim, poseArg);
        }
        ctx.restore();
      };

      if (hasSidePhotos) {
        const panelX = W * 0.04;
        const panelY = H * 0.1;
        const panelW = W * 0.45;
        const panelH = H * 0.76;
        const count = refPhotos.length;
        const cols = count === 1 ? 1 : 2;
        const rows = Math.ceil(count / cols);
        const gap = 6;
        const cellW = (panelW - gap * (cols - 1)) / cols;
        const cellH = (panelH - gap * (rows - 1)) / rows;

        refPhotos.forEach((item, idx) => {
          const img = loadedImgsRef.current[item.id];
          const c = idx % cols;
          const r = Math.floor(idx / cols);
          const bx = panelX + c * (cellW + gap);
          const by = panelY + r * (cellH + gap);

          ctx.save();
          ctx.fillStyle = '#121215';
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(bx, by, cellW, cellH, 10);
          ctx.fill();
          ctx.stroke();
          ctx.clip();
          if (img && img.complete) {
            ctx.globalAlpha = photoOpacity / 100;
            const scale = Math.max(cellW / img.width, cellH / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(img, bx + (cellW - dw) / 2, by + (cellH - dh) / 2, dw, dh);
          }
          ctx.restore();
        });

        renderSinglePose(viewAngle === 'dual' ? 'front' : viewAngle, W * 0.74, H * 0.375, 0.92);

        if (!compact) {
          ctx.fillStyle = customConfig.secondaryColor;
          ctx.font = '700 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`SOURCE PHOTOS (${refPhotos.length})`, panelX + panelW / 2, H - 14);
          ctx.fillText('BLENDED REALISTIC AVATAR', W * 0.74, H - 14);
        }
      } else if (isDual) {
        renderSinglePose('front', W * 0.28, H * 0.375, 1.0);
        renderSinglePose('threeQuarter', W * 0.72, H * 0.375, 1.0);

        if (refPhotos.length > 0 && photoDisplayMode === 'overlay') {
          const totalW = Math.max(1, refPhotos.reduce((a, b) => a + b.mixWeight, 0));
          refPhotos.forEach((item) => {
            const img = loadedImgsRef.current[item.id];
            if (!img || !img.complete) return;
            ctx.save();
            ctx.globalAlpha = (photoOpacity / 100) * 0.65 * (item.mixWeight / totalW);
            const scale = Math.min((W * 0.42) / img.width, (H * 0.75) / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(img, W * 0.28 - dw / 2, H * 0.375 - dh / 2, dw, dh);
            ctx.restore();
          });
        }

        if (!compact) {
          ctx.fillStyle = customConfig.secondaryColor;
          ctx.font = '700 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('FRONT PROPORTION VIEW', W * 0.28, H - 14);
          ctx.fillText('3/4 SCULPTURAL VIEW', W * 0.72, H - 14);
        }
      } else {
        if (refPhotos.length > 0 && photoDisplayMode === 'overlay') {
          const totalW = Math.max(1, refPhotos.reduce((a, b) => a + b.mixWeight, 0));
          refPhotos.forEach((item) => {
            const img = loadedImgsRef.current[item.id];
            if (!img || !img.complete) return;
            ctx.save();
            ctx.globalAlpha = (photoOpacity / 100) * 0.65 * (item.mixWeight / totalW);
            const scale = Math.min((W * 0.55) / img.width, (H * 0.85) / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
            ctx.restore();
          });
        }
        renderSinglePose(viewAngle, W * 0.5, isCompactSingleBust ? H * 0.415 : H * 0.375, 1.0);
      }

      if (caption && !compact) {
        ctx.fillStyle = isPaper ? 'rgba(17,17,19,0.72)' : 'rgba(250, 204, 21, 0.85)';
        ctx.font = '600 10px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(caption.slice(0, 72), 14, 20);
      }

      ctx.restore();
    };

    useImperativeHandle(ref, () => ({
      toDataURL: (mimeType = 'image/png', scale = 2) => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        renderFrame(canvas, performance.now(), scale);
        const out = canvas.toDataURL(mimeType, 0.94);
        renderFrame(canvas, performance.now(), 1);
        return out;
      },
    }));

    const renderFrameRef = useRef(renderFrame);
    renderFrameRef.current = renderFrame;
    const isVisibleRef = useRef(true);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      let rafId = 0;
      let disposed = false;
      let lastDrawAt = 0;
      const isAnimActive =
        animate &&
        customConfig.liveAnimation &&
        (!compact || perf.allowAtlasCardAnimation);
      const minFrameInterval = perf.targetFps >= 58 ? 0 : 1000 / perf.targetFps;

      const loop = (now: number) => {
        if (disposed) return;
        if (!lastDrawAt || minFrameInterval === 0 || now - lastDrawAt >= minFrameInterval) {
          lastDrawAt = now;
          renderFrameRef.current(canvas, now);
        }
        if (isAnimActive && isVisibleRef.current) {
          rafId = requestAnimationFrame(loop);
        }
      };

      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          const wasVisible = isVisibleRef.current;
          isVisibleRef.current = Boolean(entry?.isIntersecting);
          if (!wasVisible && isVisibleRef.current && isAnimActive) {
            cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(loop);
          }
        },
        { rootMargin: '120px' },
      );
      observer.observe(canvas);

      rafId = requestAnimationFrame(loop);

      const handleResize = () => {
        if (canvasRef.current) renderFrameRef.current(canvasRef.current, performance.now());
      };
      window.addEventListener('resize', handleResize);
      return () => {
        disposed = true;
        observer.disconnect();
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', handleResize);
      };
    }, [animate, customConfig.liveAnimation, compact, perf.allowAtlasCardAnimation, perf.targetFps, perf.maxDpr]);

    useEffect(() => {
      const isAnimActive =
        animate &&
        customConfig.liveAnimation &&
        (!compact || perf.allowAtlasCardAnimation);
      if (!isAnimActive && canvasRef.current) {
        renderFrameRef.current(canvasRef.current, performance.now());
      }
    });

    return <canvas ref={canvasRef} className={`w-full h-full block ${className}`} />;
  },
);
