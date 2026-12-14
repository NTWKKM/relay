import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-dvh bento-bg text-ink flex items-center justify-center px-6 py-16">
      <div className="max-w-sm w-full rounded-bento bento-card p-8 space-y-4 text-center">
        <p className="inline-flex items-center justify-center h-6 px-2.5 rounded-pill bg-accent/10 border border-accent/25 font-outlier text-xs font-semibold text-accent tabular-nums">
          404
        </p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-balance">
          Page not found
        </h1>
        <p className="text-xs text-muted">
          The page you requested does not exist or has moved.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="bento-btn-accent inline-flex items-center justify-center h-10 px-5 rounded-input text-sm font-semibold"
          >
            Back to Relay
          </Link>
        </div>
      </div>
    </main>
  );
}
