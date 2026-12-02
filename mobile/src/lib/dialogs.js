import { create } from 'zustand';

/** Dialogs waiting to be shown in the web preview, oldest first (phones use the native dialog). */
export const useDialogs = create((set) => ({
  queue: [],
  show: (dialog) => set((s) => ({ queue: [...s.queue, dialog] })),
  close: () => set((s) => ({ queue: s.queue.slice(1) })),
}));
