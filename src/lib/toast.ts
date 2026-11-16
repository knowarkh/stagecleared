import { haptics } from './haptics';

export type ToastType = 'success' | 'info' | 'error' | 'warning';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  imageUrl?: string;
  action?: ToastAction;
  duration?: number;
  createdAt: number;
}

export interface ToastOptions {
  type?: ToastType;
  description?: string;
  imageUrl?: string;
  action?: ToastAction;
  duration?: number;
}

type ToastListener = (toasts: ToastItem[]) => void;

let toasts: ToastItem[] = [];
const listeners = new Set<ToastListener>();

function notify() {
  listeners.forEach((listener) => listener([...toasts]));
}

/**
 * Supprime un toast par son identifiant
 */
export function dismissToast(id: string) {
  toasts = toasts.filter((t) => t.id !== id);
  notify();
}

/**
 * Émet une notification toast
 */
export function toast(title: string, options: ToastOptions = {}): string {
  const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const item: ToastItem = {
    id,
    type: options.type || 'info',
    title,
    description: options.description,
    imageUrl: options.imageUrl,
    action: options.action,
    duration: options.duration ?? 4000,
    createdAt: Date.now(),
  };

  // Feedback haptique réservé aux confirmations et alertes importantes (succès / erreur / warning)
  if (item.type === 'success') {
    haptics.success();
  } else if (item.type === 'error' || item.type === 'warning') {
    haptics.warning();
  }

  toasts = [item, ...toasts.slice(0, 4)]; // Max 5 toasts simultanés
  notify();

  if (item.duration && item.duration > 0) {
    setTimeout(() => {
      dismissToast(id);
    }, item.duration);
  }

  return id;
}

toast.success = (title: string, options: Omit<ToastOptions, 'type'> = {}) =>
  toast(title, { ...options, type: 'success' });

toast.error = (title: string, options: Omit<ToastOptions, 'type'> = {}) =>
  toast(title, { ...options, type: 'error' });

toast.info = (title: string, options: Omit<ToastOptions, 'type'> = {}) =>
  toast(title, { ...options, type: 'info' });

toast.warning = (title: string, options: Omit<ToastOptions, 'type'> = {}) =>
  toast(title, { ...options, type: 'warning' });

/**
 * Souscrit aux changements de la liste de toasts
 */
export function subscribeToasts(listener: ToastListener): () => void {
  listeners.add(listener);
  listener([...toasts]);
  return () => {
    listeners.delete(listener);
  };
}
