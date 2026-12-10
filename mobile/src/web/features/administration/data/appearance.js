/* eslint-disable */
// Copied from hrms-frontenddev/src/features/administration/data/appearance.js by scripts/sync-web-logic.js. Do not edit here.
import '@/web/setup';
// Appearance: organisation colours, decided by the Super Admin / Admin in Settings → Branding and applied to the
// whole system. Users do not personalise the look (no own font, wallpaper or avatar style).
import { createPersistentStore } from "@/web/lib/persist";

/* ------------------------------ Organisation theme ------------------------------ */
/**
 * @typedef {Object} OrgTheme
 * @property {string} primary
 * @property {string} primaryDark
 * @property {string} gold
 * @property {"compact" | "regular" | "rounded"} radius
 */
export const DEFAULT_ORG_THEME = {
  primary: "#0F6B50",
  primaryDark: "#0B4F3A",
  gold: "#C8A951",
  radius: "regular",
};

export const THEME_PRESETS = [
  { name: "Seereon Emerald", primary: "#0F6B50", primaryDark: "#0B4F3A", gold: "#C8A951" },
  { name: "Royal Blue", primary: "#1D4ED8", primaryDark: "#1E3A8A", gold: "#F59E0B" },
  { name: "Deep Teal", primary: "#0F766E", primaryDark: "#134E4A", gold: "#EAB308" },
  { name: "Indigo Night", primary: "#4F46E5", primaryDark: "#312E81", gold: "#F472B6" },
  { name: "Burgundy", primary: "#9F1239", primaryDark: "#4C0519", gold: "#D4A017" },
  { name: "Graphite", primary: "#334155", primaryDark: "#0F172A", gold: "#22C55E" },
  { name: "Saffron", primary: "#C2410C", primaryDark: "#7C2D12", gold: "#0EA5E9" },
];

export const orgThemeStore = createPersistentStore("seereon.appearance.org.v1", {
  "ORG-1042": { primary: "#7C4A12", primaryDark: "#4A2A08", gold: "#F2B84B", radius: "regular" },
  "ORG-1043": { primary: "#334155", primaryDark: "#0F172A", gold: "#22C55E", radius: "regular" },
});
export const useOrgTheme = (orgId) => ({
  ...DEFAULT_ORG_THEME,
  ...(orgThemeStore.use()[orgId] ?? {}),
});
export const getOrgTheme = (orgId) => ({
  ...DEFAULT_ORG_THEME,
  ...(orgThemeStore.get()[orgId] ?? {}),
});
export const setOrgTheme = (orgId, patch) =>
  orgThemeStore.set((p) => ({
    ...p,
    [orgId]: { ...DEFAULT_ORG_THEME, ...(p[orgId] ?? {}), ...patch },
  }));
export const resetOrgTheme = (orgId) =>
  orgThemeStore.set((p) => {
    const n = { ...p };
    delete n[orgId];
    return n;
  });

/* ------------------------------ Colour helpers ------------------------------ */
export function hexToHsl(hex) {
  const m = hex.replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return [165, 0.75, 0.24];
  const r = parseInt(m[1], 16) / 255,
    g = parseInt(m[2], 16) / 255,
    b = parseInt(m[3], 16) / 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  let h = 0;
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  return [h, s, l];
}
export function hslToHex(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s,
    x = c * (1 - Math.abs(((h / 60) % 2) - 1)),
    m = l - c / 2;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const to = (v) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}
/** Lighter, slightly less saturated version for dark mode so brand colours stay readable on dark surfaces. */
export const forDarkMode = (hex, targetL = 0.68) => {
  const [h, s] = hexToHsl(hex);
  return hslToHex(h, Math.min(0.75, s * 0.9), targetL);
};
export const darken = (hex, by = 0.12) => {
  const [h, s, l] = hexToHsl(hex);
  return hslToHex(h, s, Math.max(0.08, l - by));
};
export const isValidHex = (v) => /^#([0-9a-f]{6})$/i.test(v.trim());

/* ------------------------------ Images ------------------------------ */
/** Downscale an image file to a compact JPEG data URL (keeps localStorage small). */
export function fileToDataUrl(file, maxW = 1920, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
