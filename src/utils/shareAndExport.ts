import type { MorphoTraits } from '../types/phenopicky';

export type ExportImageFormat = 'image/png' | 'image/jpeg' | 'image/webp';

export interface ShareCardMetadata {
  title: string;
  mixtureSummary: string;
  breakdown: { name: string; pct: number; taxon?: string }[];
  palette: { skinHex: string; hairHex: string; eyeHex: string; lipHex: string };
  traits: MorphoTraits;
  subtitle?: string;
}

export async function dataUrlToFormatBlob(
  dataUrl: string,
  mimeType: ExportImageFormat = 'image/png',
  quality = 0.95,
): Promise<Blob> {
  if (dataUrl.startsWith(`data:${mimeType}`)) {
    const res = await fetch(dataUrl);
    return res.blob();
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width || 1000;
      c.height = img.height || 700;
      const ctx = c.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      if (mimeType === 'image/jpeg') {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, c.width, c.height);
      }
      ctx.drawImage(img, 0, 0);
      c.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Failed to encode image file'));
        },
        mimeType,
        quality,
      );
    };
    img.onerror = () => reject(new Error('Failed to load portrait for export'));
    img.src = dataUrl;
  });
}

export async function buildHighResPngBlob(
  dataUrl: string,
  minLongEdge = 2048,
): Promise<{ blob: Blob; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const srcW = img.naturalWidth || img.width || 1200;
      const srcH = img.naturalHeight || img.height || 900;
      const longEdge = Math.max(srcW, srcH);
      const scale = longEdge < minLongEdge ? minLongEdge / longEdge : 1;
      const targetW = Math.round(srcW * scale);
      const targetH = Math.round(srcH * scale);

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, targetW, targetH);

      canvas.toBlob(
        (blob) => {
          if (blob) resolve({ blob, width: targetW, height: targetH });
          else reject(new Error('Failed to encode high-resolution PNG'));
        },
        'image/png',
        1,
      );
    };
    img.onerror = () => reject(new Error('Failed to load portrait for high-resolution export'));
    img.src = dataUrl;
  });
}

