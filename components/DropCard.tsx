'use client';

import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileCode,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Maximize2,
  Play,
  QrCode,
  Trash2,
} from 'lucide-react';
import { InlineVideoPlayer } from './InlineVideoPlayer';
import {
  copyImageToClipboard,
  copyTextToClipboard,
  downloadDropFile,
} from '@/lib/clipboard-actions';
import {
  formatBytes,
  formatFileTypeLabel,
  formatRelativeTime,
  getDropPreviewKind,
  hasFileData,
  isVideoFile,
  looksLikeCode,
  parseTextSegments,
} from '@/lib/drop-utils';
import type { DropItem } from '@/lib/types';
import { BENTO_SPRING, EASE_STREAM, RELAY_SEND } from '@/lib/relay-motion';

interface DropCardProps {
  ref?: React.Ref<HTMLElement>;
  item: DropItem;
  isJustRelayed?: boolean;
  /** performance.now() when the relay burst started. */
  relayStartedAt?: number;
  onDelete: (item: DropItem) => Promise<void>;
  onToggleCode: (item: DropItem, nextIsCode: boolean) => Promise<void>;
  onOpenQr: (item: DropItem) => void;
  onOpenImage: (item: DropItem) => void;
  onOpenPreview: (item: DropItem) => void;
}

function FileTypeIcon({ fileName, mimeType }: { fileName?: string; mimeType?: string }) {
  const lower = (fileName || '').toLowerCase();
  const mime = (mimeType || '').toLowerCase();
  if (isVideoFile(fileName, mimeType)) {
    return <FileVideo className="w-4 h-4" aria-hidden="true" />;
  }
  if (mime.includes('zip') || mime.includes('tar') || /\.(zip|rar|7z|tar|gz)$/.test(lower)) {
    return <FileArchive className="w-4 h-4" aria-hidden="true" />;
  }
  if (mime.includes('spreadsheet') || /\.(csv|xlsx|xls)$/.test(lower)) {
    return <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />;
  }
  if (
    mime.includes('json') ||
    mime.includes('javascript') ||
    mime.includes('html') ||
    /\.(ts|tsx|js|jsx|py|json|yml|yaml|sql|sh|html|htm|css|md)$/.test(lower)
  ) {
    return <FileCode className="w-4 h-4" aria-hidden="true" />;
  }
  return <FileText className="w-4 h-4" aria-hidden="true" />;
}

