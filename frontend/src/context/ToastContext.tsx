import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { useServerWaking } from "../serverWake";

type Tone = "success" | "error";
interface Toast {
  id: number;
  message: string;
  tone: Tone;
}

const ToastContext = createContext<(message: string, tone?: Tone) => void>(
  () => {},
);

/** Show a short message at the bottom of the screen, e.g. toast("Link copied"). */
// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const serverWaking = useServerWaking();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const show = useCallback((message: string, tone: Tone = "success") => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-2), { id, message, tone }]);
    setTimeout(
      () => setToasts((list) => list.filter((t) => t.id !== id)),
      3000,
    );
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[200] flex flex-col items-center gap-2 px-4 md:bottom-8"
      >
        {serverWaking && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-md bg-ink-deep px-4 py-2.5 text-sm font-semibold text-canvas shadow-float"
          >
            <Loader2 size={17} className="animate-spin" />
            Waking up the server, this can take up to a minute…
          </div>
        )}
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="animate-toast-in flex items-center gap-2 rounded-md bg-ink-deep px-4 py-2.5 text-sm font-semibold text-canvas shadow-float"
          >
            {t.tone === "success" ? (
              <CheckCircle2 size={17} className="text-success" />
            ) : (
              <AlertCircle size={17} className="text-critical" />
            )}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
