'use client';

import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileArchive,
  FileCode,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Layers,
  Trash2,
} from 'lucide-react';
import { downloadDropBatch, downloadDropFile } from '@/lib/clipboard-actions';
import {
  formatBytes,
  formatFileTypeLabel,
  formatRelativeTime,
  getDropPreviewKind,
  hasFileData,
  isVideoFile,
} from '@/lib/drop-utils';
import type { DropItem } from '@/lib/types';
import { EASE_STREAM, RELAY_BURST } from '@/lib/relay-motion';

interface BatchDropCardProps {
  ref?: React.Ref<HTMLElement>;
  batchId: string;
  items: DropItem[];
  createdAtMs: number;
  totalSize: number;
  isJustRelayed?: boolean;
  relayStartedAt?: number;
  onDeleteItem: (item: DropItem) => Promise<void>;
  onDeleteBatch: (items: DropItem[]) => Promise<void>;
  onOpenImage: (item: DropItem) => void;
  onOpenPreview: (item: DropItem) => void;
}

const DEFAULT_VISIBLE_COUNT = 6;

function BatchFileIcon({ item }: { item: DropItem }) {
  if (item.type === 'image') {
    return <FileImage className="w-4 h-4" aria-hidden="true" />;
  }
  const lower = (item.fileName || '').toLowerCase();
  const mime = (item.mimeType || '').toLowerCase();
  if (isVideoFile(item.fileName, item.mimeType)) {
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

export function BatchDropCard({
  ref,
  batchId,
  items,
  createdAtMs,
  totalSize,
  isJustRelayed = false,
  relayStartedAt = 0,
  onDeleteItem,
  onDeleteBatch,
  onOpenImage,
  onOpenPreview,
}: BatchDropCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState<string | null>(null);
  const [downloadingIds, setDownloadingIds] = useState<Record<string, string>>({});
  const [deletingBatch, setDeletingBatch] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Record<string, boolean>>({});
  const [mountedAt] = useState(() => performance.now());

  const downloadableItems = items.filter(hasFileData);
  const visibleItems = expanded ? items : items.slice(0, DEFAULT_VISIBLE_COUNT);
  const hiddenCount = Math.max(0, items.length - visibleItems.length);

  async function handleDownloadAll() {
    if (downloadableItems.length === 0 || downloadingAll) return;
    setDownloadingAll(`0/${downloadableItems.length}`);
    try {
      const { failed } = await downloadDropBatch(downloadableItems, (done, total) => {
        setDownloadingAll(`${done}/${total}`);
      });
      if (failed > 0) {
        setDownloadingAll(`${failed} failed`);
        setTimeout(() => setDownloadingAll(null), 2400);
      } else {
        setDownloadingAll(null);
      }
    } catch {
      setDownloadingAll('Failed');
      setTimeout(() => setDownloadingAll(null), 2200);
    }
  }

  async function handleDownloadOne(item: DropItem) {
    if (!hasFileData(item) || downloadingIds[item.id]) return;
    setDownloadingIds((prev) => ({ ...prev, [item.id]: '…' }));
    try {
      await downloadDropFile(item);
      setDownloadingIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    } catch {
      setDownloadingIds((prev) => ({ ...prev, [item.id]: 'Failed' }));
      setTimeout(() => {
        setDownloadingIds((prev) => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
      }, 2200);
    }
  }

  async function handleDeleteOne(item: DropItem) {
    setDeletingIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      await onDeleteItem(item);
    } catch {
      setDeletingIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  }

  async function handleDeleteAll() {
    if (deletingBatch) return;
    setDeletingBatch(true);
    try {
      await onDeleteBatch(items);
    } catch {
      setDeletingBatch(false);
    }
  }

  const shouldAnimateCatch = isJustRelayed && !prefersReducedMotion;
  const elapsedAtMount = Math.max(0, mountedAt - relayStartedAt) / 1000;
  const catchAt = Math.max(0, RELAY_BURST.landAt + 0.06 - elapsedAtMount);

  return (
    <motion.article
      ref={ref}
      layout="position"
      initial={
        shouldAnimateCatch
          ? { opacity: 0, y: 10, scale: 0.985 }
          : { opacity: 0, y: 8 }
      }
      animate={{ opacity: deletingBatch ? 0.55 : 1, y: 0, scale: 1 }}
      exit={
        prefersReducedMotion
          ? { opacity: 0, transition: { duration: 0.2 } }
          : {
              opacity: 0,
              y: 12,
              scale: 0.97,
              transition: { duration: 0.3, ease: [0.7, 0, 0.84, 0] },
            }
      }
      transition={
        shouldAnimateCatch
          ? { type: 'spring', stiffness: 260, damping: 24, delay: catchAt }
          : { duration: 0.3, ease: EASE_STREAM }
      }
      data-testid="batch-drop-card"
      data-batch-id={batchId}
      className="relative group rounded-card coral-stock coral-stock-interactive px-4 sm:px-5 py-4 space-y-3 origin-top"
    >
      {shouldAnimateCatch && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0] }}
          transition={{ duration: 0.9, delay: catchAt, times: [0, 0.2, 1], ease: 'easeOut' }}
          className="pointer-events-none absolute inset-0 rounded-card border border-water-crest"
        />
      )}

      {/* Batch Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 text-xs text-muted tabular-nums min-w-0 whitespace-nowrap">
          <span className="font-medium text-ink-2 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-accent-2 shrink-0" aria-hidden="true" />
            <span>Batch · {items.length} files</span>
          </span>
          {totalSize > 0 && <span>{formatBytes(totalSize)}</span>}
          <span>{formatRelativeTime(createdAtMs)}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {downloadableItems.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadAll}
              disabled={Boolean(downloadingAll) || deletingBatch}
              aria-busy={Boolean(downloadingAll) || undefined}
              aria-label={`Download all ${downloadableItems.length} files in batch`}
              className="coral-btn-secondary h-9 sm:h-8 px-2.5 rounded-input text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span className={downloadingAll?.includes('fail') || downloadingAll === 'Failed' ? 'text-error' : ''}>
                {downloadingAll ? `Downloading ${downloadingAll}` : 'Download all'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDeleteAll}
            disabled={deletingBatch}
            aria-label={`Delete all ${items.length} files in batch`}
            title="Delete batch"
            className="h-9 w-9 sm:h-8 sm:w-8 rounded-input text-muted hover:text-error hover:bg-paper-2 active:translate-y-px disabled:opacity-40 transition-colors flex items-center justify-center cursor-pointer sm:opacity-70 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* File Rows */}
      <ul className="rounded-input border border-rule bg-paper-2/60 divide-y divide-rule overflow-hidden">
        {visibleItems.map((item) => {
          const canDownload = hasFileData(item);
          const previewKind = getDropPreviewKind(item);
          const thumbSrc = item.type === 'image' ? (item.downloadUrl ?? item.previewDataUrl) : undefined;
          const fileName = item.fileName || item.content || item.id;
          const typeLabel =
            item.type === 'image'
              ? 'IMAGE'
              : formatFileTypeLabel(item.fileName, item.mimeType);
          const rowDownloadStatus = downloadingIds[item.id];
          const isRowDeleting = Boolean(deletingIds[item.id]);
          const canPreview = item.type === 'image' || previewKind !== null;

          const openPreviewAction = () => {
            if (item.type === 'image') {
              onOpenImage(item);
            } else if (previewKind) {
              onOpenPreview(item);
            }
          };

          return (
            <li
              key={item.id}
              className={`px-3 py-2.5 flex items-center justify-between gap-2.5 text-xs transition-opacity ${
                isRowDeleting ? 'opacity-45' : ''
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {thumbSrc ? (
                  <button
                    type="button"
                    onClick={() => onOpenImage(item)}
                    aria-label={`View image "${fileName}"`}
                    className="w-9 h-9 rounded overflow-hidden border border-rule bg-cotton shrink-0 cursor-zoom-in"
                  >
                    <img
                      src={thumbSrc}
                      alt={fileName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ) : (
                  <div className="w-9 h-9 rounded border border-rule bg-cotton flex items-center justify-center text-muted shrink-0">
                    <BatchFileIcon item={item} />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink truncate" title={fileName}>
                    {fileName}
                  </p>
                  <p className="text-[11px] text-muted tabular-nums flex items-center gap-1.5">
                    <span>{typeLabel}</span>
                    {item.fileSize !== undefined && (
                      <>
                        <span>·</span>
                        <span>{formatBytes(item.fileSize)}</span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                {canPreview && (
                  <button
                    type="button"
                    onClick={openPreviewAction}
                    aria-label={`Preview "${fileName}"`}
                    title="Preview"
                    className="h-8 w-8 rounded-input text-muted hover:text-ink hover:bg-cotton transition-colors flex items-center justify-center cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}

                {canDownload && (
                  <button
                    type="button"
                    onClick={() => void handleDownloadOne(item)}
                    disabled={Boolean(rowDownloadStatus) || deletingBatch}
                    aria-label={`Download "${fileName}"`}
                    title={rowDownloadStatus || 'Download'}
                    className={`h-8 rounded-input transition-colors flex items-center justify-center cursor-pointer ${
                      rowDownloadStatus
                        ? `px-2 gap-1 text-[11px] font-medium bg-cotton ${
                            rowDownloadStatus === 'Failed' ? 'text-error' : 'text-ink'
                          }`
                        : 'w-8 text-muted hover:text-ink hover:bg-cotton'
                    }`}
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {rowDownloadStatus && <span>{rowDownloadStatus}</span>}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleDeleteOne(item)}
                  disabled={isRowDeleting || deletingBatch}
                  aria-label={`Delete "${fileName}"`}
                  title="Delete file"
                  className="h-8 w-8 rounded-input text-muted hover:text-error hover:bg-cotton disabled:opacity-40 transition-colors flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {items.length > DEFAULT_VISIBLE_COUNT && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="w-full h-8 rounded-input border border-rule bg-paper-2/40 hover:bg-paper-2 text-xs font-medium text-ink-2 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          {expanded ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Show fewer files</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Show {hiddenCount} more {hiddenCount === 1 ? 'file' : 'files'}</span>
            </>
          )}
        </button>
      )}
    </motion.article>
  );
}
