'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface GritDialogProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}

/**
 * Accessible native `<dialog>` wrapper following Modern Web Guidance:
 * - Uses `showModal()` for automatic focus trapping, inert backdrop, top layer & Esc dismissal
 * - Progressive enhancement light-dismiss (pointerdown + pointerup outside bounds)
 */
export function GritDialog({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'max-w-2xl',
}: GritDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>, dlg: HTMLDialogElement) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`grit-dialog ${maxWidthClass}`}
      onClose={() => {
        if (ref.current) ref.current.returnValue = '';
        onClose();
      }}
      onPointerDown={(e) => {
        if (ref.current) pressedOutsideRef.current = isOutside(e, ref.current);
      }}
      onPointerUp={(e) => {
        if (ref.current && pressedOutsideRef.current && isOutside(e, ref.current)) {
          ref.current.close();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div className="flex max-h-[min(90dvh,52rem)] flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h1 id={titleId} className="truncate font-display text-lg font-bold tracking-tight text-ink">
              {title}
            </h1>
            {subtitle && (
              <p className="truncate font-mono text-xs text-ink-muted">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label={`Close ${title}`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </dialog>
  );
}
