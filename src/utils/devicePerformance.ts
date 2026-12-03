import type { PerformanceMode } from '../types/phenopicky';

export type ResolvedPerformanceTier = 'lite' | 'balanced' | 'high';

export interface PerformanceProfile {
  mode: PerformanceMode;
  tier: ResolvedPerformanceTier;
  detectedTier: ResolvedPerformanceTier;
  label: string;
  maxDpr: number;
  targetFps: number;
  atlasBatchSize: number;
  allowAtlasCardAnimation: boolean;
  allowGridInCompact: boolean;
  simplifyCardShadows: boolean;
  reducedBlur: boolean;
  hardwareHint: string;
}

export function detectDeviceTier(): {
  tier: ResolvedPerformanceTier;
  hardwareHint: string;
} {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { tier: 'balanced', hardwareHint: 'Default environment' };
  }

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };

  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4;
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 4;
  const saveData = Boolean(nav.connection?.saveData);
  const slowNet = nav.connection?.effectiveType === '2g' || nav.connection?.effectiveType === 'slow-2g';
  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smallViewport = window.innerWidth > 0 && window.innerWidth < 640;

  const hintParts: string[] = [];
  if (typeof nav.hardwareConcurrency === 'number') hintParts.push(`${cores} cores`);
  if (typeof nav.deviceMemory === 'number') hintParts.push(`${mem}GB RAM`);
  if (saveData || slowNet) hintParts.push('Data Saver');
  if (reducedMotion) hintParts.push('Reduced Motion');

  const hardwareHint = hintParts.length > 0 ? hintParts.join(' · ') : 'Standard display';

  if (saveData || slowNet || reducedMotion || cores <= 2 || mem <= 2 || (smallViewport && cores <= 4 && mem <= 4)) {
    return { tier: 'lite', hardwareHint };
  }

  if (cores <= 4 || mem <= 4 || smallViewport) {
    return { tier: 'balanced', hardwareHint };
  }

  return { tier: 'high', hardwareHint };
}

export function resolvePerformanceProfile(
  mode: PerformanceMode = 'auto',
): PerformanceProfile {
  const detected = detectDeviceTier();
  const tier: ResolvedPerformanceTier = mode === 'auto' ? detected.tier : mode;

  if (tier === 'lite') {
    return {
      mode,
      tier,
      detectedTier: detected.tier,
      label: mode === 'auto' ? 'Auto (Lite / Low-Spec)' : 'Lite (Low-Spec)',
      maxDpr: 1,
      targetFps: 18,
      atlasBatchSize: 12,
      allowAtlasCardAnimation: false,
      allowGridInCompact: false,
      simplifyCardShadows: true,
      reducedBlur: true,
      hardwareHint: detected.hardwareHint,
    };
  }

  if (tier === 'balanced') {
    return {
      mode,
      tier,
      detectedTier: detected.tier,
      label: mode === 'auto' ? 'Auto (Balanced)' : 'Balanced',
      maxDpr: 1.5,
      targetFps: 30,
      atlasBatchSize: 24,
      allowAtlasCardAnimation: true,
      allowGridInCompact: true,
      simplifyCardShadows: false,
      reducedBlur: false,
      hardwareHint: detected.hardwareHint,
    };
  }

  return {
    mode,
    tier,
    detectedTier: detected.tier,
    label: mode === 'auto' ? 'Auto (High Quality)' : 'High Quality',
    maxDpr: 2,
    targetFps: 60,
    atlasBatchSize: 36,
    allowAtlasCardAnimation: true,
    allowGridInCompact: true,
    simplifyCardShadows: false,
    reducedBlur: false,
    hardwareHint: detected.hardwareHint,
  };
}
