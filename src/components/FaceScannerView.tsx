import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Check,
  Download,
  Droplets,
  Globe,
  ImagePlus,
  Layers,
  Loader2,
  Palette,
  RefreshCw,
  RotateCcw,
  ScanFace,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { DEFAULT_POPE_LEO_PRESET, resolveCelebSessionData } from '../data/celebPresets';
import { DEFAULT_APPEARANCE, resolveAppearancePaletteWithZepeto } from '../data/palettes';
import { formatOfficialClassLabel } from '../data/officialClassification';
import { ALL_PHENOTYPES, matchPhenotypesFromTraits } from '../data/phenotypes';
import type {
  AnalysisResult,
  AvatarAppearance,
  CustomStudioConfig,
  MixtureEntry,
  MorphoTraits,
  ScannerLandmarks,
  UploadedPhoto,
} from '../types/phenopicky';
import {
  DEFAULT_SCANNER_LANDMARKS,
  POSE_PRESETS,
  describePose,
  detectFacePoseFromDataUrl,
  projectLandmarksForPose,
  type FacePose,
  type PosePresetKey,
} from '../utils/facePose';
import {
  buildAppearancePatchFromPalette,
  extractDominantPhotoPalette,
  type ExtractedPhotoPalette,
} from '../utils/photoColorExtractor';
import { NumericSlider } from './NumericSlider';
import {
  computeZepetoIdleAnim,
  drawFrontHead,
  drawProfileHead,
  drawRearHead,
  drawThreeQuarterHead,
} from './PortraitCanvas';

interface FaceScannerViewProps {
  photos: UploadedPhoto[];
  onPhotosChange: React.Dispatch<React.SetStateAction<UploadedPhoto[]>>;
  analysis: AnalysisResult | null;
  onAnalysisComplete: (result: AnalysisResult) => void;
  onApplyToMixture: (
    mixture: MixtureEntry[],
    traits: MorphoTraits,
    colors: { skinHex: string; hairHex: string; eyeHex: string },
    targetSection: 'mixer' | 'studio',
  ) => void;
  onSavePicture: (title: string, dataUrl: string, summary: string) => void;
  traits?: MorphoTraits;
  appearance?: AvatarAppearance;
  colors?: { skinHex: string; hairHex: string; eyeHex: string };
  onAppearanceChange?: (appearance: AvatarAppearance) => void;
  onColorsChange?: (colors: { skinHex: string; hairHex: string; eyeHex: string }) => void;
  defaultCelebName?: string | null;
  onRandomizeCeleb?: () => void;
  onResetDefaultCeleb?: () => void;
  customConfig: CustomStudioConfig;
}

const ANGLE_OPTIONS: UploadedPhoto['angle'][] = ['Front', '3/4 View', 'Side Profile', 'Natural'];

