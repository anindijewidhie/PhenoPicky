import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FileText,
  Loader2,
  Share2,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  type ExportImageFormat,
  type ShareCardMetadata,
  buildPhenoMixShareCardDataUrl,
  buildSocialShareLinks,
  copyImageToClipboard,
  dataUrlToFormatBlob,
  saveImageToFile,
} from '../utils/shareAndExport';
import {
  type ReferenceReportInput,
  downloadReferenceReportJson,
  downloadReferenceReportPdf,
} from '../utils/referenceReportExport';

interface ShareExportModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  portraitDataUrl: string | null;
  cardMeta?: ShareCardMetadata | null;
  referenceReport?: ReferenceReportInput | null;
  onSavedToGallery?: (savedDataUrl: string, cardLabel: string) => void;
}

export function ShareExportModal({
  open,
  onClose,
  title,
  portraitDataUrl,
  cardMeta,
  referenceReport,
  onSavedToGallery,
}: ShareExportModalProps) {
  const [layoutMode, setLayoutMode] = useState<'card' | 'portrait'>(cardMeta ? 'card' : 'portrait');
  const [format, setFormat] = useState<ExportImageFormat>('image/png');
  const [previewUrl, setPreviewUrl] = useState<string | null>(portraitDataUrl);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedImg, setCopiedImg] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    if (!open || !portraitDataUrl) return;
    let active = true;
    const effectiveMode = cardMeta ? layoutMode : 'portrait';
    if (effectiveMode === 'card' && cardMeta) {
      buildPhenoMixShareCardDataUrl(portraitDataUrl, cardMeta, format).then((url) => {
        if (active) setPreviewUrl(url);
      });
    } else {
      setPreviewUrl(portraitDataUrl);
    }
    return () => {
      active = false;
    };
  }, [open, portraitDataUrl, cardMeta, layoutMode, format]);

  if (!open || !portraitDataUrl) return null;

  const activeImageUrl = previewUrl || portraitDataUrl;
  const shareCaption = cardMeta
    ? `${title} — ${cardMeta.mixtureSummary} · Built with PhenoPicky PhenoMix (228+ global human phenotypes & ZEPETO 3D studio) #PhenoPicky #PhenoMix`
    : `${title} — Created in PhenoPicky #PhenoPicky #PhenoMix`;
  const appUrl = typeof window !== 'undefined' ? window.location.origin : 'https://phenopicky.app';
  const socialLinks = buildSocialShareLinks(shareCaption, appUrl);

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3200);
  };

  const handleSaveFile = async () => {
    try {
      const filename = await saveImageToFile(activeImageUrl, title || 'phenomix-export', format);
      onSavedToGallery?.(
        activeImageUrl,
        layoutMode === 'card' && cardMeta ? `${title} (Share Card)` : title,
      );
      flashStatus(`Saved ${filename} to your device & Saved Pictures!`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      flashStatus('Could not save file. Try PNG format.');
    }
  };

  const handleCopyImage = async () => {
    const ok = await copyImageToClipboard(activeImageUrl);
    if (ok) {
      setCopiedImg(true);
      flashStatus('Image copied! Paste directly into Instagram, Discord, X, or Photoshop.');
      setTimeout(() => setCopiedImg(false), 2500);
    } else {
      flashStatus('Direct image clipboard requires HTTPS/desktop permissions; use Save to File instead.');
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(shareCaption);
      setCopiedText(true);
      flashStatus('PhenoMix caption copied to clipboard.');
      setTimeout(() => setCopiedText(false), 2500);
    } catch {
      flashStatus('Could not copy caption.');
    }
  };

  const handleNativeDeviceShare = async () => {
    if (typeof navigator === 'undefined' || !navigator.share) {
      flashStatus('System share sheet is unavailable in this browser; choose a platform link or Save to File.');
      return;
    }
    try {
      const ext = format === 'image/jpeg' ? 'jpg' : format === 'image/webp' ? 'webp' : 'png';
      const blob = await dataUrlToFormatBlob(activeImageUrl, format, 0.95);
      const file = new File([blob], `phenomix-${Date.now()}.${ext}`, { type: format });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `PhenoPicky · ${title}`,
          text: shareCaption,
          files: [file],
        });
      } else {
        await navigator.share({
          title: `PhenoPicky · ${title}`,
          text: shareCaption,
          url: appUrl,
        });
      }
      flashStatus('Shared via device share sheet!');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      flashStatus('Share cancelled or unsupported here — use platform buttons or Save to File.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
      <div
        className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-[#faf9f6] dark:bg-[#131317] text-neutral-900 dark:text-stone-100 border border-black/15 dark:border-white/15 overflow-hidden"
        style={{ borderRadius: 'var(--pp-radius)' }}
        role="dialog"
        aria-modal="true"
        aria-label="Save & Share PhenoMix Image"
      >
        <div className="px-5 py-3.5 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4" style={{ color: 'var(--pp-secondary)' }} />
            <h2 className="text-base font-bold">Save to File &amp; Social Media Share</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Close share dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {statusMsg && (
            <div
              className="px-3.5 py-2 text-xs font-semibold border border-yellow-500/60 bg-yellow-500/10 text-yellow-500"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              {statusMsg}
            </div>
          )}

          {/* Mode + Format Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {cardMeta && (
              <div className="flex items-center gap-1.5 bg-black/5 dark:bg-white/5 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setLayoutMode('card')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 cursor-pointer ${
                    layoutMode === 'card'
                      ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--pp-secondary)' }} />
                  <span>PhenoMix Heritage Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('portrait')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    layoutMode === 'portrait'
                      ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  Clean HD Portrait
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <span className="text-xs text-neutral-500 dark:text-neutral-400">File Format:</span>
              {(['image/png', 'image/jpeg', 'image/webp'] as ExportImageFormat[]).map((fmt) => {
                const label = fmt === 'image/png' ? 'PNG' : fmt === 'image/jpeg' ? 'JPEG' : 'WebP';
                const active = format === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`px-2.5 py-1 text-xs font-semibold border cursor-pointer ${
                      active
                        ? 'text-black border-transparent'
                        : 'border-black/15 dark:border-white/15 text-neutral-600 dark:text-neutral-300'
                    }`}
                    style={{
                      backgroundColor: active ? 'var(--pp-secondary)' : undefined,
                      borderRadius: 'var(--pp-radius)',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Export Preview */}
          <div
            className="border border-black/10 dark:border-white/10 bg-black overflow-hidden flex items-center justify-center max-h-[340px]"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <img
              src={activeImageUrl}
              alt={title}
              className="max-h-[336px] w-auto object-contain"
            />
          </div>

          {/* Primary File + Clipboard + Native Share Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={handleSaveFile}
              className="min-h-[44px] px-4 text-xs font-bold text-black flex items-center justify-center gap-2 cursor-pointer"
              style={{ backgroundColor: 'var(--pp-secondary)', borderRadius: 'var(--pp-radius)' }}
            >
              <Download className="w-4 h-4" />
              <span>Save {format.split('/')[1].toUpperCase()} File</span>
            </button>

            <button
              type="button"
              onClick={handleCopyImage}
              className="min-h-[44px] px-4 text-xs font-semibold border border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center gap-2 cursor-pointer"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              {copiedImg ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              <span>{copiedImg ? 'Image Copied!' : 'Copy Image to Paste'}</span>
            </button>

            <button
              type="button"
              onClick={handleNativeDeviceShare}
              className="min-h-[44px] px-4 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
              style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
            >
              <Smartphone className="w-4 h-4" />
              <span>Share Image to Apps</span>
            </button>
          </div>

          {referenceReport && (
            <div
              className="p-3 border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.03] flex flex-wrap items-center justify-between gap-2.5"
              style={{ borderRadius: 'var(--pp-radius)' }}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold">Professional Reference Report</p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Mixture breakdown, craniofacial indices, palette hex &amp; all 18 morphological traits
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={async () => {
                    if (exportingPdf) return;
                    setExportingPdf(true);
                    try {
                      const { filename } = await downloadReferenceReportPdf({
                        ...referenceReport,
                        portraitDataUrl: portraitDataUrl || referenceReport.portraitDataUrl,
                      });
                      flashStatus(`Downloaded ${filename}`);
                    } catch {
                      flashStatus('Could not generate PDF report.');
                    } finally {
                      setExportingPdf(false);
                    }
                  }}
                  className="min-h-[40px] px-3 text-xs font-semibold border border-black/15 dark:border-white/15 hover:border-yellow-500 bg-white dark:bg-[#19191f] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  style={{ borderRadius: 'var(--pp-radius)' }}
                >
                  {exportingPdf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--pp-accent)' }} />
                  )}
                  <span>{exportingPdf ? 'Generating...' : 'Download PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const { filename } = downloadReferenceReportJson(referenceReport);
                    flashStatus(`Downloaded ${filename}`);
                  }}
                  className="min-h-[40px] px-3 text-xs font-semibold border border-black/15 dark:border-white/15 hover:border-yellow-500 bg-white dark:bg-[#19191f] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  style={{ borderRadius: 'var(--pp-radius)' }}
                >
                  <FileJson className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--pp-secondary)' }} />
                  <span>Download JSON</span>
                </button>
              </div>
            </div>
          )}

          {/* Caption Preview + Copy */}
          <div
            className="p-3 border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 space-y-2"
            style={{ borderRadius: 'var(--pp-radius)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                Social Post Caption
              </span>
              <button
                type="button"
                onClick={handleCopyCaption}
                className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer hover:underline"
                style={{ color: 'var(--pp-secondary)' }}
              >
                {copiedText ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedText ? 'Copied' : 'Copy Caption'}</span>
              </button>
            </div>
            <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed select-all">
              {shareCaption}
            </p>
          </div>

          {/* Social Media Platform Links (Uses safe anchor links without window.open) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Post Directly to Social Platforms</span>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Tip: Save or Copy Image above to attach your PhenoMix portrait
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {socialLinks.map((platform) => (
                <a
                  key={platform.id}
                  href={platform.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-3 py-2 border border-black/15 dark:border-white/15 hover:border-yellow-500 bg-white dark:bg-[#19191f] flex items-center justify-between gap-2 text-xs font-semibold transition-colors"
                  style={{ borderRadius: 'var(--pp-radius)' }}
                  title={platform.hint}
                >
                  <span className="truncate">{platform.label}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-neutral-400" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
