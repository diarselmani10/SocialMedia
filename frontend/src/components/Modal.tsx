import { useCallback, type ReactNode } from "react";
import { useOverlay } from "../hooks/useDismiss";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Optional element (e.g. a Save button) shown on the right of the header. */
  action?: ReactNode;
}

/** Centered dialog on desktop, full-height sheet on phones. Closes on Escape or backdrop click. */
export default function Modal({
  open,
  onClose,
  title,
  children,
  action,
}: ModalProps) {
  useOverlay(open, onClose);

  // On open, focus the first field; on close, return focus to what had it.
  const panelRef = useCallback((panel: HTMLDivElement | null) => {
    if (!panel) return;
    const previous = document.activeElement as HTMLElement | null;
    panel
      .querySelector<HTMLElement>("textarea, input, button:not([data-close])")
      ?.focus();
    return () => previous?.focus?.();
  }, []);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-stretch justify-center bg-black/50 backdrop-blur-sm sm:items-start sm:p-4 sm:pt-[8vh]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="animate-pop-in flex w-full flex-col bg-surface sm:max-w-xl sm:rounded-lg sm:shadow-float"
      >
        <div className="flex items-center gap-2 border-b border-hairline-soft px-3 py-2.5">
          <button
            type="button"
            data-close
            onClick={onClose}
            className="icon-btn"
            aria-label="Close"
          >
            <X size={20} />
          </button>
          <h2 className="flex-1 text-lg font-bold">{title}</h2>
          {action}
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