export async function buildPhenoMixShareCardDataUrl(
  portraitDataUrl: string,
  meta: ShareCardMetadata,
  format: ExportImageFormat = 'image/png',
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const W = 1200;
      const H = 900;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(portraitDataUrl);
        return;
      }

      // Rich PhenoPicky black + red + yellow editorial background
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#09090b');
      bg.addColorStop(0.6, '#140c0e');
      bg.addColorStop(1, '#09090b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural grid
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.05)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // Top red/yellow bar
      const topBar = ctx.createLinearGradient(0, 0, W, 0);
      topBar.addColorStop(0, '#dc2626');
      topBar.addColorStop(0.55, '#eab308');
      topBar.addColorStop(1, '#dc2626');
      ctx.fillStyle = topBar;
      ctx.fillRect(0, 0, W, 8);

      // Header branding
      ctx.font = '800 32px sans-serif';
      ctx.fillStyle = '#ef4444';
      ctx.fillText('Pheno', 48, 66);
      const phenoW = ctx.measureText('Pheno').width;
      ctx.fillStyle = '#eab308';
      ctx.fillText('Picky', 48 + phenoW, 66);
      const pickyW = ctx.measureText('Picky').width;

      ctx.fillStyle = '#eab308';
      ctx.font = '700 18px sans-serif';
      ctx.fillText(' · PhenoMix Admixture Card', 56 + phenoW + pickyW, 64);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '600 16px monospace';
      ctx.fillText(meta.title.slice(0, 44), W - 48, 64);
      ctx.textAlign = 'left';

      // Portrait Frame (Left / Center top)
      const frameX = 48;
      const frameY = 96;
      const frameW = 730;
      const frameH = 540;
      ctx.fillStyle = '#121216';
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(frameX, frameY, frameW, frameH, 16);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(frameX + 2, frameY + 2, frameW - 4, frameH - 4, 14);
      ctx.clip();
      const scale = Math.min((frameW - 12) / img.width, (frameH - 12) / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(
        img,
        frameX + (frameW - dw) / 2,
        frameY + (frameH - dh) / 2,
        dw,
        dh,
      );
      ctx.restore();

      // Right Side: Ancestry Mixture Breakdown
      const sideX = 808;
      const sideW = 344;
      ctx.fillStyle = '#141418';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(sideX, frameY, sideW, frameH, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#eab308';
      ctx.font = '700 14px sans-serif';
      ctx.fillText('PHENOTYPE BLEND BREAKDOWN', sideX + 24, frameY + 40);

      let rowY = frameY + 78;
      meta.breakdown.slice(0, 5).forEach((item, idx) => {
        ctx.fillStyle = '#f5f5f4';
        ctx.font = '700 16px sans-serif';
        ctx.fillText(item.name.slice(0, 24), sideX + 24, rowY);

        ctx.textAlign = 'right';
        ctx.fillStyle = idx % 2 === 0 ? '#dc2626' : '#eab308';
        ctx.font = '700 16px monospace';
        ctx.fillText(`${item.pct}%`, sideX + sideW - 24, rowY);
        ctx.textAlign = 'left';

        if (item.taxon) {
          ctx.fillStyle = '#a1a1aa';
          ctx.font = '500 12px sans-serif';
          ctx.fillText(item.taxon, sideX + 24, rowY + 18);
        }

        // Progress bar
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.beginPath();
        ctx.roundRect(sideX + 24, rowY + 26, sideW - 48, 8, 4);
        ctx.fill();

        ctx.fillStyle = idx % 2 === 0 ? '#dc2626' : '#eab308';
        ctx.beginPath();
        ctx.roundRect(
          sideX + 24,
          rowY + 26,
          Math.max(10, ((sideW - 48) * item.pct) / 100),
          8,
          4,
        );
        ctx.fill();

        rowY += 68;
      });

      // Craniofacial Telemetry Indices inside right box
      const metricY = frameY + frameH - 122;
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.beginPath();
      ctx.moveTo(sideX + 24, metricY - 18);
      ctx.lineTo(sideX + sideW - 24, metricY - 18);
      ctx.stroke();

      const ciApprox = Math.round(70 + (meta.traits.cephalicIndex / 100) * 18);
      const facialClass =
        meta.traits.facialWidth >= 66
          ? 'Euryprosopic'
          : meta.traits.facialWidth <= 45
          ? 'Leptoprosopic'
          : 'Mesoprosopic';
      const nasalClass =
        meta.traits.nasalWidth >= 68
          ? 'Platyrrhine'
          : meta.traits.nasalWidth <= 44
          ? 'Leptorrhine'
          : 'Mesorrhine';

      ctx.fillStyle = '#a1a1aa';
      ctx.font = '600 12px monospace';
      ctx.fillText(`CRANIAL INDEX: ~${ciApprox}`, sideX + 24, metricY + 4);
      ctx.fillText(`FACIAL FORM: ${facialClass.toUpperCase()}`, sideX + 24, metricY + 28);
      ctx.fillText(`NASAL CLASS: ${nasalClass.toUpperCase()}`, sideX + 24, metricY + 52);
      ctx.fillText(
        `SKIN / HAIR / EYE / LIP PALETTE`,
        sideX + 24,
        metricY + 80,
      );

      // Palette Chips at bottom strip
      const botY = 666;
      const botH = 186;
      ctx.fillStyle = '#141418';
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.roundRect(48, botY, W - 96, botH, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f5f5f4';
      ctx.font = '700 22px sans-serif';
      ctx.fillText(meta.mixtureSummary.slice(0, 62), 76, botY + 48);

      ctx.fillStyle = '#a1a1aa';
      ctx.font = '500 15px sans-serif';
      ctx.fillText(
        meta.subtitle || 'Created in PhenoPicky · 228+ Global Human Phenotypes & ZEPETO 3D Customizer',
        76,
        botY + 78,
      );

      const swatches = [
        { label: 'Skin', hex: meta.palette.skinHex },
        { label: 'Hair', hex: meta.palette.hairHex },
        { label: 'Eyes', hex: meta.palette.eyeHex },
        { label: 'Lips', hex: meta.palette.lipHex },
      ];
      swatches.forEach((sw, i) => {
        const sx = 76 + i * 210;
        const sy = botY + 104;
        ctx.fillStyle = sw.hex;
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(sx, sy, 46, 46, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f5f5f4';
        ctx.font = '700 14px sans-serif';
        ctx.fillText(sw.label, sx + 58, sy + 20);
        ctx.fillStyle = '#a1a1aa';
        ctx.font = '600 13px monospace';
        ctx.fillText(sw.hex.toUpperCase(), sx + 58, sy + 40);
      });

      ctx.textAlign = 'right';
      ctx.fillStyle = '#eab308';
      ctx.font = '700 14px monospace';
      ctx.fillText('#PhenoPicky  #PhenoMix', W - 76, botY + 142);

      resolve(canvas.toDataURL(format, 0.95));
    };
    img.onerror = () => resolve(portraitDataUrl);
    img.src = portraitDataUrl;
  });
}

