import { useSyncExternalStore } from 'react';
import { CircleCheck, Info, TriangleAlert } from 'lucide-react';

export interface Toast {
  id: number;
  text: string;
  kind: 'success' | 'info' | 'error';
  action?: { label: string; run: () => void };
}

let toasts: Toast[] = [];
let n = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function dismiss(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

/** Show a short message at the bottom of the screen. */
export function toast(text: string, opts: { kind?: Toast['kind']; action?: Toast['action']; ms?: number } = {}) {
  const t: Toast = { id: ++n, text, kind: opts.kind ?? 'success', action: opts.action };
  toasts = [...toasts.slice(-2), t];
  emit();
  const ms = opts.ms ?? (opts.action ? 8000 : 2600);
  if (ms > 0) window.setTimeout(() => dismiss(t.id), ms);
  return t.id;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => toasts);
  return (
    <div className="toaster" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={'toast ' + t.kind}>
          {t.kind === 'success' ? <CircleCheck /> : t.kind === 'error' ? <TriangleAlert /> : <Info />}
          <span>{t.text}</span>
          {t.action && (
            <button onClick={() => { t.action!.run(); dismiss(t.id); }}>{t.action.label}</button>
          )}
        </div>
      ))}
    </div>
  );
}
