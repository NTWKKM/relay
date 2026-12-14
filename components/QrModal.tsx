'use client';

import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Info, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { ModalDialog } from './ModalDialog';
import { copyTextToClipboard } from '@/lib/clipboard-actions';
import { isSafeHttpUrl } from '@/lib/drop-utils';

export interface QrModalData {
  title: string;
  subtitle?: string;
  value: string | null;
  unavailableReason?: string;
}

interface QrModalProps {
  data: QrModalData | null;
  onClose: () => void;
}

export function QrModal({ data, onClose }: QrModalProps) {
  const [copiedValue, setCopiedValue] = useState<string | null>(null);

  const copied = Boolean(data?.value && copiedValue === data.value);
  const isUrl = Boolean(data?.value && isSafeHttpUrl(data.value));

  async function handleCopy() {
    if (!data?.value) return;
    const val = data.value;
    const ok = await copyTextToClipboard(val);
    if (ok) {
      setCopiedValue(val);
      setTimeout(() => {
        setCopiedValue((prev) => (prev === val ? null : prev));
      }, 1800);
    }
  }

  return (
    <ModalDialog
      open={Boolean(data)}
      onClose={onClose}
      ariaLabelledBy="qr-modal-title"
      size="sm"
    >
      {data && (
        <div className="w-full rounded-bento bento-card p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2
                id="qr-modal-title"
                className="font-display text-lg font-bold text-ink truncate"
              >
                {data.title}
              </h2>
              {data.subtitle && (
                <p className="mt-0.5 text-xs text-muted truncate">
                  {data.subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close QR dialog"
              className="h-9 w-9 -mr-1.5 -mt-1.5 rounded-input flex items-center justify-center text-muted hover:text-ink hover:bg-paper-2 active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {data.value ? (
            <>
              <div className="flex items-center justify-center">
                <div className="bg-white p-4 rounded-tile border border-rule shadow-card">
                  <QRCodeSVG
                    value={data.value}
                    size={212}
                    level="M"
                    bgColor="#FFFFFF"
                    fgColor="#0F172A"
                    includeMargin
                  />
                </div>
              </div>

              <p className="bento-tile px-3.5 py-2.5 text-xs font-outlier text-ink-2 [overflow-wrap:anywhere] line-clamp-2">
                {data.value}
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="bento-btn-accent flex-1 h-10 rounded-input text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
                    <Check className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>

                {isUrl && (
                  <a
                    href={data.value}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bento-btn-secondary h-10 px-4 rounded-input text-sm font-medium flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    <span>Open</span>
                  </a>
                )}
              </div>
            </>
          ) : (
            <div className="bento-tile p-4 flex items-start gap-3">
              <Info
                className="w-4 h-4 text-accent mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <p className="text-sm text-ink-2 leading-relaxed">
                {data.unavailableReason || 'QR unavailable.'}
              </p>
            </div>
          )}
        </div>
      )}
    </ModalDialog>
  );
}