export async function saveImageToFile(
  dataUrl: string,
  baseFilename: string,
  format: ExportImageFormat = 'image/png',
): Promise<string> {
  const ext = format === 'image/jpeg' ? 'jpg' : format === 'image/webp' ? 'webp' : 'png';
  const safeBase = baseFilename.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '') || 'phenopicky-mix';
  const filename = `${safeBase}.${ext}`;
  const blob = await dataUrlToFormatBlob(dataUrl, format, 0.95);

  const picker = (
    window as unknown as {
      showSaveFilePicker?: (opts: unknown) => Promise<{
        createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }>;
      }>;
    }
  ).showSaveFilePicker;

  if (typeof picker === 'function') {
    try {
      const handle = await picker({
        suggestedName: filename,
        types: [
          {
            description: `${ext.toUpperCase()} Image`,
            accept: { [format]: [`.${ext}`] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return filename;
    } catch (err) {
      // User canceled picker -> fall back cleanly only if it wasn't an AbortError
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  return filename;
}

export async function saveHighResPngToFile(
  dataUrl: string,
  baseFilename: string,
  minLongEdge = 2048,
): Promise<{ filename: string; width: number; height: number }> {
  const safeBase =
    baseFilename
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'phenopicky-portrait';
  const filename = `${safeBase}.png`;
  const { blob, width, height } = await buildHighResPngBlob(dataUrl, minLongEdge);

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  return { filename, width, height };
}

export async function copyImageToClipboard(dataUrl: string): Promise<boolean> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') return false;
  try {
    const pngBlob = await dataUrlToFormatBlob(dataUrl, 'image/png', 1);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
    return true;
  } catch {
    return false;
  }
}

export interface SocialShareLink {
  id: string;
  label: string;
  href: string;
  hint: string;
}

export function buildSocialShareLinks(shareText: string, appUrl: string): SocialShareLink[] {
  const encodedText = encodeURIComponent(shareText);
  const encodedUrl = encodeURIComponent(appUrl);
  return [
    {
      id: 'x',
      label: 'X / Twitter',
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
      hint: 'Post PhenoMix recipe & link',
    },
    {
      id: 'facebook',
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
      hint: 'Share to Facebook feed',
    },
    {
      id: 'reddit',
      label: 'Reddit',
      href: `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedText}`,
      hint: 'Post to community subreddit',
    },
    {
      id: 'pinterest',
      label: 'Pinterest',
      href: `https://pinterest.com/pin/create/button/?url=${encodedUrl}&description=${encodedText}`,
      hint: 'Pin character reference',
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: `https://wa.me/?text=${encodeURIComponent(`${shareText} ${appUrl}`)}`,
      hint: 'Send directly to chats',
    },
    {
      id: 'telegram',
      label: 'Telegram',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
      hint: 'Share in Telegram',
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      hint: 'Share art & design post',
    },
  ];
}
