import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Icon } from "../components/Icon";

type Show = (message: string, kind?: "success" | "error") => void;
const ToastContext = createContext<Show>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; kind: "success" | "error" } | null>(null);
  const show = useCallback<Show>((message, kind = "success") => setToast({ message, kind }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.kind === "error" ? 6000 : 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" aria-live="polite" className="fixed bottom-20 sm:bottom-6 inset-x-4 sm:left-auto sm:right-6 z-[60] flex justify-end pointer-events-none">
        {toast && (
          <div className="px-5 py-3.5 rounded-DEFAULT bg-light-secondary text-light-on-secondary shadow-[0_12px_32px_rgba(15,27,45,0.22)] flex items-center gap-3 max-w-md">
            <Icon name={toast.kind === "error" ? "error" : "check_circle"} fill className={`text-[20px] ${toast.kind === "error" ? "text-red-400" : "text-teal-green"}`} />
            <span className="font-label text-label-lg">{toast.message}</span>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
