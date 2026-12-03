import type { ScannerLandmarks } from '../types/phenopicky';

export interface FacePose {
  yaw: number;
  pitch: number;
  roll: number;
  cxNorm: number;
  cyNorm: number;
  skinHex: string;
  label: string;
}

export type PosePresetKey =
  | 'front'
  | '3q_left'
  | '3q_right'
  | 'profile_left'
  | 'profile_right';

export const POSE_PRESETS: Record<PosePresetKey, FacePose> = {
  front: {
    yaw: 0,
    pitch: 0,
    roll: 0,
    cxNorm: 0.5,
    cyNorm: 0.425,
    skinHex: '#b5815c',
    label: 'Front View',
  },
  '3q_left': {
    yaw: -35,
    pitch: 0,
    roll: 0,
    cxNorm: 0.5,
    cyNorm: 0.425,
    skinHex: '#b5815c',
    label: '3/4 Left Turn',
  },
  '3q_right': {
    yaw: 35,
    pitch: 0,
    roll: 0,
    cxNorm: 0.5,
    cyNorm: 0.425,
    skinHex: '#b5815c',
    label: '3/4 Right Turn',
  },
  profile_left: {
    yaw: -82,
    pitch: 0,
    roll: 0,
    cxNorm: 0.5,
    cyNorm: 0.425,
    skinHex: '#b5815c',
    label: 'Profile Left',
  },
  profile_right: {
    yaw: 82,
    pitch: 0,
    roll: 0,
    cxNorm: 0.5,
    cyNorm: 0.425,
    skinHex: '#b5815c',
    label: 'Profile Right',
  },
};

export const DEFAULT_SCANNER_LANDMARKS: ScannerLandmarks = {
  forehead: { x: 0.5, y: 0.236, label: 'Trichion' },
  chin: { x: 0.5, y: 0.692, label: 'Gnathion' },
  leftCheek: { x: 0.352, y: 0.436, label: 'L.Zygion' },
  rightCheek: { x: 0.648, y: 0.436, label: 'R.Zygion' },
  leftJaw: { x: 0.386, y: 0.562, label: 'L.Gonion' },
  rightJaw: { x: 0.614, y: 0.562, label: 'R.Gonion' },
  noseTop: { x: 0.5, y: 0.402, label: 'Nasion' },
  noseBase: { x: 0.5, y: 0.514, label: 'Subnasale' },
  noseLeft: { x: 0.468, y: 0.51, label: 'L.Ala' },
  noseRight: { x: 0.532, y: 0.51, label: 'R.Ala' },
  leftEye: { x: 0.432, y: 0.408, label: 'L.Eye' },
  rightEye: { x: 0.568, y: 0.408, label: 'R.Eye' },
};

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((n) => Math.min(255, Math.max(0, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
  );
}

export function describePose(yaw: number, pitch: number, roll: number): string {
  if (Math.abs(roll) > 135) return 'Inverted / Upside-Down';
  if (Math.abs(yaw) >= 120) return 'Rear / Back View';
  if (yaw <= -65) return 'Profile Left';
  if (yaw >= 65) return 'Profile Right';
  if (yaw <= -20) return '3/4 Left Turn';
  if (yaw >= 20) return '3/4 Right Turn';
  if (pitch <= -18) return 'High Angle / Downward';
  if (pitch >= 18) return 'Low Angle / Upward';
  return 'Front View';
}

export function detectFacePoseFromImage(img: HTMLImageElement): FacePose {
  try {
    const off = document.createElement('canvas');
    const size = 96;
    off.width = size;
    off.height = size;
    const ctx = off.getContext('2d');
    if (!ctx) {
      return POSE_PRESETS.front;
    }
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    let skinMass = 0;
    let weightedX = 0;
    let weightedY = 0;
    let leftSkin = 0;
    let rightSkin = 0;
    let topSkin = 0;
    let botSkin = 0;
    let darkTop = 0;
    let darkBot = 0;
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;

    for (let y = 8; y < size - 8; y++) {
      for (let x = 8; x < size - 8; x++) {
        const idx = (y * size + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        // Inclusive melanin-to-fair skin detection threshold
        const isSkin =
          r > 42 &&
          g > 24 &&
          b > 14 &&
          r >= g &&
          r > b &&
          r - Math.min(g, b) >= 8;
        if (isSkin) {
          skinMass++;
          weightedX += x;
          weightedY += y;
          sumR += r;
          sumG += g;
          sumB += b;
          if (x < size * 0.5) leftSkin++;
          else rightSkin++;
          if (y < size * 0.5) topSkin++;
          else botSkin++;
        } else if (lum < 75) {
          if (y < size * 0.38) darkTop++;
          if (y > size * 0.62) darkBot++;
        }
      }
    }

    const cx = skinMass > 30 ? weightedX / skinMass : size * 0.5;
    const cy = skinMass > 30 ? weightedY / skinMass : size * 0.5;
    const totalSide = Math.max(1, leftSkin + rightSkin);
    const sideBalance = (rightSkin - leftSkin) / totalSide;
    const vertBalance = (botSkin - topSkin) / totalSide;

    let yaw = Math.round(Math.max(-165, Math.min(165, sideBalance * 135)));
    if (skinMass < 45 && darkTop + darkBot > 600) {
      yaw = sideBalance >= 0 ? 155 : -155;
    }
    const pitch = Math.round(Math.max(-55, Math.min(55, vertBalance * 95)));
    const roll =
      darkBot > darkTop * 1.45 && skinMass > 40
        ? 180
        : Math.round(Math.max(-35, Math.min(35, ((cx - size * 0.5) / size) * 45)));

    const skinHex =
      skinMass > 20 ? rgbToHex(sumR / skinMass, sumG / skinMass, sumB / skinMass) : '#d6a37e';
    const label = describePose(yaw, pitch, roll);

    return {
      yaw,
      pitch,
      roll,
      cxNorm: cx / size,
      cyNorm: cy / size,
      skinHex,
      label,
    };
  } catch {
    return POSE_PRESETS.front;
  }
}

export async function detectFacePoseFromDataUrl(dataUrl: string): Promise<FacePose> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(detectFacePoseFromImage(img));
    img.onerror = () => resolve(POSE_PRESETS.front);
    img.src = dataUrl;
  });
}

