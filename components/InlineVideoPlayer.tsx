'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, FileVideo, Loader2, Play, RotateCw } from 'lucide-react';
import { resolveDropBlob } from '@/lib/clipboard-actions';
import type { DropItem } from '@/lib/types';

interface InlineVideoPlayerProps {
  item: DropItem;
  /** Incrementing counter that pauses inline playback (e.g. when opening theater modal). */
  pauseSignal?: number;
}

type PlayerStatus = 'idle' | 'loading' | 'playing' | 'load-error' | 'decode-error';

export function InlineVideoPlayer({ item, pauseSignal = 0 }: InlineVideoPlayerProps) {
  const [status, setStatus] = useState<PlayerStatus>('idle');
  const [loadingSignal, setLoadingSignal] = useState(pauseSignal);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);

  const effectiveStatus: PlayerStatus =
    status === 'loading' && loadingSignal !== pauseSignal ? 'idle' : status;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Revoke any generated blob URL when replaced or on unmount
  useEffect(() => {
    if (!objectUrl) return;
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  // Pause inline playback and invalidate any pending load when parent opens theater modal
  useEffect(() => {
    if (pauseSignal <= 0) return;
    requestIdRef.current += 1;
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
  }, [pauseSignal]);

  const videoSrc = item.downloadUrl ?? objectUrl ?? undefined;

  // Trigger playback as soon as the video element mounts in playing state
  useEffect(() => {
    if (effectiveStatus !== 'playing' || !videoSrc || !videoRef.current) return;
    const playPromise = videoRef.current.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Browser may require a second tap if async chunk loading outlasted gesture activation;
        // native controls remain visible so the user can still start playback.
      });
    }
  }, [effectiveStatus, videoSrc]);

  async function handleStartPlayback() {
    if (effectiveStatus === 'loading') return;

    if (item.downloadUrl || objectUrl) {
      setStatus('playing');
      return;
    }

    if (typeof item.chunkCount !== 'number') {
      setStatus('load-error');
      return;
    }

    const reqId = ++requestIdRef.current;
    setLoadingSignal(pauseSignal);
    setStatus('loading');

    try {
      const blob = await resolveDropBlob(item);
      if (!mountedRef.current || requestIdRef.current !== reqId) return;
      const nextUrl = URL.createObjectURL(blob);
      setObjectUrl(nextUrl);
      setStatus('playing');
    } catch {
      if (!mountedRef.current || requestIdRef.current !== reqId) return;
      setStatus('load-error');
    }
  }

  const label = item.fileName || 'Untitled video';

  return (
    <div
      data-testid="inline-video-player"
      className="relative w-full aspect-video max-h-[420px] rounded-input overflow-hidden border border-rule bg-black select-none"
    >
      {effectiveStatus === 'playing' && videoSrc ? (
        <video
          ref={videoRef}
          key={videoSrc}
          src={videoSrc}
          poster={item.previewDataUrl}
          controls
          autoPlay
          playsInline
          preload="metadata"
          width={1280}
          height={720}
          onError={() => setStatus('decode-error')}
          className="w-full h-full object-contain bg-black"
        />
      ) : effectiveStatus === 'loading' ? (
        <div className="relative w-full h-full flex flex-col items-center justify-center gap-2.5 text-white">
          {item.previewDataUrl && (
            <img
              src={item.previewDataUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-contain opacity-35"
            />
          )}
          <div className="relative z-10 flex flex-col items-center gap-2 px-4 text-center">
            <Loader2 className="w-7 h-7 motion-safe:animate-spin text-white" aria-hidden="true" />
            <span className="text-xs font-medium text-white/90">Loading video…</span>
          </div>
        </div>
      ) : effectiveStatus === 'load-error' ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-3 px-6 text-center text-white/90 bg-neutral-950">
          <AlertCircle className="w-6 h-6 text-error" aria-hidden="true" />
          <p className="text-xs sm:text-sm max-w-xs">
            Could not load video data. Check your connection or try again.
          </p>
          <button
            type="button"
            onClick={handleStartPlayback}
            className="h-8 px-3 rounded-input bg-white/15 hover:bg-white/25 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : effectiveStatus === 'decode-error' ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2.5 px-6 text-center text-white/90 bg-neutral-950">
          <AlertCircle className="w-6 h-6 text-error" aria-hidden="true" />
          <p className="text-xs sm:text-sm max-w-sm">
            This browser cannot decode this video format directly. Download the file to play it locally.
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleStartPlayback}
          aria-label={`Play video "${label}"`}
          className="group/video relative block w-full h-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset"
        >
          {/* Poster / First-frame backdrop */}
          {item.previewDataUrl ? (
            <img
              src={item.previewDataUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          ) : item.downloadUrl ? (
            <video
              src={item.downloadUrl}
              muted
              playsInline
              preload="metadata"
              width={1280}
              height={720}
              tabIndex={-1}
              aria-hidden="true"
              {...({ loading: 'lazy' } as Record<string, string>)}
              className="w-full h-full object-contain pointer-events-none"
            />
          ) : (
            <div
              aria-hidden="true"
              className="w-full h-full bg-gradient-to-br from-neutral-800/80 via-neutral-950 to-black flex items-center justify-center"
            >
              <FileVideo className="w-12 h-12 text-white/15" />
            </div>
          )}

          {/* Subtle scrim */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-black/20 group-hover/video:bg-black/30 transition-colors"
          />

          {/* YouTube-style centered play button */}
          <div
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center"
          >
            <span className="w-16 h-11 sm:w-[68px] sm:h-12 rounded-2xl bg-black/75 group-hover/video:bg-accent-2 text-white shadow-lg ring-1 ring-white/15 flex items-center justify-center transition-all duration-150 motion-safe:group-hover/video:scale-105">
              <Play className="w-6 h-6 fill-current ml-0.5" />
            </span>
          </div>

          {/* Bottom title bar */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-3.5 pt-8 pb-2.5 flex items-center gap-2 text-white"
          >
            <FileVideo className="w-3.5 h-3.5 shrink-0 text-white/80" />
            <span className="text-xs font-medium truncate text-white/95">{label}</span>
          </div>
        </button>
      )}
    </div>
  );
}