export function DropCard({
  ref,
  item,
  isJustRelayed = false,
  relayStartedAt = 0,
  onDelete,
  onToggleCode,
  onOpenQr,
  onOpenImage,
  onOpenPreview,
}: DropCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);
  const [downloadLabel, setDownloadLabel] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);
  const [videoPauseSignal, setVideoPauseSignal] = useState(0);
  const [mountedAt] = useState(() => performance.now());

  const isCode = item.isCode ?? looksLikeCode(item.content);
  const itemDescriptor = item.fileName || item.content.slice(0, 32) || item.id;
  const canDownload = hasFileData(item);
  const previewKind = getDropPreviewKind(item);
  const imageSrc = item.downloadUrl ?? item.previewDataUrl;
  const fileExt = item.type === 'file' ? formatFileTypeLabel(item.fileName, item.mimeType) : null;

  async function handleCopyText() {
    const ok = await copyTextToClipboard(item.content);
    if (ok) {
      setCopiedLabel('Copied');
      setTimeout(() => setCopiedLabel(null), 1600);
    }
  }

  async function handleCopyImage() {
    if (!canDownload) return;
    const result = await copyImageToClipboard(item);
    setCopiedLabel(result.message);
    setTimeout(() => setCopiedLabel(null), 1800);
  }

  async function handleDownload() {
    if (!canDownload || downloadLabel) return;
    setDownloadLabel('…');
    try {
      await downloadDropFile(item);
      setDownloadLabel(null);
    } catch {
      setDownloadLabel('Failed');
      setTimeout(() => setDownloadLabel(null), 2200);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await onDelete(item);
    } catch {
      setDeleting(false);
    }
  }

  const shouldAnimateCatch = isJustRelayed && !prefersReducedMotion;
  void mountedAt;
  void relayStartedAt;

  return (
    <motion.article
      ref={ref}
      layout="position"
      initial={
        shouldAnimateCatch
          ? { opacity: 0, y: -8, scale: 0.985 }
          : { opacity: 0, y: 6 }
      }
      animate={{ opacity: deleting ? 0.5 : 1, y: 0, scale: 1 }}
      exit={
        prefersReducedMotion
          ? { opacity: 0, transition: { duration: 0.16 } }
          : {
              opacity: 0,
              y: 8,
              scale: 0.975,
              transition: { duration: 0.2, ease: [0.7, 0, 0.84, 0] },
            }
      }
      transition={
        shouldAnimateCatch
          ? BENTO_SPRING
          : { duration: RELAY_SEND.enterDuration, ease: EASE_STREAM }
      }
      data-testid="drop-card"
      data-drop-type={item.type}
      className="relative group rounded-bento bento-card bento-card-interactive px-4 sm:px-5 py-4 space-y-3 origin-top"
    >
      {shouldAnimateCatch && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0] }}
          transition={{ duration: 0.75, times: [0, 0.2, 1], ease: 'easeOut' }}
          className="pointer-events-none absolute inset-0 rounded-bento ring-2 ring-accent/55"
        />
      )}

      {/* Bento Card Header: Type Pill + Metadata + Action Cluster */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-muted tabular-nums min-w-0 whitespace-nowrap">
          <span className="inline-flex items-center h-6 px-2.5 rounded-pill bg-paper-2 border border-rule text-[11px] font-semibold text-ink-2 capitalize">
            {item.type === 'text' && isCode ? 'Code' : fileExt || item.type}
          </span>
          {item.fileSize !== undefined && (
            <span className="font-outlier text-[11px] tabular-nums">{formatBytes(item.fileSize)}</span>
          )}
          <span className="text-[11px]">{formatRelativeTime(item.createdAtMs)}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {item.type === 'text' && (
            <>
              {previewKind === 'html' && (
                <button
                  type="button"
                  onClick={() => onOpenPreview(item)}
                  aria-label={`Preview HTML "${itemDescriptor}"`}
                  title="Preview HTML"
                  className="h-9 w-9 sm:h-8 sm:w-8 rounded-input text-muted hover:text-ink hover:bg-paper-2 active:scale-95 transition-all flex items-center justify-center cursor-pointer sm:opacity-75 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleCode(item, !isCode)}
                aria-pressed={isCode}
                aria-label={
                  isCode
                    ? `Switch "${itemDescriptor}" to plain text`
                    : `Switch "${itemDescriptor}" to code`
                }
                title={isCode ? 'Plain text' : 'Code format'}
                className={`h-9 w-9 sm:h-8 sm:w-8 rounded-input active:scale-95 transition-all flex items-center justify-center cursor-pointer ${
                  isCode
                    ? 'bg-accent/12 text-accent border border-accent/25'
                    : 'text-muted hover:text-ink hover:bg-paper-2 sm:opacity-75 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                }`}
              >
                <Code2 className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                aria-label={`Copy text "${itemDescriptor}"`}
                className="bento-btn-secondary h-9 sm:h-8 px-3 rounded-input text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {copiedLabel ? (
                  <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span className={copiedLabel ? 'text-success font-semibold' : ''}>
                  {copiedLabel || 'Copy'}
                </span>
              </button>
            </>
          )}

          {item.type === 'image' && canDownload && (
            <>
              <button
                type="button"
                onClick={handleCopyImage}
                aria-label={`Copy image "${itemDescriptor}"`}
                className="bento-btn-secondary h-9 sm:h-8 px-3 rounded-input text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {copiedLabel ? (
                  <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span className={copiedLabel ? 'text-success font-semibold' : ''}>
                  {copiedLabel || 'Copy'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownload}
                aria-label={`Download image "${itemDescriptor}"`}
                title="Download"
                className="h-9 w-9 sm:h-8 sm:w-8 rounded-input text-muted hover:text-ink hover:bg-paper-2 active:scale-95 transition-all flex items-center justify-center cursor-pointer sm:opacity-75 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          )}

          {item.type === 'file' && canDownload && (
            previewKind === 'video' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setVideoPauseSignal((n) => n + 1);
                    onOpenPreview(item);
                  }}
                  aria-label={`Open video "${itemDescriptor}" in theater view`}
                  title="Theater view"
                  className="h-9 w-9 sm:h-8 sm:w-8 rounded-input text-muted hover:text-ink hover:bg-paper-2 active:scale-95 transition-all flex items-center justify-center cursor-pointer sm:opacity-75 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                >
                  <Maximize2 className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  aria-label={
                    downloadLabel === 'Failed'
                      ? `Download failed for "${itemDescriptor}"`
                      : downloadLabel
                        ? `Downloading file "${itemDescriptor}"`
                        : `Download file "${itemDescriptor}"`
                  }
                  aria-busy={downloadLabel === '…' || undefined}
                  className="bento-btn-secondary h-9 sm:h-8 px-3 rounded-input text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className={downloadLabel === 'Failed' ? 'text-error' : ''}>
                    {downloadLabel || 'Download'}
                  </span>
                </button>
              </>
            ) : previewKind === 'html' ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenPreview(item)}
                  aria-label={`Preview HTML "${itemDescriptor}"`}
                  className="bento-btn-secondary h-9 sm:h-8 px-3 rounded-input text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Preview</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  aria-label={
                    downloadLabel === 'Failed'
                      ? `Download failed for "${itemDescriptor}"`
                      : downloadLabel
                        ? `Downloading file "${itemDescriptor}"`
                        : `Download file "${itemDescriptor}"`
                  }
                  aria-busy={downloadLabel === '…' || undefined}
                  title={
                    downloadLabel === 'Failed'
                      ? 'Download failed'
                      : downloadLabel
                        ? 'Downloading…'
                        : 'Download'
                  }
                  className={`h-9 sm:h-8 rounded-input active:scale-95 transition-all flex items-center justify-center cursor-pointer whitespace-nowrap ${
                    downloadLabel
                      ? `px-2.5 gap-1.5 text-xs font-medium bg-paper-2 ${
                          downloadLabel === 'Failed' ? 'text-error' : 'text-ink'
                        }`
                      : 'w-9 sm:w-8 text-muted hover:text-ink hover:bg-paper-2 sm:opacity-75 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                  }`}
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {downloadLabel && <span>{downloadLabel}</span>}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleDownload}
                aria-label={`Download file "${itemDescriptor}"`}
                className="bento-btn-secondary h-9 sm:h-8 px-3 rounded-input text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{downloadLabel || 'Download'}</span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => onOpenQr(item)}
            aria-label={`Show QR code for "${itemDescriptor}"`}
            title="QR"
            className="h-9 w-9 sm:h-8 sm:w-8 rounded-input text-muted hover:text-ink hover:bg-paper-2 active:scale-95 transition-all flex items-center justify-center cursor-pointer sm:opacity-75 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
          >
            <QrCode className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            aria-label={`Delete "${itemDescriptor}"`}
            title="Delete"
            className="h-9 w-9 sm:h-8 sm:w-8 rounded-input text-muted hover:text-error hover:bg-error/10 active:scale-95 disabled:opacity-40 transition-all flex items-center justify-center cursor-pointer sm:opacity-75 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Content Body */}
      {item.type === 'text' && (
        <div
          className={
            isCode
              ? 'bento-tile px-3.5 py-3 overflow-x-auto'
              : ''
          }
        >
          {isCode ? (
            <pre className="text-xs sm:text-[13px] font-outlier text-ink-2 whitespace-pre overflow-x-auto leading-relaxed">
              <code>{item.content}</code>
            </pre>
          ) : (
            <p className="text-[15px] text-ink whitespace-pre-wrap [overflow-wrap:anywhere] leading-[1.65] max-w-[68ch]">
              {parseTextSegments(item.content).map((seg, idx) =>
                seg.type === 'url' ? (
                  <a
                    key={idx}
                    href={seg.value}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-accent hover:opacity-80 underline underline-offset-4 decoration-accent/40 inline-flex items-baseline gap-1 [overflow-wrap:anywhere]"
                  >
                    <span>{seg.value}</span>
                    <ExternalLink className="w-3 h-3 inline shrink-0 self-center" aria-hidden="true" />
                  </a>
                ) : (
                  <React.Fragment key={idx}>{seg.value}</React.Fragment>
                )
              )}
            </p>
          )}
        </div>
      )}

      {item.type === 'image' && (
        <div className="space-y-2">
          {imageSrc && !imgBroken ? (
            <button
              type="button"
              onClick={() => onOpenImage(item)}
              aria-label={`View full size image "${item.fileName || 'Image'}"`}
              className="block max-w-full rounded-tile overflow-hidden border border-rule hover:border-rule-2 bg-paper-2 cursor-zoom-in transition-colors"
            >
              <img
                src={imageSrc}
                alt={item.fileName || 'Dropped image'}
                referrerPolicy="no-referrer"
                onError={() => setImgBroken(true)}
                className="block max-h-72 w-auto max-w-full object-contain"
              />
            </button>
          ) : (
            <div className="bento-tile px-4 py-8 flex flex-col items-center justify-center gap-2 text-muted">
              <FileImage className="w-5 h-5" aria-hidden="true" />
              <span className="text-xs">Preview unavailable</span>
            </div>
          )}

          {item.fileName && (
            <p className="text-xs font-outlier text-muted truncate">
              {item.fileName}
            </p>
          )}
        </div>
      )}

      {item.type === 'file' &&
        (previewKind === 'video' && canDownload ? (
          <div className="space-y-2">
            <InlineVideoPlayer item={item} pauseSignal={videoPauseSignal} />
            {item.fileName && (
              <p className="text-xs font-outlier text-muted truncate">
                {item.fileName}
              </p>
            )}
          </div>
        ) : previewKind === 'html' ? (
          <button
            type="button"
            onClick={() => onOpenPreview(item)}
            aria-label={`Preview HTML "${item.fileName || 'Untitled file'}"`}
            className="w-full bento-tile p-3 flex items-center gap-3.5 text-left hover:border-rule-2 active:scale-[0.995] transition-all cursor-pointer"
          >
            <div className="w-10 h-10 rounded-input bg-accent/10 border border-accent/20 flex items-center justify-center text-accent shrink-0">
              <FileTypeIcon fileName={item.fileName} mimeType={item.mimeType} />
            </div>
            <p className="text-sm font-medium text-ink break-words min-w-0">
              {item.fileName || 'Untitled file'}
            </p>
          </button>
        ) : (
          <div className="bento-tile p-3 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-input bg-accent/10 border border-accent/20 flex items-center justify-center text-accent shrink-0">
              <FileTypeIcon fileName={item.fileName} mimeType={item.mimeType} />
            </div>
            <p className="text-sm font-medium text-ink break-words min-w-0">
              {item.fileName || 'Untitled file'}
            </p>
          </div>
        ))}
    </motion.article>
  );
}
