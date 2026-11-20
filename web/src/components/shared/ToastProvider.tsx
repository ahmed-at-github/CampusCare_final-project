import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Check, CircleAlert, X } from "lucide-react";

type ToastKind = "success" | "error";
type ToastMessage = { kind: ToastKind; message: string };
type ToastContextValue = { showToast: (toast: ToastMessage) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timeout = useRef<number | undefined>(undefined);

  const dismiss = useCallback(() => {
    window.clearTimeout(timeout.current);
    setToast(null);
  }, []);

  const showToast = useCallback((nextToast: ToastMessage) => {
    window.clearTimeout(timeout.current);
    setToast(nextToast);
    timeout.current = window.setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => () => window.clearTimeout(timeout.current), []);

  return <ToastContext.Provider value={{ showToast }}>
    {children}
    {toast && <div className={`app-toast app-toast-${toast.kind}`} role={toast.kind === "error" ? "alert" : "status"} aria-live={toast.kind === "error" ? "assertive" : "polite"}>
      {toast.kind === "success" ? <Check size={18} aria-hidden="true" /> : <CircleAlert size={18} aria-hidden="true" />}
      <span>{toast.message}</span>
      <button type="button" className="app-toast-dismiss" onClick={dismiss} aria-label="Dismiss notification"><X size={16} /></button>
    </div>}
  </ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within a ToastProvider");
  return context;
}
