import React, { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  X,
  XCircle,
} from 'lucide-react';
import type { PaginationResult } from '../../utils/adminAnalytics';

export const PRESET_IMAGES = [
  '/assets/studio/headphones-pro.png',
  '/assets/studio/watch-x1.png',
  '/assets/studio/aurora-lamp.png',
  '/assets/studio/speaker-one.png',
  '/assets/studio/desk-light.png',
  '/assets/studio/editorial-macro.png',
];

export interface ConfirmDialogState {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

export function ConfirmDialog({
  state,
  busy,
  onClose,
}: {
  state: ConfirmDialogState | null;
  busy: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!state?.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state?.open, busy, onClose]);

  if (!state?.open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-confirm-title"
    >
      <div className="w-full max-w-md bg-[#101419] border border-white/15 rounded-xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                state.danger ? 'text-rose-400' : 'text-[#C8FF00]'
              }`}
            />
            <div>
              <h3 id="admin-confirm-title" className="font-display text-lg font-semibold text-[#F5F7FA]">
                {state.title}
              </h3>
              <p className="text-sm text-[#A1A8B0] mt-1 leading-relaxed">{state.description}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close confirmation dialog"
            className="p-1.5 rounded-lg text-[#A1A8B0] hover:text-[#F5F7FA] disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-white/15 text-xs font-medium text-[#A1A8B0] hover:text-[#F5F7FA] disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={state.onConfirm}
            className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 ${
              state.danger
                ? 'bg-rose-500 text-white hover:bg-rose-400'
                : 'bg-[#C8FF00] text-[#07090B] hover:brightness-105'
            }`}
          >
            {busy ? 'Processing...' : state.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function PaginationBar<T>({
  pagination,
  onPageChange,
}: {
  pagination: PaginationResult<T>;
  onPageChange: (nextPage: number) => void;
}) {
  if (pagination.totalItems === 0) return null;

  const pages: number[] = [];
  for (let i = 1; i <= pagination.totalPages; i += 1) {
    if (
      i === 1 ||
      i === pagination.totalPages ||
      Math.abs(i - pagination.page) <= 1
    ) {
      pages.push(i);
    }
  }

  return (
    <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#A1A8B0]">
      <p className="font-mono-tabular">
        Showing {pagination.startIndex}–{pagination.endIndex} of {pagination.totalItems}
      </p>
      {pagination.totalPages > 1 && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={pagination.page <= 1}
            onClick={() => onPageChange(pagination.page - 1)}
            aria-label="Previous page"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/15 text-[#A1A8B0] hover:text-[#F5F7FA] disabled:opacity-35 whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          {pages.map((p, idx) => {
            const prev = pages[idx - 1];
            const showEllipsis = prev !== undefined && p - prev > 1;
            return (
              <React.Fragment key={p}>
                {showEllipsis && <span className="px-1.5 text-[#A1A8B0]">...</span>}
                <button
                  type="button"
                  onClick={() => onPageChange(p)}
                  className={`min-w-[32px] h-8 px-2 rounded-lg font-mono-tabular text-xs font-medium transition ${
                    p === pagination.page
                      ? 'bg-[#C8FF00] text-[#07090B] font-semibold'
                      : 'border border-white/15 text-[#A1A8B0] hover:text-[#F5F7FA]'
                  }`}
                >
                  {p}
                </button>
              </React.Fragment>
            );
          })}
          <button
            type="button"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => onPageChange(pagination.page + 1)}
            aria-label="Next page"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/15 text-[#A1A8B0] hover:text-[#F5F7FA] disabled:opacity-35 whitespace-nowrap shrink-0"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2.5 py-2" aria-label="Loading records">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-12 rounded-lg bg-[#151A20] border border-white/8 animate-pulse"
        />
      ))}
    </div>
  );
}

export function SemanticStatusText({
  tone,
  label,
}: {
  tone: 'positive' | 'warning' | 'danger' | 'neutral';
  label: string;
}) {
  if (tone === 'positive') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C8FF00] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (tone === 'warning') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  if (tone === 'danger') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-300 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }
  return <span className="text-xs text-[#A1A8B0] whitespace-nowrap">{label}</span>;
}
