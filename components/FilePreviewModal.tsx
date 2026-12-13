'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Loader2,
  QrCode,
  RotateCw,
  X,
} from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import {
  copyTextToClipboard,
  downloadDropFile,
  resolveDropBlob,
} from '@/lib/clipboard-actions';
import {
  formatBytes,
  formatRelativeTime,
  getDropPreviewKind,
  hasFileData,
} from '@/lib/drop-utils';
import type { DropItem } from '@/lib/types';

interface FilePreviewModalProps {
  item: DropItem | null;
  onClose: () => void;
  onOpenQr: (item: DropItem) => void;
}

type HtmlViewMode = 'preview' | 'code';

export function FilePreviewModal({ item, onClose, onOpenQr }: FilePreviewModalProps) {
  const [resolvedMedia, setResolvedMedia] = useState<{
    itemId: string;
    videoUrl?: string;
    htmlSource?: string;
    error?: string;
  } | null>(null);
  const [videoPlaybackError, setVideoPlaybackError] = useState<string | null>(null);
  const [htmlViewState, setHtmlViewState] = useState<{
    itemId: string;
    mode: HtmlViewMode;
  } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<{ itemId: string; text: string } | null>(null);
  const previewTabRef = useRef<HTMLButtonElement>(null);
  const codeTabRef = useRef<HTMLButtonElement>(null);

  const previewKind = item ? getDropPreviewKind(item) : null;
  const isOpen = Boolean(item && previewKind);

  const itemId = item?.id ?? null;
  const itemOwnerId = item?.ownerId ?? '';
  const itemType = item?.type ?? 'file';
  const itemContent = item?.content ?? '';
  const itemFileName = item?.fileName;
  const itemMimeType = item?.mimeType;
  const itemFileSize = item?.fileSize;
  const itemDownloadUrl = item?.downloadUrl;
  const itemChunkCount = item?.chunkCount;
  const itemIsLocalOnly = item?.isLocalOnly;
  const itemCreatedAtMs = item?.createdAtMs ?? 0;

  // Reset video playback error when the preview closes or switches to a new item
  useEffect(() => {
    return () => {
      setVideoPlaybackError(null);
    };
  }, [isOpen, itemId]);

  // Determine whether we need to fetch bytes asynchronously (cloud chunks or local file blob for HTML)
  const needsAsyncVideo = Boolean(
    itemId && previewKind === 'video' && !itemDownloadUrl && typeof itemChunkCount === 'number'
  );
  const needsAsyncHtml = Boolean(itemId && previewKind === 'html' && itemType === 'file');

  useEffect(() => {
    if (!itemId || (!needsAsyncVideo && !needsAsyncHtml)) return;
    let cancelled = false;
    let createdObjectUrl: string | null = null;

    const target: DropItem = {
      id: itemId,
      ownerId: itemOwnerId,
      type: itemType,
      content: itemContent,
      fileName: itemFileName,
      mimeType: itemMimeType,
      fileSize: itemFileSize,
      downloadUrl: itemDownloadUrl,
      chunkCount: itemChunkCount,
      isLocalOnly: itemIsLocalOnly,
      createdAtMs: itemCreatedAtMs,
    };

    resolveDropBlob(target)
      .then(async (blob) => {
        if (cancelled) return;
        if (needsAsyncVideo) {
          createdObjectUrl = URL.createObjectURL(blob);
          setResolvedMedia({ itemId, videoUrl: createdObjectUrl });
        } else {
          const text = await blob.text();
          if (cancelled) return;
          setResolvedMedia({ itemId, htmlSource: text });
        }
      })
      .catch(() => {
        if (cancelled) return;
        setResolvedMedia({
          itemId,
          error: 'Could not load file data. Try downloading it directly.',
        });
      });

    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        const revoked = createdObjectUrl;
        URL.revokeObjectURL(revoked);
        setResolvedMedia((prev) => (prev?.videoUrl === revoked ? null : prev));
      }
    };
  }, [
    itemId,
    itemOwnerId,
    itemType,
    itemContent,
    itemFileName,
    itemMimeType,
    itemFileSize,
    itemDownloadUrl,
    itemChunkCount,
    itemIsLocalOnly,
    itemCreatedAtMs,
    needsAsyncVideo,
    needsAsyncHtml,
  ]);

  const activeResolved = item && resolvedMedia?.itemId === item.id ? resolvedMedia : null;
  const videoSrc =
    item && previewKind === 'video'
      ? item.downloadUrl ?? activeResolved?.videoUrl
      : undefined;
  const htmlSource =
    item && previewKind === 'html'
      ? item.type === 'text'
        ? item.content
        : activeResolved?.htmlSource
      : undefined;

  const isLoading = Boolean(
    item &&
      ((needsAsyncVideo && !activeResolved) || (needsAsyncHtml && !activeResolved))
  );
  const loadError = activeResolved?.error ?? null;
  const hasPlaybackError = Boolean(item && videoPlaybackError === item.id);
  const htmlViewMode: HtmlViewMode =
    item && htmlViewState?.itemId === item.id ? htmlViewState.mode : 'preview';
  const activeCopyFeedback = item && copyFeedback === item.id;
  const activeDownloadError =
    item && downloadError && downloadError.itemId === item.id ? downloadError.text : null;

  async function handleCopyHtml() {
    if (!item || htmlSource === undefined) return;
    const ok = await copyTextToClipboard(htmlSource);
    if (ok) {
      setCopyFeedback(item.id);
      setTimeout(() => {
        setCopyFeedback((prev) => (prev === item.id ? null : prev));
      }, 1800);
    }
  }

  async function handleDownload() {
    if (!item) return;
    setDownloadError(null);
    try {
      if (item.type === 'file' && hasFileData(item)) {
        await downloadDropFile(item);
      } else if (previewKind === 'html' && htmlSource !== undefined) {
        const blob = new Blob([htmlSource], { type: 'text/html;charset=utf-8' });
        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = item.fileName || `relay-${item.id}.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      }
    } catch {
      setDownloadError({ itemId: item.id, text: 'Failed' });
      setTimeout(() => {
        setDownloadError((prev) => (prev?.itemId === item.id ? null : prev));
      }, 2400);
    }
  }

  function handleTabKeyDown(
    e: React.KeyboardEvent<HTMLButtonElement>,
    current: HtmlViewMode
  ) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    if (current === 'preview') {
      codeTabRef.current?.focus();
    } else {
      previewTabRef.current?.focus();
    }
  }

  const modalTitle =
    item?.fileName || (previewKind === 'video' ? 'Video' : 'HTML');

  return (
    <ModalDialog
      open={isOpen}
      onClose={onClose}
      ariaLabelledBy="file-preview-title"
      variant="fullscreen"
    >
      {item && previewKind && (
        <div
          className="h-dvh w-full flex flex-col bento-bg p-4 sm:p-6 text-ink"
          onClick={onClose}
        >
          {/* Floating Bento Header Toolbar */}
          <div
            className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 rounded-bento bento-card px-4 py-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <h2
                id="file-preview-title"
                className="font-display text-sm sm:text-base font-bold text-ink truncate"
              >
                {modalTitle}
              </h2>
              <p className="text-xs font-outlier text-muted tabular-nums mt-0.5 flex items-center gap-2.5">
                <span className="font-sans font-medium text-ink-2">{previewKind === 'video' ? 'Video' : 'HTML'}</span>
                {item.fileSize !== undefined && <span>· {formatBytes(item.fileSize)}</span>}
                <span>· {formatRelativeTime(item.createdAtMs)}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              {previewKind === 'html' && (
                <>
                  <div
                    role="tablist"
                    aria-label="HTML view mode"
                    className="inline-flex items-center rounded-tile bento-groove p-0.5"
                  >
                    <button
                      ref={previewTabRef}
                      type="button"
                      role="tab"
                      aria-selected={htmlViewMode === 'preview'}
                      tabIndex={htmlViewMode === 'preview' ? 0 : -1}
                      onClick={() => setHtmlViewState({ itemId: item.id, mode: 'preview' })}
                      onKeyDown={(e) => handleTabKeyDown(e, 'preview')}
                      className={`h-8 px-2.5 rounded-[9px] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                        htmlViewMode === 'preview'
                          ? 'bg-paper text-ink shadow-card border border-rule'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Preview</span>
                    </button>
                    <button
                      ref={codeTabRef}
                      type="button"
                      role="tab"
                      aria-selected={htmlViewMode === 'code'}
                      tabIndex={htmlViewMode === 'code' ? 0 : -1}
                      onClick={() => setHtmlViewState({ itemId: item.id, mode: 'code' })}
                      onKeyDown={(e) => handleTabKeyDown(e, 'code')}
                      className={`h-8 px-2.5 rounded-[9px] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                        htmlViewMode === 'code'
                          ? 'bg-paper text-ink shadow-card border border-rule'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Code</span>
                    </button>
                  </div>

                  {htmlViewMode === 'preview' && (
                    <button
                      type="button"
                      onClick={() => setReloadTick((t) => t + 1)}
                      aria-label="Reload HTML preview"
                      title="Reload"
                      className="h-9 w-9 rounded-input text-muted hover:text-ink hover:bg-paper-2 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                    >
                      <RotateCw className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}

                  {htmlSource !== undefined && (
                    <button
                      type="button"
                      onClick={handleCopyHtml}
                      className="bento-btn-secondary h-9 px-3 rounded-input text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {activeCopyFeedback ? (
                        <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span className={activeCopyFeedback ? 'text-success font-semibold' : ''}>
                        {activeCopyFeedback ? 'Copied' : 'Copy'}
                      </span>
                    </button>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={handleDownload}
                aria-label={activeDownloadError ? undefined : 'Download'}
                title={activeDownloadError ? undefined : 'Download'}
                className="bento-btn-primary h-9 px-3 rounded-input text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {activeDownloadError ? (
                  <AlertCircle className="w-3.5 h-3.5 text-error" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span className={activeDownloadError ? 'text-error' : 'hidden sm:inline'}>
                  {activeDownloadError || 'Download'}
                </span>
              </button>
              <span role="status" aria-atomic="true" className="sr-only">
                {activeDownloadError ?? ''}
              </span>

              <button
                type="button"
                onClick={() => onOpenQr(item)}
                aria-label="Show QR code"
                title="QR"
                className="h-9 w-9 rounded-input text-muted hover:text-ink hover:bg-paper-2 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview"
                title="Close"
                className="h-9 w-9 rounded-input text-muted hover:text-ink hover:bg-paper-2 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Main preview canvas */}
          <div className="flex-1 max-w-6xl w-full mx-auto flex items-center justify-center pt-4 min-h-0 overflow-hidden">
            {isLoading ? (
              <div
                className="flex flex-col items-center gap-3 text-muted"
                onClick={(e) => e.stopPropagation()}
              >
                <Loader2 className="w-5 h-5 motion-safe:animate-spin text-accent" aria-hidden="true" />
                <p className="text-xs">Loading file…</p>
              </div>
            ) : loadError ? (
              <div
                className="max-w-md rounded-bento bento-card p-6 text-center space-y-2.5"
                onClick={(e) => e.stopPropagation()}
              >
                <AlertCircle className="w-5 h-5 text-error mx-auto" aria-hidden="true" />
                <p className="text-sm text-ink">{loadError}</p>
              </div>
            ) : previewKind === 'video' ? (
              hasPlaybackError || !videoSrc ? (
                <div
                  className="max-w-md rounded-bento bento-card p-6 text-center space-y-2.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <AlertCircle className="w-5 h-5 text-error mx-auto" aria-hidden="true" />
                  <p className="text-sm text-ink">
                    This browser cannot decode this video format directly. Download the file to play it locally.
                  </p>
                </div>
              ) : (
                <video
                  key={videoSrc}
                  src={videoSrc}
                  controls
                  playsInline
                  preload="metadata"
                  width={1280}
                  height={720}
                  onError={() => setVideoPlaybackError(item.id)}
                  onClick={(e) => e.stopPropagation()}
                  className="max-h-full max-w-full w-auto h-auto rounded-bento border border-rule bg-paper-2 shadow-card"
                />
              )
            ) : htmlViewMode === 'code' ? (
              <div
                className="w-full h-full rounded-bento bento-card p-5 overflow-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <pre className="text-xs sm:text-[13px] font-outlier text-ink-2 whitespace-pre overflow-x-auto leading-relaxed">
                  <code>{htmlSource ?? ''}</code>
                </pre>
              </div>
            ) : (
              <iframe
                key={`${item.id}-${reloadTick}`}
                title={`Sandboxed HTML preview: ${modalTitle}`}
                srcDoc={htmlSource ?? ''}
                sandbox="allow-scripts allow-forms allow-modals"
                referrerPolicy="no-referrer"
                onClick={(e) => e.stopPropagation()}
                className="w-full h-full bg-sandbox-canvas rounded-bento border border-rule shadow-card"
              />
            )}
          </div>
        </div>
      )}
    </ModalDialog>
  );
}
