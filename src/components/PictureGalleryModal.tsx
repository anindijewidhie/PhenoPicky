import React, { useEffect, useRef, useState } from 'react';
import { Check, Download, Images, Loader2, Share2, Trash2, X } from 'lucide-react';
import type { SavedPicture } from '../types/phenopicky';
import { saveHighResPngToFile } from '../utils/shareAndExport';
import { ShareExportModal } from './ShareExportModal';

interface PictureGalleryModalProps {
  open: boolean;
  pictures: SavedPicture[];
  onClose: () => void;
  onDelete: (id: string) => void;
}

export function PictureGalleryModal({
  open,
  pictures,
  onClose,
  onDelete,
}: PictureGalleryModalProps) {
  const [sharingPic, setSharingPic] = useState<SavedPicture | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadedId, setDownloadedId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  if (!open) return null;

  const handleDownloadPng = async (pic: SavedPicture) => {
    if (downloadingId) return;
    setDownloadingId(pic.id);
    try {
      const { filename, width, height } = await saveHighResPngToFile(pic.dataUrl, pic.title, 2048);
      setDownloadedId(pic.id);
      setStatusMessage(`Downloaded ${filename} (${width}×${height} PNG)`);
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = window.setTimeout(() => {
        setDownloadedId(null);
        setStatusMessage(null);
      }, 3200);
    } catch {
      setStatusMessage('Unable to export high-resolution PNG for this portrait.');
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = window.setTimeout(() => setStatusMessage(null), 3200);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
        <div
          className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-[#faf9f6] dark:bg-[#131317] text-neutral-900 dark:text-stone-100 border border-black/15 dark:border-white/15 overflow-hidden"
          style={{ borderRadius: 'var(--pp-radius)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Saved PhenoPicky Pictures"
        >
          <div className="px-5 py-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Images className="w-4 h-4 shrink-0" style={{ color: 'var(--pp-secondary)' }} />
              <h2 className="text-base font-bold truncate">
                Saved Character &amp; Reference Pictures ({pictures.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] shrink-0 flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-500"
              aria-label="Close picture gallery"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 overflow-y-auto flex-1 space-y-4">
            {statusMessage && (
              <div
                role="status"
                aria-live="polite"
                className="px-3.5 py-2 text-xs font-semibold border border-yellow-500/50 bg-yellow-500/10 text-neutral-900 dark:text-yellow-300 tabular-nums"
                style={{ borderRadius: 'var(--pp-radius)' }}
              >
                {statusMessage}
              </div>
            )}

            {pictures.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <p className="text-sm font-medium">No saved pictures yet.</p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Use "Save" or "Share" in the Face Scanner, PhenoMix, or Drawing Studio to store portraits here, download high-resolution PNG files, or post to social media.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {pictures.map((pic) => {
                  const isDownloading = downloadingId === pic.id;
                  const isDownloaded = downloadedId === pic.id;
                  return (
                    <div
                      key={pic.id}
                      className="border border-black/10 dark:border-white/10 bg-black/5 dark:bg-black/30 overflow-hidden flex flex-col"
                      style={{ borderRadius: 'var(--pp-radius)' }}
                    >
                      <div className="aspect-[16/11] bg-black overflow-hidden">
                        <img
                          src={pic.dataUrl}
                          alt={pic.title}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                        <div className="space-y-0.5">
                          <p className="text-xs font-semibold truncate">{pic.title}</p>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                            {pic.summary}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => handleDownloadPng(pic)}
                            disabled={Boolean(downloadingId)}
                            className="flex-1 min-h-[40px] px-3 text-xs font-semibold text-black flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-wait transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-500"
                            style={{ backgroundColor: 'var(--pp-secondary)', borderRadius: 'var(--pp-radius)' }}
                            aria-label={`Download ${pic.title} as high-resolution PNG`}
                            title="Download high-resolution PNG"
                          >
                            {isDownloading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                            ) : isDownloaded ? (
                              <Check className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Download className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{isDownloading ? 'Exporting' : isDownloaded ? 'Downloaded' : 'Download'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSharingPic(pic)}
                            className="min-h-[40px] px-3 text-xs font-semibold text-white flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
                            style={{ backgroundColor: 'var(--pp-accent)', borderRadius: 'var(--pp-radius)' }}
                            title="Share picture to social media or export format"
                          >
                            <Share2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Share</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(pic.id)}
                            className="min-h-[40px] min-w-[40px] shrink-0 flex items-center justify-center border border-black/15 dark:border-white/15 hover:text-red-500 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
                            style={{ borderRadius: 'var(--pp-radius)' }}
                            aria-label={`Delete ${pic.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <ShareExportModal
        open={Boolean(sharingPic)}
        onClose={() => setSharingPic(null)}
        title={sharingPic?.title || 'PhenoPicky Portrait'}
        portraitDataUrl={sharingPic?.dataUrl || null}
      />
    </>
  );
}

