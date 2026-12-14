'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useAnimationControls,
  useReducedMotion,
} from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  FileUp,
  Paperclip,
  Plus,
  Send,
  X,
} from 'lucide-react';
import {
  formatBytes,
  isImeComposing,
  MAX_BATCH_FILES,
  MAX_FILE_SIZE_BYTES,
  MAX_TEXT_LENGTH,
} from '@/lib/drop-utils';
import { extractFilesFromDataTransfer } from '@/lib/file-drop';
import type { UploadTaskState } from '@/lib/types';
import { EASE_STREAM } from '@/lib/relay-motion';

interface StagedFile {
  id: string;
  file: File;
  previewUrl?: string;
  error?: string;
}

interface DropComposerProps {
  onSendText: (text: string) => Promise<void>;
  onUploadFiles: (files: File[]) => Promise<void>;
  uploads: UploadTaskState[];
  disabled?: boolean;
  relayBurstKey?: number;
}

export function DropComposer({
  onSendText,
  onUploadFiles,
  uploads,
  disabled = false,
  relayBurstKey = 0,
}: DropComposerProps) {
  const prefersReducedMotion = useReducedMotion();
  const [text, setText] = useState('');
  const [stagedFiles, setStagedFiles] = useState<StagedFile[]>([]);
  const [sending, setSending] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stagedFilesRef = useRef<StagedFile[]>([]);
  const allocatedPreviewUrlsRef = useRef<Set<string>>(new Set());
  const formRef = useRef<HTMLFormElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const sendingRef = useRef(false);
  const disabledRef = useRef(disabled);
  const submitGenerationRef = useRef(0);

  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);

  useEffect(() => {
    stagedFilesRef.current = stagedFiles;
  }, [stagedFiles]);

  useEffect(() => {
    const allocatedUrls = allocatedPreviewUrlsRef.current;
    return () => {
      for (const url of allocatedUrls) {
        URL.revokeObjectURL(url);
      }
      allocatedUrls.clear();
    };
  }, []);

  function revokePreviewUrl(url?: string) {
    if (!url) return;
    URL.revokeObjectURL(url);
    allocatedPreviewUrlsRef.current.delete(url);
  }

  function addFilesToStage(
    incoming: File[],
    options?: { truncated?: boolean; depthLimited?: boolean; readFailed?: boolean }
  ) {
    const warnings: string[] = [];
    let capped = Boolean(options?.truncated);

    if (incoming.length > 0) {
      const remaining = Math.max(0, MAX_BATCH_FILES - stagedFilesRef.current.length);
      const slice = incoming.slice(0, remaining);
      if (incoming.length > remaining) {
        capped = true;
      }

      if (slice.length > 0) {
        const added: StagedFile[] = slice.map((file, idx) => {
          const previewUrl = file.type.startsWith('image/')
            ? URL.createObjectURL(file)
            : undefined;
          if (previewUrl) {
            allocatedPreviewUrlsRef.current.add(previewUrl);
          }
          return {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${idx}`,
            file,
            previewUrl,
            error:
              file.size > MAX_FILE_SIZE_BYTES
                ? `Exceeds ${formatBytes(MAX_FILE_SIZE_BYTES)}`
                : undefined,
          };
        });

        stagedFilesRef.current = [...stagedFilesRef.current, ...added];
        setStagedFiles((prev) => {
          const nextRemaining = Math.max(0, MAX_BATCH_FILES - prev.length);
          if (nextRemaining === 0) return prev;
          return [...prev, ...added.slice(0, nextRemaining)];
        });
      }
    }

    if (capped) {
      warnings.push(`Up to ${MAX_BATCH_FILES} files per batch. Extra files were skipped.`);
    }
    if (options?.depthLimited) {
      warnings.push('Some deeply nested folders were skipped.');
    }
    if (options?.readFailed) {
      warnings.push('Some dropped files or folders could not be read.');
    }

    setError(warnings.length > 0 ? warnings.join(' ') : null);
  }

  function removeStagedFile(id: string) {
    const target = stagedFilesRef.current.find((f) => f.id === id);
    revokePreviewUrl(target?.previewUrl);
    stagedFilesRef.current = stagedFilesRef.current.filter((f) => f.id !== id);
    setStagedFiles((prev) => prev.filter((f) => f.id !== id));
    setError(null);
  }

  function clearStagedFiles() {
    for (const item of stagedFilesRef.current) {
      revokePreviewUrl(item.previewUrl);
    }
    stagedFilesRef.current = [];
    setStagedFiles([]);
    setError(null);
  }

  // Subtle tactile confirmation pulse when a drop is relayed.
  const composerControls = useAnimationControls();
  useEffect(() => {
    if (relayBurstKey <= 0 || prefersReducedMotion) return;
    void composerControls.start(
      { scale: [1, 0.992, 1] },
      { duration: 0.22, ease: EASE_STREAM }
    );
  }, [composerControls, relayBurstKey, prefersReducedMotion]);

  // Fallback JS auto-grow strictly for browsers without native CSS `field-sizing: content`
  useEffect(() => {
    if (typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content')) {
      return;
    }
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 84), 256);
    el.style.height = `${nextHeight}px`;
  }, [text]);

  async function submitComposer() {
    if (disabled || sendingRef.current) return;
    setError(null);
    const submittedText = text;
    const trimmed = submittedText.trim();
    const currentStaged = stagedFilesRef.current;

    if (!trimmed && currentStaged.length === 0) {
      setError('Enter text, a link, or attach files first.');
      textareaRef.current?.focus();
      return;
    }
    if (trimmed.length > MAX_TEXT_LENGTH) {
      setError(`Max ${MAX_TEXT_LENGTH.toLocaleString()} characters.`);
      return;
    }
    if (currentStaged.some((f) => Boolean(f.error))) {
      setError(`Remove files over ${formatBytes(MAX_FILE_SIZE_BYTES)} before sending.`);
      return;
    }

    sendingRef.current = true;
    submitGenerationRef.current += 1;
    setSending(true);
    try {
      if (trimmed) {
        await onSendText(trimmed);
        let cleared = false;
        setText((current) => {
          if (current === submittedText) {
            cleared = true;
            return '';
          }
          return current;
        });
        if (
          cleared &&
          textareaRef.current &&
          !(typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content'))
        ) {
          textareaRef.current.style.height = '84px';
        }
      }

      if (currentStaged.length > 0) {
        const filesToUpload = currentStaged.map((s) => s.file);
        const sentIds = new Set(currentStaged.map((s) => s.id));
        for (const item of currentStaged) {
          revokePreviewUrl(item.previewUrl);
        }
        stagedFilesRef.current = stagedFilesRef.current.filter((item) => !sentIds.has(item.id));
        setStagedFiles((prev) => prev.filter((item) => !sentIds.has(item.id)));
        await onUploadFiles(filesToUpload);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Send failed.');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submitComposer();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (isImeComposing({ isComposing: e.nativeEvent.isComposing, keyCode: e.keyCode })) {
        return;
      }
      formRef.current?.requestSubmit();
    }
  }

  async function handlePasteButton() {
    if (disabled || sendingRef.current) return;
    const pasteGeneration = submitGenerationRef.current;
    setError(null);
    try {
      if (navigator.clipboard?.read) {
        try {
          const items = await navigator.clipboard.read();
          if (disabledRef.current || sendingRef.current || submitGenerationRef.current !== pasteGeneration) {
            return;
          }
          const imageFiles: File[] = [];
          for (const clipItem of items) {
            const imgType = clipItem.types.find((t) => t.startsWith('image/'));
            if (imgType) {
              const blob = await clipItem.getType(imgType);
              const ext = imgType.split('/')[1] || 'png';
              imageFiles.push(
                new File([blob], `clipboard-${Date.now()}.${ext}`, { type: imgType })
              );
            }
          }
          if (disabledRef.current || sendingRef.current || submitGenerationRef.current !== pasteGeneration) {
            return;
          }
          if (imageFiles.length > 0) {
            addFilesToStage(imageFiles);
            return;
          }
        } catch {
          // Fall through to readText
        }
      }

      if (navigator.clipboard?.readText) {
        const clipText = await navigator.clipboard.readText();
        if (disabledRef.current || sendingRef.current || submitGenerationRef.current !== pasteGeneration) {
          return;
        }
        if (!clipText) {
          setError('Clipboard is empty.');
          return;
        }
        setText((prev) => (prev ? `${prev}\n${clipText}` : clipText));
        textareaRef.current?.focus();
      } else {
        setError('Press Cmd/Ctrl+V directly.');
      }
    } catch {
      setError('Press Cmd/Ctrl+V directly.');
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (disabled || sendingRef.current) return;
    if (selected.length > 0) {
      addFilesToStage(selected);
    }
  }

  function handleDragEnter(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (disabled || sending) return;
    dragDepthRef.current += 1;
    setIsDragging(true);
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (disabled || sendingRef.current) return;
    setError(null);

    const droppedText = e.dataTransfer.getData('text/plain');
    const {
      files: droppedFiles,
      truncated,
      depthLimited,
      readFailed,
    } = await extractFilesFromDataTransfer(e.dataTransfer);
    if (disabledRef.current || sendingRef.current) return;
    if (droppedFiles.length > 0 || truncated || depthLimited || readFailed) {
      addFilesToStage(droppedFiles, { truncated, depthLimited, readFailed });
      return;
    }

    if (droppedText) {
      setText((prev) => (prev ? `${prev}\n${droppedText}` : droppedText));
      textareaRef.current?.focus();
    }
  }

  const stagedTotalBytes = stagedFiles.reduce((sum, item) => sum + item.file.size, 0);
  const invalidStagedCount = stagedFiles.filter((item) => Boolean(item.error)).length;
  const sendButtonLabel = sending
    ? 'Sending...'
    : stagedFiles.length > 0 && text.trim().length > 0
      ? `Send + ${stagedFiles.length}`
      : stagedFiles.length === 1
        ? 'Send 1 file'
        : stagedFiles.length > 1
          ? `Send ${stagedFiles.length} files`
          : 'Send';

  return (
    <section aria-label="Compose drop" className="space-y-3">
      {/* Unified Bento Composer + Full-Surface Drop Zone */}
      <MotionConfig reducedMotion="user">
        <motion.div animate={composerControls} className="origin-center">
          <form
            ref={formRef}
            onSubmit={handleFormSubmit}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            noValidate
            className={`relative rounded-bento bento-card transition-all duration-150 ${
              isDragging
                ? 'border-accent ring-2 ring-accent/25'
                : 'focus-within:border-accent/50 focus-within:ring-2 focus-within:ring-accent/15'
            }`}
          >
            <input
              ref={fileInputRef}
              id="file-upload-input"
              type="file"
              multiple
              disabled={disabled || sending}
              onChange={handleFileChange}
              className="sr-only"
              aria-label="Attach files or images"
            />

            <div className="p-3.5 sm:p-4 space-y-3">
              <label htmlFor="drop-text-input" className="sr-only">
                Drop text, links, or code
              </label>
              <textarea
                id="drop-text-input"
                ref={textareaRef}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={handleKeyDown}
                disabled={disabled || sending}
                placeholder="Paste text, link, code, or drop files & folders..."
                rows={stagedFiles.length > 0 ? 2 : 3}
                className="mwg-autogrow w-full resize-none rounded-tile bg-paper/90 border border-rule px-3.5 py-2.5 text-[15px] text-ink placeholder:text-muted focus:outline-none focus:border-focus transition-colors leading-[1.6]"
              />

              {/* Staged Batch Queue Bento Tile */}
              {stagedFiles.length > 0 && (
                <div
                  aria-label="Staged files ready to send"
                  className="bento-tile overflow-hidden"
                >
                  <div className="px-3.5 py-2 border-b border-rule flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-ink tabular-nums">
                        {stagedFiles.length === 1
                          ? '1 file queued'
                          : `${stagedFiles.length} files in batch`}
                      </span>
                      <span className="font-outlier text-[11px] text-muted tabular-nums">
                        {formatBytes(stagedTotalBytes)}
                      </span>
                      {invalidStagedCount > 0 && (
                        <span className="text-error font-medium">
                          · {invalidStagedCount} too large
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={disabled || sending || stagedFiles.length >= MAX_BATCH_FILES}
                        className="h-7 px-2.5 rounded-input text-xs font-medium text-muted hover:text-ink hover:bg-paper disabled:opacity-40 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                        <span>Add</span>
                      </button>
                      <button
                        type="button"
                        onClick={clearStagedFiles}
                        disabled={disabled || sending}
                        className="h-7 px-2.5 rounded-input text-xs font-medium text-muted hover:text-error hover:bg-paper disabled:opacity-40 transition-colors cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <ul className="max-h-52 overflow-y-auto divide-y divide-rule">
                    {stagedFiles.map((item) => (
                      <li
                        key={item.id}
                        className="px-3.5 py-2 flex items-center justify-between gap-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {item.previewUrl ? (
                            <img
                              src={item.previewUrl}
                              alt=""
                              className="w-8 h-8 rounded-input object-cover border border-rule bg-paper shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-input border border-rule bg-paper flex items-center justify-center text-muted shrink-0">
                              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-ink truncate">
                              {item.file.name || 'dropped-file'}
                            </p>
                            <p className="text-[11px] font-outlier tabular-nums text-muted">
                              {item.error ? (
                                <span className="text-error font-medium">
                                  {formatBytes(item.file.size)} · {item.error}
                                </span>
                              ) : (
                                formatBytes(item.file.size)
                              )}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeStagedFile(item.id)}
                          disabled={disabled || sending}
                          aria-label={`Remove ${item.file.name || 'file'} from batch`}
                          className="h-7 w-7 rounded-input flex items-center justify-center text-muted hover:text-error hover:bg-paper disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="px-3.5 sm:px-4 py-2.5 border-t border-rule flex items-center justify-between gap-2 bg-paper-2/35 rounded-b-[19px]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={disabled || sending}
                  aria-label="Attach files up to 10 MB"
                  title="Attach files (max 10 MB)"
                  className="h-9 px-3 rounded-input text-xs font-medium text-ink-2 hover:text-ink hover:bg-paper border border-transparent hover:border-rule active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Paperclip className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                  <span>Attach</span>
                </button>

                <button
                  type="button"
                  onClick={handlePasteButton}
                  disabled={disabled || sending}
                  aria-label="Paste from clipboard"
                  className="h-9 px-3 rounded-input text-xs font-medium text-ink-2 hover:text-ink hover:bg-paper border border-transparent hover:border-rule active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                  <span>Paste</span>
                </button>

                {text.length > 0 && (
                  <span className="text-[11px] font-outlier text-muted tabular-nums pl-1 hidden sm:inline">
                    {text.length.toLocaleString()} chars
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <kbd className="hidden sm:inline-flex items-center h-6 px-1.5 rounded bg-paper border border-rule font-outlier text-[11px] text-muted">
                  ⌘↵
                </kbd>
                <button
                  type="submit"
                  disabled={disabled || sending}
                  className="bento-btn-accent h-9 px-4 rounded-input disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{sendButtonLabel}</span>
                </button>
              </div>
            </div>

            {/* Active Drag Overlay */}
            <AnimatePresence>
              {isDragging && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.985 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.985 }}
                  transition={{ duration: 0.16, ease: EASE_STREAM }}
                  className="pointer-events-none absolute inset-1.5 rounded-tile border-2 border-dashed border-accent bg-paper/92 backdrop-blur-md flex flex-col items-center justify-center gap-2 text-sm font-semibold text-accent"
                >
                  <div className="w-10 h-10 rounded-tile bg-accent/12 border border-accent/25 flex items-center justify-center">
                    <FileUp className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span>Drop files or folders to queue</span>
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        </motion.div>
      </MotionConfig>

      {/* Inline Validation Error */}
      {error && (
        <div
          role="alert"
          className="rounded-tile bg-error/10 border border-error/30 px-4 py-2.5 text-xs font-medium text-error flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Upload Progress Queue */}
      {uploads.length > 0 && (
        <div
          aria-live="polite"
          className="rounded-bento bento-card divide-y divide-rule overflow-hidden"
        >
          {uploads.map((task) => (
            <div key={task.id} className="px-4 py-3 space-y-2">
              <div className="flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  {task.status === 'done' ? (
                    <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                  ) : task.status === 'error' ? (
                    <AlertCircle className="w-4 h-4 text-error shrink-0" aria-hidden="true" />
                  ) : null}
                  <span className="font-medium text-ink truncate">
                    {task.fileName}
                  </span>
                </div>
                <div className="text-xs font-outlier text-muted tabular-nums shrink-0 flex items-center gap-2">
                  {task.status === 'error' ? (
                    <span className="text-error font-sans">
                      {task.errorMessage || 'Failed'}
                    </span>
                  ) : (
                    <>
                      <span>{formatBytes(task.fileSize)}</span>
                      <span className="text-ink font-semibold">
                        {task.progress}%
                      </span>
                    </>
                  )}
                </div>
              </div>
              <div className="h-1.5 w-full rounded-pill bg-paper-2 overflow-hidden">
                <div
                  className={`h-full w-full origin-left rounded-pill transition-transform duration-150 motion-reduce:transition-none ${
                    task.status === 'error'
                      ? 'bg-error'
                      : task.status === 'done'
                        ? 'bg-success'
                        : 'bg-accent'
                  }`}
                  style={{ transform: `scaleX(${Math.max(0, Math.min(100, task.progress)) / 100})` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
