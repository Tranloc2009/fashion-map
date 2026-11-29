import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { DESIGN_TOKENS } from '../../config/designTokens';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'neutral' | 'success' | 'error';
}

interface ToastContextValue {
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
}

const ToastContext = createContext<ToastContextValue>({
  pushToast: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'neutral') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4000);
  }, []);

  const contextValue = useMemo(() => ({ pushToast }), [pushToast]);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const toneStyle =
              toast.tone === 'error'
                ? 'bg-[#FF3D9A] text-white border-[#151322] shadow-[4px_4px_0px_#151322]'
                : toast.tone === 'success'
                ? 'bg-[#151322] text-[#D7FF38] border-[#D7FF38] shadow-[0_12px_32px_rgba(121,46,255,0.28)]'
                : 'bg-white text-[#151322] border-[#792EFF] shadow-[0_12px_28px_rgba(121,46,255,0.18)]';
            return (
              <motion.div
                key={toast.id}
                role="status"
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.18, ease: DESIGN_TOKENS.motion.editorialEase }}
                className={`pointer-events-auto flex items-center justify-between gap-2 rounded-2xl border-2 pl-4 pr-1.5 py-1.5 text-sm font-semibold ${toneStyle}`}
              >
                <span className="py-1.5 leading-snug">{toast.message}</span>
                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl opacity-80 hover:opacity-100 cursor-pointer shrink-0 transition-opacity"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