export function projectLandmarksForPose(
  yaw: number,
  pitch: number,
  roll: number,
  cxNorm = 0.5,
  cyNorm = 0.425,
): ScannerLandmarks {
  const yawRad = (yaw * Math.PI) / 180;
  const pitchRad = (pitch * Math.PI) / 180;
  const rollRad = (roll * Math.PI) / 180;
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);
  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);

  const base3D: Record<keyof ScannerLandmarks, { coords: [number, number, number]; label: string }> = {
    forehead: { coords: [0.0, -0.189, 0.1], label: 'Trichion' },
    chin: { coords: [0.0, 0.267, 0.08], label: 'Gnathion' },
    leftCheek: { coords: [-0.148, 0.011, 0.04], label: 'L.Zygion' },
    rightCheek: { coords: [0.148, 0.011, 0.04], label: 'R.Zygion' },
    leftJaw: { coords: [-0.114, 0.137, 0.015], label: 'L.Gonion' },
    rightJaw: { coords: [0.114, 0.137, 0.015], label: 'R.Gonion' },
    noseTop: { coords: [0.0, -0.023, 0.145], label: 'Nasion' },
    noseBase: { coords: [0.0, 0.089, 0.165], label: 'Subnasale' },
    noseLeft: { coords: [-0.032, 0.085, 0.125], label: 'L.Ala' },
    noseRight: { coords: [0.032, 0.085, 0.125], label: 'R.Ala' },
    leftEye: { coords: [-0.068, -0.017, 0.11], label: 'L.Eye' },
    rightEye: { coords: [0.068, -0.017, 0.11], label: 'R.Eye' },
  };

  const centerX = Math.max(0.32, Math.min(0.68, cxNorm));
  const centerY = Math.max(0.3, Math.min(0.62, cyNorm));

  const out = {} as ScannerLandmarks;
  (Object.keys(base3D) as (keyof ScannerLandmarks)[]).forEach((key) => {
    const [x, y, z] = base3D[key].coords;
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;
    const y2 = y * cosP - z1 * sinP;
    const xr = x1 * cosR - y2 * sinR;
    const yr = x1 * sinR + y2 * cosR;
    out[key] = {
      x: Math.max(0.08, Math.min(0.92, centerX + xr)),
      y: Math.max(0.08, Math.min(0.92, centerY + yr)),
      label: base3D[key].label,
    };
  });

  return out;
}