async function compressFileToDataUrl(file: File): Promise<{ dataUrl: string; mimeType: string }> {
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

export function FaceScannerView({
  photos,
  onPhotosChange,
  analysis,
  onAnalysisComplete,
  onApplyToMixture,
  onSavePicture,
  traits,
  appearance = DEFAULT_APPEARANCE,
  colors,
  onAppearanceChange,
  onColorsChange,
  defaultCelebName,
  onRandomizeCeleb,
  onResetDefaultCeleb,
  customConfig,
}: FaceScannerViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scannerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [cameraAngle, setCameraAngle] = useState<UploadedPhoto['angle']>('Front');
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);
  const [useSamplePortrait, setUseSamplePortrait] = useState(false);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  const [landmarks, setLandmarks] = useState<ScannerLandmarks>(DEFAULT_SCANNER_LANDMARKS);
  const [scannerPose, setScannerPose] = useState<FacePose>(POSE_PRESETS.front);
  const [liveAnim, setLiveAnim] = useState<boolean>(customConfig.liveAnimation);
  const [draggingNode, setDraggingNode] = useState<keyof ScannerLandmarks | null>(null);
  const [showMesh, setShowMesh] = useState(true);

  const [biometrics, setBiometrics] = useState<MorphoTraits>(() => {
    if (traits) return traits;
    return resolveCelebSessionData(DEFAULT_POPE_LEO_PRESET).traits;
  });

  useEffect(() => {
    if (traits) {
      setBiometrics(traits);
    }
  }, [traits]);

  const [webUrl, setWebUrl] = useState('');
  const [webLoading, setWebLoading] = useState(false);
  const [webError, setWebError] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [extractedPalette, setExtractedPalette] = useState<ExtractedPhotoPalette | null>(null);
  const [extractingPalette, setExtractingPalette] = useState(false);
  const [paletteStatus, setPaletteStatus] = useState<string | null>(null);

  const activePhoto = useMemo(() => {
    if (useSamplePortrait) return null;
    return photos.find((p) => p.id === activePhotoId) || photos[photos.length - 1] || null;
  }, [photos, activePhotoId, useSamplePortrait]);

  const targetPalettePhoto = useMemo(
    () => activePhoto || photos[photos.length - 1] || null,
    [activePhoto, photos],
  );

  const biometricMatches = useMemo(
    () => matchPhenotypesFromTraits(biometrics, 4),
    [biometrics],
  );

  // Refs synced for smooth animation loop without stale closures
  const landmarksRef = useRef(landmarks);
  landmarksRef.current = landmarks;
  const poseRef = useRef(scannerPose);
  poseRef.current = scannerPose;
  const biometricsRef = useRef(biometrics);
  biometricsRef.current = biometrics;
  const showMeshRef = useRef(showMesh);
  showMeshRef.current = showMesh;
  const draggingNodeRef = useRef(draggingNode);
  draggingNodeRef.current = draggingNode;
  const liveAnimRef = useRef(liveAnim);
  liveAnimRef.current = liveAnim;
  const activePhotoRef = useRef(activePhoto);
  activePhotoRef.current = activePhoto;
  const customConfigRef = useRef(customConfig);
  customConfigRef.current = customConfig;
  const appearanceRef = useRef(appearance);
  appearanceRef.current = appearance;
  const colorsRef = useRef(colors);
  colorsRef.current = colors;

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Load uploaded/captured photo into image ref when activePhoto changes
  useEffect(() => {
    if (!activePhoto?.dataUrl) {
      loadedImageRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      loadedImageRef.current = img;
    };
    img.src = activePhoto.dataUrl;
  }, [activePhoto?.dataUrl]);

  const runCanvasPaletteExtraction = async (
    photo: UploadedPhoto,
    useLandmarkGuided = false,
  ) => {
    setExtractingPalette(true);
    try {
      const result = await extractDominantPhotoPalette(photo.dataUrl, {
        landmarks: useLandmarkGuided ? landmarksRef.current : undefined,
        poseCenter: photo.detectedPose
          ? { cxNorm: photo.detectedPose.cxNorm, cyNorm: photo.detectedPose.cyNorm }
          : undefined,
      });
      setExtractedPalette(result);
      onPhotosChange((prev) =>
        prev.map((item) =>
          item.id === photo.id
            ? {
                ...item,
                extractedPalette: {
                  skin: result.skinHex,
                  hair: result.hairHex,
                  eye: result.eyeHex,
                },
              }
            : item,
        ),
      );
      if (useLandmarkGuided) {
        setPaletteStatus('Re-sampled skin, hair, and eye colors from current landmarks.');
      }
    } catch {
      setPaletteStatus('Could not extract colors from this image.');
    } finally {
      setExtractingPalette(false);
    }
  };

  // Automatically extract dominant skin/hair/eye palette when active uploaded photo changes
  useEffect(() => {
    if (!targetPalettePhoto?.dataUrl) {
      setExtractedPalette(null);
      return;
    }
    let cancelled = false;
    setExtractingPalette(true);
    extractDominantPhotoPalette(targetPalettePhoto.dataUrl, {
      poseCenter: targetPalettePhoto.detectedPose
        ? {
            cxNorm: targetPalettePhoto.detectedPose.cxNorm,
            cyNorm: targetPalettePhoto.detectedPose.cyNorm,
          }
        : undefined,
    })
      .then((result) => {
        if (cancelled) return;
        setExtractedPalette(result);
        onPhotosChange((prev) =>
          prev.map((item) =>
            item.id === targetPalettePhoto.id && !item.extractedPalette
              ? {
                  ...item,
                  extractedPalette: {
                    skin: result.skinHex,
                    hair: result.hairHex,
                    eye: result.eyeHex,
                  },
                }
              : item,
          ),
        );
      })
      .catch(() => {
        if (!cancelled) setPaletteStatus('Could not analyze photo colors.');
      })
      .finally(() => {
        if (!cancelled) setExtractingPalette(false);
      });
    return () => {
      cancelled = true;
    };
  }, [targetPalettePhoto?.id, targetPalettePhoto?.dataUrl]);

  const handleApplyExtractedPalette = (mode: 'presets' | 'exact') => {
    if (!extractedPalette) return;
    onColorsChange?.({
      skinHex: extractedPalette.skinHex,
      hairHex: extractedPalette.hairHex,
      eyeHex: extractedPalette.eyeHex,
    });
    const nextAppearance = buildAppearancePatchFromPalette(
      appearanceRef.current,
      extractedPalette,
      mode,
    );
    onAppearanceChange?.(nextAppearance);
    setPaletteStatus(
      mode === 'presets'
        ? `Applied to AvatarAppearance: MAC ${extractedPalette.skinDepth} (${extractedPalette.skinUndertone}), ${extractedPalette.hairPreset}, ${extractedPalette.eyePreset}.`
        : `Applied exact sampled hex colors (${extractedPalette.skinHex}, ${extractedPalette.hairHex}, ${extractedPalette.eyeHex}) to AvatarAppearance.`,
    );
  };

  const computeMetricsFromLandmarks = (lm: ScannerLandmarks, yawDeg = poseRef.current.yaw) => {
    const yawComp = Math.max(0.35, Math.abs(Math.cos((yawDeg * Math.PI) / 180)));
    const faceH = Math.max(0.15, lm.chin.y - lm.forehead.y);
    const malarW = Math.max(0.08, Math.abs(lm.rightCheek.x - lm.leftCheek.x) / yawComp);
    const jawW = Math.max(0.06, Math.abs(lm.rightJaw.x - lm.leftJaw.x) / yawComp);
    const noseW = Math.max(0.02, Math.abs(lm.noseRight.x - lm.noseLeft.x) / yawComp);
    const eyeMidY = (lm.leftEye.y + lm.rightEye.y) / 2;
    const noseBridgeH = Math.max(
      0.05,
      Math.hypot(lm.noseBase.x - lm.noseTop.x, lm.noseBase.y - lm.noseTop.y),
    );

    const facialRatio = faceH / malarW;
    const facialWidth = Math.min(95, Math.max(10, Math.round((1.95 - facialRatio) * 85)));
    const nasalWidth = Math.min(98, Math.max(15, Math.round((noseW / noseBridgeH) * 82)));
    const cheekboneProminence = Math.min(95, Math.max(20, Math.round((malarW - 0.14) * 310)));
    const jawAngularity = Math.min(95, Math.max(20, Math.round((jawW / malarW) * 78)));
    const canthalTilt = Math.min(90, Math.max(20, Math.round(52 + (0.417 - eyeMidY) * 140)));

    setBiometrics((prev) => ({
      ...prev,
      facialWidth,
      nasalWidth,
      cheekboneProminence,
      jawAngularity,
      canthalTilt,
    }));
  };

  const applyPoseAndProject = (nextPose: FacePose) => {
    setScannerPose(nextPose);
    poseRef.current = nextPose;
    const projected = projectLandmarksForPose(
      nextPose.yaw,
      nextPose.pitch,
      nextPose.roll,
      nextPose.cxNorm,
      nextPose.cyNorm,
    );
    setLandmarks(projected);
    landmarksRef.current = projected;
    computeMetricsFromLandmarks(projected, nextPose.yaw);
  };

  // Live animated canvas loop for lifelike sample portrait & interactive 12-node biometric mesh
  useEffect(() => {
    if (cameraActive) return;
    let rafId = 0;

    const renderScanner = (now: number) => {
      const canvas = scannerCanvasRef.current;
      if (!canvas) return;
      const parent = canvas.parentElement;
      const W = parent ? parent.clientWidth || 640 : 640;
      const H = parent ? parent.clientHeight || 480 : 480;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.42, 24, W * 0.5, H * 0.5, W * 0.72);
      bgGrad.addColorStop(0, '#2d181a');
      bgGrad.addColorStop(0.55, '#140c0f');
      bgGrad.addColorStop(1, '#09090b');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      const curPhoto = activePhotoRef.current;
      const img = loadedImageRef.current;
      const pose = poseRef.current;
      const curBio = biometricsRef.current;
      const cfg = customConfigRef.current;

      if (curPhoto && img && img.complete) {
        const scale = Math.min(W / img.width, H / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      } else {
        // Render animated lifelike ZEPETO face matching current biometrics & 3D pose
        const anim = computeZepetoIdleAnim(now, liveAnimRef.current);

        const unit = Math.min(W * 0.56, H * 0.72);
        const aspectFactor = 86 / (72 + (100 - curBio.facialWidth) * 0.28);
        const headH = unit * 0.74;
        const headW = headH * 0.72 * aspectFactor;
        const malarW = headW * (0.94 + (curBio.cheekboneProminence - 50) * 0.0028);
        const jawW = headW * (0.66 + (curBio.jawAngularity - 50) * 0.0035);
        const noseW = headW * (0.19 + (curBio.nasalWidth - 50) * 0.0022);
        const eyeTilt = (curBio.canthalTilt - 50) * 0.0035;

        const portraitCx = pose.cxNorm * W + anim.headShiftX;
        const portraitCy = pose.cyNorm * H + anim.headShiftY;
        const absYaw = Math.abs(pose.yaw);
        const isRear = absYaw >= 120;
        const isThreeQ = absYaw >= 20 && !isRear;
        const isProfile = absYaw >= 65 && !isRear;
        const curAppearance = appearanceRef.current;

        ctx.save();
        ctx.translate(portraitCx, portraitCy);
        ctx.rotate((pose.roll * Math.PI) / 180 + anim.headTilt);
        if (pose.yaw > 0 && isThreeQ) {
          ctx.scale(-1, 1);
        }

        const sGuides = {
          cranialSphere: false,
          thirdsAndFifths: false,
          calipers: false,
          landmarkPins: false,
          jawPlanes: false,
          subsurfacePlanes: true,
        };
        const curColors = colorsRef.current;
        const palette = resolveAppearancePaletteWithZepeto(
          {
            skinHex: curColors?.skinHex || pose.skinHex || '#edd0be',
            hairHex: curColors?.hairHex || '#cfd4da',
            eyeHex: curColors?.eyeHex || '#6c8798',
          },
          curAppearance,
          cfg.zepetoMode !== false,
        );
        const poseArg = { yaw: pose.yaw, pitch: pose.pitch, roll: pose.roll, zepetoMapped: cfg.zepetoMode !== false };

        if (isRear) {
          drawRearHead(
            ctx,
            0,
            0,
            headW,
            headH,
            malarW,
            jawW,
            noseW,
            curBio,
            curAppearance,
            palette,
            'zepeto',
            anim,
            poseArg,
          );
        } else if (isProfile) {
          drawProfileHead(
            ctx,
            0,
            0,
            headW,
            headH,
            malarW,
            jawW,
            noseW,
            eyeTilt,
            curBio,
            curAppearance,
            palette,
            'zepeto',
            sGuides,
            cfg.accentColor,
            cfg.secondaryColor,
            0.7,
            anim,
            poseArg,
          );
        } else if (isThreeQ) {
          drawThreeQuarterHead(
            ctx,
            0,
            0,
            headW,
            headH,
            malarW,
            jawW,
            noseW,
            eyeTilt,
            curBio,
            curAppearance,
            palette,
            'zepeto',
            sGuides,
            cfg.accentColor,
            cfg.secondaryColor,
            0.7,
            anim,
            poseArg,
          );
        } else {
          drawFrontHead(
            ctx,
            0,
            0,
            headW,
            headH,
            malarW,
            jawW,
            noseW,
            eyeTilt,
            curBio,
            curAppearance,
            palette,
            'zepeto',
            sGuides,
            cfg.accentColor,
            cfg.secondaryColor,
            0.7,
            anim,
            poseArg,
          );
        }
        ctx.restore();
      }

      // Dashed facial oval alignment guide matched to craniofacial head bounds
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1;
      const guideUnit = Math.min(W * 0.56, H * 0.72);
      const guideHeadH = guideUnit * 0.74;
      const guideHeadW = guideHeadH * 0.72;
      ctx.beginPath();
      ctx.ellipse(
        pose.cxNorm * W,
        pose.cyNorm * H,
        guideHeadW * 0.54,
        guideHeadH * 0.52,
        (pose.roll * Math.PI) / 180,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();

      // Top-left Pose & Telemetry HUD Pill
      ctx.save();
      const hudText = `YAW ${pose.yaw > 0 ? '+' : ''}${pose.yaw}° · PITCH ${pose.pitch > 0 ? '+' : ''}${pose.pitch}° · ROLL ${pose.roll}° · ${pose.label}`;
      ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
      const hudW = Math.min(W - 24, ctx.measureText(hudText).width + 20);
      ctx.fillStyle = 'rgba(9, 9, 11, 0.78)';
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(12, 12, hudW, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.textBaseline = 'middle';
      ctx.fillText(hudText, 22, 24);
      ctx.restore();

      if (showMeshRef.current) {
        const curLm = landmarksRef.current;
        const px = (k: keyof ScannerLandmarks) => ({
          x: curLm[k].x * W,
          y: curLm[k].y * H,
        });

        ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px('forehead').x, px('forehead').y);
        ctx.lineTo(px('rightCheek').x, px('rightCheek').y);
        ctx.lineTo(px('rightJaw').x, px('rightJaw').y);
        ctx.lineTo(px('chin').x, px('chin').y);
        ctx.lineTo(px('leftJaw').x, px('leftJaw').y);
        ctx.lineTo(px('leftCheek').x, px('leftCheek').y);
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(px('forehead').x, px('forehead').y);
        ctx.lineTo(px('chin').x, px('chin').y);
        ctx.moveTo(px('leftCheek').x, px('leftCheek').y);
        ctx.lineTo(px('rightCheek').x, px('rightCheek').y);
        ctx.moveTo(px('noseTop').x, px('noseTop').y);
        ctx.lineTo(px('noseBase').x, px('noseBase').y);
        ctx.moveTo(px('noseLeft').x, px('noseLeft').y);
        ctx.lineTo(px('noseRight').x, px('noseRight').y);
        ctx.stroke();
        ctx.setLineDash([]);

        (Object.keys(curLm) as (keyof ScannerLandmarks)[]).forEach((key) => {
          const pt = px(key);
          const isDragging = key === draggingNodeRef.current;
          ctx.fillStyle = isDragging ? cfg.accentColor : cfg.secondaryColor;
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isDragging ? 7.5 : 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      }

      ctx.restore();

      if (liveAnimRef.current && !curPhoto) {
        rafId = requestAnimationFrame(renderScanner);
      }
    };

    rafId = requestAnimationFrame(renderScanner);
    return () => cancelAnimationFrame(rafId);
  }, [cameraActive, activePhoto, landmarks, scannerPose, showMesh, draggingNode, liveAnim, biometrics, appearance]);

  const getPointerNormalized = (clientX: number, clientY: number) => {
    const canvas = scannerCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.min(0.95, Math.max(0.05, (clientX - rect.left) / rect.width)),
      y: Math.min(0.95, Math.max(0.05, (clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = getPointerNormalized(e.clientX, e.clientY);
    if (!pos) return;
    let closest: keyof ScannerLandmarks | null = null;
    let minDist = 0.06;
    (Object.keys(landmarks) as (keyof ScannerLandmarks)[]).forEach((k) => {
      const d = Math.hypot(landmarks[k].x - pos.x, landmarks[k].y - pos.y);
      if (d < minDist) {
        minDist = d;
        closest = k;
      }
    });
    if (closest) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraggingNode(closest);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingNode) return;
    const pos = getPointerNormalized(e.clientX, e.clientY);
    if (!pos) return;
    const updated: ScannerLandmarks = {
      ...landmarks,
      [draggingNode]: { ...landmarks[draggingNode], x: pos.x, y: pos.y },
    };
    setLandmarks(updated);
    computeMetricsFromLandmarks(updated);
  };

  const handlePointerUp = () => {
    if (draggingNode) setDraggingNode(null);
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async (mode: 'user' | 'environment' = facingMode) => {
    setCameraError(null);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 30);
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? `Camera unavailable: ${err.message}`
          : 'Unable to access camera. Check browser permissions.',
      );
    }
  };

  const captureFromCamera = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    if (photos.length >= 6) {
      setAnalyzeError('Maximum 6 photos per scan. Remove one to capture another.');
      return;
    }
    const canvas = document.createElement('canvas');
    const maxW = 960;
    const scale = Math.min(1, maxW / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const detected = await detectFacePoseFromDataUrl(dataUrl);
    const id = `cam-${Date.now()}`;
    onPhotosChange((prev) => [
      ...prev,
      {
        id,
        source: 'camera',
        angle: cameraAngle,
        dataUrl,
        mimeType: 'image/jpeg',
        label: `Scan (${cameraAngle})`,
        mixWeight: 50,
        detectedPose: {
          yaw: detected.yaw,
          pitch: detected.pitch,
          roll: detected.roll,
          cxNorm: detected.cxNorm,
          cyNorm: detected.cyNorm,
          label: detected.label,
        },
      },
    ]);
    setUseSamplePortrait(false);
    setActivePhotoId(id);
    applyPoseAndProject(detected);
    stopCamera();
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setAnalyzeError(null);
    const remainingSlots = Math.max(0, 6 - photos.length);
    const filesToProcess = Array.from(fileList).slice(0, remainingSlots);
    const added: UploadedPhoto[] = [];
    let lastPose: FacePose | null = null;

    for (const file of filesToProcess) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const { dataUrl, mimeType } = await compressFileToDataUrl(file);
        const detected = await detectFacePoseFromDataUrl(dataUrl);
        lastPose = detected;
        added.push({
          id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          source: 'file',
          angle: Math.abs(detected.yaw) >= 65 ? 'Side Profile' : Math.abs(detected.yaw) >= 20 ? '3/4 View' : 'Front',
          dataUrl,
          mimeType,
          label: file.name.slice(0, 22),
          mixWeight: 50,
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
        // skip
      }
    }
    if (added.length > 0) {
      onPhotosChange((prev) => [...prev, ...added]);
      setUseSamplePortrait(false);
      setActivePhotoId(added[added.length - 1].id);
      if (lastPose) applyPoseAndProject(lastPose);
      stopCamera();
    }
  };

  const handleImportWebUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webUrl.trim()) return;
    if (photos.length >= 6) {
      setWebError('Maximum 6 photos per scan. Remove one first.');
      return;
    }
    setWebLoading(true);
    setWebError(null);
    try {
      const res = await fetch('/api/fetch-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: webUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not import image from URL.');
      const detected = await detectFacePoseFromDataUrl(data.dataUrl);
      const id = `web-${Date.now()}`;
      onPhotosChange((prev) => [
        ...prev,
        {
          id,
          source: 'web',
          angle: Math.abs(detected.yaw) >= 65 ? 'Side Profile' : Math.abs(detected.yaw) >= 20 ? '3/4 View' : 'Front',
          dataUrl: data.dataUrl,
          mimeType: data.mimeType || 'image/jpeg',
          label: 'Web Import',
          mixWeight: 50,
          detectedPose: {
            yaw: detected.yaw,
            pitch: detected.pitch,
            roll: detected.roll,
            cxNorm: detected.cxNorm,
            cyNorm: detected.cyNorm,
            label: detected.label,
          },
        },
      ]);
      setUseSamplePortrait(false);
      setActivePhotoId(id);
      applyPoseAndProject(detected);
      setWebUrl('');
      stopCamera();
    } catch (err) {
      setWebError(err instanceof Error ? err.message : 'Failed to load web image.');
    } finally {
      setWebLoading(false);
    }
  };

  const runAiAnalysis = async () => {
    if (photos.length === 0) return;
    setAnalyzing(true);
    setAnalyzeError(null);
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
      if (!res.ok) throw new Error(data.error || 'Phenotype analysis failed.');
      const result = data as AnalysisResult;
      onAnalysisComplete(result);
      if (result.traits) setBiometrics(result.traits);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to complete analysis.');
    } finally {
      setAnalyzing(false);
    }
  };

  const saveScannerPicture = () => {
    const canvas = scannerCanvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    onSavePicture('PhenoPicky Landmark Scan', dataUrl, 'Biometric facial mesh & proportions');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `phenopicky-scan-${Date.now()}.png`;
    a.click();
  };

  const buildMixtureFromAnalysis = (res: AnalysisResult): MixtureEntry[] => {
    const validIds = new Set(ALL_PHENOTYPES.map((p) => p.id));
    const matches = res.detectedPhenotypes
      .filter((d) => validIds.has(d.phenotypeId) && d.confidencePct > 0)
      .slice(0, 5);
    if (matches.length === 0) return [{ phenotypeId: ALL_PHENOTYPES[0].id, weight: 100 }];
    const total = matches.reduce((s, m) => s + m.confidencePct, 0);
    return matches.map((m) => ({
      phenotypeId: m.phenotypeId,
      weight: Math.max(5, Math.round((m.confidencePct / total) * 100)),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-5">
        <div className="max-w-2xl space-y-1.5">
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Craniofacial Landmark Mesh · Camera &amp; Multi-Photo Scanner
            {defaultCelebName && !activePhoto ? ` · Default: ${defaultCelebName}` : ' · Global Taxonomy'}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-balance">
            Scan, drag facial nodes, or analyze multiple photos
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onResetDefaultCeleb && (
            <button
              type="button"
              onClick={() => {
                setUseSamplePortrait(true);
                setActivePhotoId(null);
                applyPoseAndProject(POSE_PRESETS.front);
                stopCamera();
                onResetDefaultCeleb();
              }}
              className="min-h-[42px] px-3.5 py-2 text-xs font-medium border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" style={{ color: 'var(--pp-accent)' }} />
              <span>Pope Leo XIV (Default)</span>
            </button>
          )}
          {onRandomizeCeleb && (
            <button
              type="button"
              onClick={() => {
                setUseSamplePortrait(true);
                setActivePhotoId(null);
                applyPoseAndProject(POSE_PRESETS.front);
                stopCamera();
                onRandomizeCeleb();
              }}
              className="min-h-[42px] px-3.5 py-2 text-xs font-medium border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <Shuffle className="w-3.5 h-3.5" style={{ color: 'var(--pp-secondary)' }} />
              <span>Random Celeb</span>
            </button>
          )}
          <button
            type="button"
            onClick={saveScannerPicture}
            className="min-h-[42px] px-4 py-2 text-xs font-semibold text-black flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'var(--pp-secondary)', borderRadius: 'var(--pp-radius)' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save Scan PNG</span>
          </button>
          {photos.length > 0 && (
            <button
              type="button"
              disabled={analyzing}
              onClick={runAiAnalysis}
              className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white flex items-center gap-2 disabled:opacity-60 cursor-pointer"
              style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing {photos.length} Photo{photos.length > 1 ? 's' : ''}...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>AI Analyze {photos.length} Photo{photos.length > 1 ? 's' : ''}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Landmark Canvas & Inputs */}
        <div className="lg:col-span-7 space-y-4">
          <div
            className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] overflow-hidden"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <div className="px-4 py-3 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ScanFace className="w-4 h-4" style={{ color: 'var(--pp-accent)' }} />
                <span className="text-sm font-semibold">Interactive Landmark Canvas</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => (cameraActive ? stopCamera() : startCamera(facingMode))}
                  className="min-h-[36px] px-3 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
                >
                  {cameraActive ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
                  <span>{cameraActive ? 'Stop Cam' : 'Live Camera'}</span>
                </button>
                {cameraActive && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = facingMode === 'user' ? 'environment' : 'user';
                      setFacingMode(next);
                      startCamera(next);
                    }}
                    className="min-h-[36px] px-2.5 text-xs border border-black/15 dark:border-white/15 rounded-lg flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Flip</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLiveAnim((v) => !v)}
                  className="min-h-[36px] px-2.5 text-xs font-medium border border-black/15 dark:border-white/15 rounded-lg flex items-center gap-1 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                >
                  <span>Anim: {liveAnim ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUseSamplePortrait(true);
                    setActivePhotoId(null);
                    applyPoseAndProject(POSE_PRESETS.front);
                    stopCamera();
                  }}
                  className="min-h-[36px] px-2.5 text-xs border border-black/15 dark:border-white/15 rounded-lg flex items-center gap-1 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                >
                  <span>Live 3D Sample</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    applyPoseAndProject(POSE_PRESETS.front);
                  }}
                  className="min-h-[36px] px-2.5 text-xs border border-black/15 dark:border-white/15 rounded-lg flex items-center gap-1 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Nodes</span>
                </button>
              </div>
            </div>

            <div className="relative aspect-[4/3] bg-black overflow-hidden">
              {cameraActive ? (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
                  />
                  <div className="absolute bottom-3 inset-x-0 flex justify-center gap-2 px-4">
                    <select
                      aria-label="Capture angle"
                      value={cameraAngle}
                      onChange={(e) => setCameraAngle(e.target.value as UploadedPhoto['angle'])}
                      className="px-3 py-2 text-xs bg-black/80 text-white border border-white/20 rounded-full"
                    >
                      {ANGLE_OPTIONS.map((a) => (
                        <option key={a} value={a}>{a}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={captureFromCamera}
                      className="px-5 py-2 rounded-full text-black font-bold text-xs shadow-xl cursor-pointer"
                      style={{ backgroundColor: 'var(--pp-secondary)' }}
                    >
                      Capture &amp; Map Nodes
                    </button>
                  </div>
                </>
              ) : (
                <canvas
                  ref={scannerCanvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="w-full h-full block cursor-crosshair touch-none"
                />
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-neutral-500 dark:text-neutral-400">
                Drag any of the 12 yellow/red facial nodes on the canvas or adjust 3D pose below.
              </span>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showMesh}
                  onChange={(e) => setShowMesh(e.target.checked)}
                  className="accent-yellow-500"
                />
                <span>Show Biometric Mesh (12 Nodes)</span>
              </label>
            </div>
            {cameraError && <p className="px-4 pb-3 text-xs text-red-500">{cameraError}</p>}

            {/* 3D Face Position & Pose Calibration Panel */}
            <div className="px-4 py-3 border-t border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">3D Face Position &amp; Pose Calibration</span>
                  <span className="font-mono-num text-[11px]" style={{ color: 'var(--pp-secondary)' }}>
                    {scannerPose.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (activePhoto?.dataUrl) {
                      const detected = await detectFacePoseFromDataUrl(activePhoto.dataUrl);
                      applyPoseAndProject(detected);
                    } else {
                      applyPoseAndProject(POSE_PRESETS.front);
                    }
                  }}
                  className="px-2.5 py-1 text-[11px] font-semibold border border-black/15 dark:border-white/15 hover:border-yellow-500 cursor-pointer"
                  style={{ borderRadius: 'var(--pp-radius)' }}
                >
                  Auto-Detect Pose
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: 'front', label: 'Front' },
                    { key: '3q_left', label: '3/4 Left' },
                    { key: '3q_right', label: '3/4 Right' },
                    { key: 'profile_left', label: 'Profile L' },
                    { key: 'profile_right', label: 'Profile R' },
                  ] as { key: PosePresetKey; label: string }[]
                ).map((preset) => {
                  const target = POSE_PRESETS[preset.key];
                  const active =
                    Math.abs(scannerPose.yaw - target.yaw) < 5 &&
                    Math.abs(scannerPose.pitch - target.pitch) < 5 &&
                    Math.abs(scannerPose.roll - target.roll) < 5;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() =>
                        applyPoseAndProject({
                          ...target,
                          skinHex: scannerPose.skinHex,
                        })
                      }
                      className={`px-2.5 py-1 text-[11px] font-medium border cursor-pointer ${
                        active
                          ? 'text-white border-transparent font-semibold'
                          : 'border-black/15 dark:border-white/15 text-neutral-600 dark:text-neutral-300'
                      }`}
                      style={{
                        backgroundColor: active ? 'var(--pp-accent)' : undefined,
                        borderRadius: 'var(--pp-radius)',
                      }}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <NumericSlider
                  label="Yaw (Turn L/R)"
                  value={scannerPose.yaw}
                  min={-180}
                  max={180}
                  suffix="°"
                  compact
                  onChange={(yaw) => {
                    applyPoseAndProject({
                      ...scannerPose,
                      yaw,
                      label: describePose(yaw, scannerPose.pitch, scannerPose.roll),
                    });
                  }}
                />
                <NumericSlider
                  label="Pitch (Tilt Up/Down)"
                  value={scannerPose.pitch}
                  min={-65}
                  max={65}
                  suffix="°"
                  yellow
                  compact
                  onChange={(pitch) => {
                    applyPoseAndProject({
                      ...scannerPose,
                      pitch,
                      label: describePose(scannerPose.yaw, pitch, scannerPose.roll),
                    });
                  }}
                />
                <NumericSlider
                  label="Roll (Head Tilt)"
                  value={scannerPose.roll}
                  min={-180}
                  max={180}
                  suffix="°"
                  compact
                  onChange={(roll) => {
                    applyPoseAndProject({
                      ...scannerPose,
                      roll,
                      label: describePose(scannerPose.yaw, scannerPose.pitch, roll),
                    });
                  }}
                />
              </div>
            </div>
          </div>

          {/* Multi-File Upload & Web URL Import */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingFile(false);
                handleFilesSelected(e.dataTransfer.files);
              }}
              className={`p-4 border border-dashed flex flex-col justify-between gap-3 ${
                isDraggingFile
                  ? 'border-yellow-500 bg-yellow-500/10'
                  : 'border-black/20 dark:border-white/20 bg-white dark:bg-[#131317]'
              }`}
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Upload className="w-4 h-4" style={{ color: 'var(--pp-secondary)' }} />
                  <span>Upload Photos from File (Multi-Angle)</span>
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Drop or select up to 6 portraits to inspect nodes &amp; run AI phenotype mixture.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] w-full px-3 text-xs font-semibold border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center gap-2 cursor-pointer"
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                <ImagePlus className="w-4 h-4" />
                <span>Choose Files</span>
              </button>
            </div>

            <form
              onSubmit={handleImportWebUrl}
              className="p-4 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] flex flex-col justify-between gap-3"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Globe className="w-4 h-4" style={{ color: 'var(--pp-accent)' }} />
                  <span>Import Portrait from Web URL</span>
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Safely load direct JPEG, PNG, or WebP portrait URLs via server proxy.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={webUrl}
                    onChange={(e) => setWebUrl(e.target.value)}
                    placeholder="https://example.com/portrait.jpg"
                    className="flex-1 min-w-0 min-h-[40px] px-3 text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 focus:outline-none focus:border-yellow-500"
                    style={{ borderRadius: 'var(--pp-radius)' }}
                  />
                  <button
                    type="submit"
                    disabled={webLoading || !webUrl.trim()}
                    className="min-h-[40px] px-3.5 text-xs font-semibold text-black disabled:opacity-50 cursor-pointer shrink-0"
                    style={{ backgroundColor: 'var(--pp-secondary)', borderRadius: 'var(--pp-radius)' }}
                  >
                    {webLoading ? '...' : 'Add'}
                  </button>
                </div>
                {webError && <p className="text-[11px] text-red-500">{webError}</p>}
              </div>
            </form>
          </div>

          {/* Photo Queue */}
          {photos.length > 0 && (
            <div
              className="p-4 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-3"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Queued Photos ({photos.length}/6) — Click one to place nodes</span>
                <button
                  type="button"
                  onClick={() => onPhotosChange([])}
                  className="text-neutral-500 hover:text-red-500 cursor-pointer"
                >
                  Clear All
                </button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {photos.map((photo) => {
                  const isSelected = activePhoto?.id === photo.id;
                  return (
                    <div
                      key={photo.id}
                      className={`border overflow-hidden ${
                        isSelected ? 'border-yellow-500 ring-1 ring-yellow-500' : 'border-black/10 dark:border-white/10'
                      }`}
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      <div className="relative aspect-square">
                        <button
                          type="button"
                          onClick={async () => {
                            setUseSamplePortrait(false);
                            setActivePhotoId(photo.id);
                            stopCamera();
                            if (photo.detectedPose) {
                              applyPoseAndProject({
                                ...POSE_PRESETS.front,
                                ...photo.detectedPose,
                              });
                            } else {
                              const detected = await detectFacePoseFromDataUrl(photo.dataUrl);
                              applyPoseAndProject(detected);
                            }
                          }}
                          className="w-full h-full block cursor-pointer"
                        >
                          <img
                            src={photo.dataUrl}
                            alt={photo.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onPhotosChange((prev) => prev.filter((item) => item.id !== photo.id))}
                          className="absolute top-1 right-1 w-6 h-6 rounded bg-black/75 text-white flex items-center justify-center hover:bg-red-600 cursor-pointer"
                          aria-label={`Remove ${photo.label}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      <select
                        aria-label="Photo angle"
                        value={photo.angle}
                        onChange={(e) => {
                          const nextAngle = e.target.value as UploadedPhoto['angle'];
                          onPhotosChange((prev) =>
                            prev.map((item) => (item.id === photo.id ? { ...item, angle: nextAngle } : item)),
                          );
                        }}
                        className="w-full text-[10px] px-1 py-1 bg-black/5 dark:bg-white/5"
                      >
                        {ANGLE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt} className="bg-white dark:bg-neutral-900">
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
              {analyzeError && <p className="text-xs text-red-500">{analyzeError}</p>}
            </div>
          )}
        </div>

        {/* Right: Extracted Photo Palette, Biometric Sliders, Live Matches & AI Determination */}
        <div className="lg:col-span-5 space-y-5">
          {/* Canvas-Extracted Photo Color Palette -> Apply to AvatarAppearance */}
          {targetPalettePhoto && (
            <div
              className="p-4 sm:p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-3.5"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Droplets className="w-4 h-4 shrink-0" style={{ color: 'var(--pp-secondary)' }} />
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold truncate">
                      Photo Color Palette (Canvas Analysis)
                    </h2>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                      Sampled from {targetPalettePhoto.label}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={extractingPalette}
                  onClick={() => runCanvasPaletteExtraction(targetPalettePhoto, Boolean(activePhoto))}
                  className="min-h-[34px] px-2.5 text-[11px] font-semibold border border-black/15 dark:border-white/15 hover:border-yellow-500 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  style={{ borderRadius: 'var(--pp-radius)' }}
                  title="Re-run canvas pixel analysis using current facial landmarks"
                >
                  {extractingPalette ? (
                    <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                  ) : (
                    <RefreshCw className="w-3 h-3 shrink-0" />
                  )}
                  <span>{activePhoto ? 'Sample from Nodes' : 'Re-Sample'}</span>
                </button>
              </div>

              {extractedPalette ? (
                <>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          key: 'skinHex',
                          label: 'Skin',
                          hex: extractedPalette.skinHex,
                          presetLabel: `MAC ${extractedPalette.skinDepth} · ${extractedPalette.skinUndertone}`,
                        },
                        {
                          key: 'hairHex',
                          label: 'Hair',
                          hex: extractedPalette.hairHex,
                          presetLabel: `${extractedPalette.hairPreset} · ${extractedPalette.hairUndertone}`,
                        },
                        {
                          key: 'eyeHex',
                          label: 'Eyes',
                          hex: extractedPalette.eyeHex,
                          presetLabel: `${extractedPalette.eyePreset} · ${extractedPalette.eyeUndertone}`,
                        },
                      ] as const
                    ).map((swatch) => (
                      <label
                        key={swatch.key}
                        className="p-2.5 border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] space-y-1.5 cursor-pointer block"
                        style={{ borderRadius: 'var(--pp-radius)' }}
                        title={`Click to fine-tune sampled ${swatch.label.toLowerCase()} color`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={swatch.hex}
                            onChange={(e) => {
                              const nextHex = e.target.value;
                              setExtractedPalette((prev) =>
                                prev ? { ...prev, [swatch.key]: nextHex } : prev,
                              );
                            }}
                            className="w-7 h-7 rounded bg-transparent border border-black/15 dark:border-white/20 cursor-pointer shrink-0 p-0"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-semibold block">{swatch.label}</span>
                            <span className="text-[10px] font-mono-num text-neutral-500 dark:text-neutral-400 uppercase block">
                              {swatch.hex}
                            </span>
                          </div>
                        </div>
                        <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                          {swatch.presetLabel}
                        </p>
                      </label>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleApplyExtractedPalette('presets')}
                      className="flex-1 min-h-[40px] px-3 text-xs font-semibold text-black flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                      style={{ backgroundColor: 'var(--pp-secondary)', borderRadius: 'var(--pp-radius)' }}
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>Apply to AvatarAppearance</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyExtractedPalette('exact')}
                      className="min-h-[40px] px-3 text-xs font-semibold border border-black/15 dark:border-white/15 hover:border-yellow-500 whitespace-nowrap shrink-0 cursor-pointer"
                      style={{ borderRadius: 'var(--pp-radius)' }}
                      title="Apply exact sampled RGB hex values directly without snapping to MAC/preset swatches"
                    >
                      Apply Exact Hex
                    </button>
                  </div>

                  {paletteStatus && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="px-3 py-2 border border-yellow-500/40 bg-yellow-500/10 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      <span className="font-medium text-neutral-900 dark:text-yellow-300">
                        {paletteStatus}
                      </span>
                      {!useSamplePortrait && (
                        <button
                          type="button"
                          onClick={() => {
                            setUseSamplePortrait(true);
                            stopCamera();
                          }}
                          className="font-semibold underline whitespace-nowrap shrink-0 cursor-pointer"
                          style={{ color: 'var(--pp-accent)' }}
                        >
                          Preview on 3D Avatar
                        </button>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {extractingPalette ? 'Analyzing skin, hair, and eye pixels...' : 'Ready to sample colors from uploaded photo.'}
                </p>
              )}
            </div>
          )}

          {/* Anthropometric Sliders */}
          <div
            className="p-4 sm:p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-3.5"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Anthropometric Proportions</h2>
              <button
                type="button"
                onClick={() =>
                  onApplyToMixture(
                    biometricMatches.slice(0, 2).map((m, idx) => ({
                      phenotypeId: m.profile.id,
                      weight: idx === 0 ? 65 : 35,
                    })),
                    biometrics,
                    {
                      skinHex: biometricMatches[0].profile.skinHex,
                      hairHex: biometricMatches[0].profile.hairHex,
                      eyeHex: biometricMatches[0].profile.eyeHex,
                    },
                    'studio',
                  )
                }
                className="px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
              >
                Send to Art Guide →
              </button>
            </div>

            {(
              [
                { key: 'facialWidth', label: 'Facial Breadth (Lepto → Eury)' },
                { key: 'nasalWidth', label: 'Nasal Alar Width (Lepto → Platy)' },
                { key: 'cheekboneProminence', label: 'Malar / Cheekbone Projection' },
                { key: 'jawAngularity', label: 'Gonial / Jaw Robustness' },
                { key: 'canthalTilt', label: 'Canthal / Orbital Tilt' },
              ] as const
            ).map((item) => (
              <NumericSlider
                key={item.key}
                label={item.label}
                value={biometrics[item.key]}
                min={0}
                max={100}
                compact
                onChange={(val) => setBiometrics((prev) => ({ ...prev, [item.key]: val }))}
              />
            ))}
          </div>

          {/* Instant Biometric Matches */}
          <div
            className="p-4 sm:p-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#131317] space-y-3"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Closest Global Matches (Live Nodes)</h2>
              <span className="text-[11px] text-neutral-500">All World Regions</span>
            </div>
            <div className="space-y-2">
              {biometricMatches.map(({ profile, score }, idx) => (
                <div
                  key={profile.id}
                  className={`p-3 border flex items-center justify-between gap-3 ${
                    idx === 0
                      ? 'border-yellow-500/70 bg-yellow-500/5'
                      : 'border-black/10 dark:border-white/10'
                  }`}
                  style={{ borderRadius: 'var(--pp-radius)' }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold truncate">{profile.name}</span>
                      <span className="text-xs font-mono-num font-bold" style={{ color: 'var(--pp-accent)' }}>
                        {score}%
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-500 truncate">
                      {formatOfficialClassLabel(profile)} · {profile.macroRegion} · {profile.subgroup}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onApplyToMixture(
                          [{ phenotypeId: profile.id, weight: 100 }],
                          profile.traits,
                          { skinHex: profile.skinHex, hairHex: profile.hairHex, eyeHex: profile.eyeHex },
                          'mixer',
                        )
                      }
                      className="px-2.5 py-1.5 text-[11px] font-medium border border-black/15 dark:border-white/15 hover:border-yellow-500 cursor-pointer"
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      Mix
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onApplyToMixture(
                          [{ phenotypeId: profile.id, weight: 100 }],
                          profile.traits,
                          { skinHex: profile.skinHex, hairHex: profile.hairHex, eyeHex: profile.eyeHex },
                          'studio',
                        )
                      }
                      className="px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
                    >
                      Draw
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Deep AI Photo Analysis Results */}
          {analysis && (
            <div
              className="p-4 sm:p-5 border border-red-600/40 bg-white dark:bg-[#131317] space-y-4"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-2">
                <h2 className="text-sm font-semibold">AI Multi-Photo Mixture Determination</h2>
                <span className="text-[11px] font-mono-num text-neutral-500">{analysis.faceShapeLabel}</span>
              </div>
              <div className="space-y-2.5">
                {analysis.detectedPhenotypes.map((match, idx) => (
                  <div key={`${match.phenotypeId}-${idx}`} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold">
                        {match.name} <span className="text-neutral-500 font-normal">· {match.region}</span>
                      </span>
                      <span className="font-mono-num font-bold" style={{ color: idx === 0 ? 'var(--pp-accent)' : 'var(--pp-secondary)' }}>
                        {Math.round(match.confidencePct)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-black/10 dark:bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full"
                        style={{
                          width: `${Math.min(100, Math.max(4, match.confidencePct))}%`,
                          backgroundColor: idx === 0 ? 'var(--pp-accent)' : 'var(--pp-secondary)',
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{match.visualCues}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                {analysis.artisticSummary}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onApplyToMixture(
                      buildMixtureFromAnalysis(analysis),
                      analysis.traits,
                      { skinHex: analysis.skinHex, hairHex: analysis.hairHex, eyeHex: analysis.eyeHex },
                      'mixer',
                    )
                  }
                  className="min-h-[40px] px-3 text-xs font-semibold border border-black/15 dark:border-white/15 flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ borderRadius: 'var(--pp-radius)' }}
                >
                  <Layers className="w-3.5 h-3.5" style={{ color: 'var(--pp-secondary)' }} />
                  <span>Edit in PhenoMix</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onApplyToMixture(
                      buildMixtureFromAnalysis(analysis),
                      analysis.traits,
                      { skinHex: analysis.skinHex, hairHex: analysis.hairHex, eyeHex: analysis.eyeHex },
                      'studio',
                    )
                  }
                  className="min-h-[40px] px-3 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>Open Art Studio</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
