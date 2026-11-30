import { File, Paths } from 'expo-file-system';
import { Appearance, Platform } from 'react-native';
import { create } from 'zustand';
import { readJSON, writeJSON } from './persist';

/**
 * Per-user personalisation (web: features/administration/data/appearance.js): light / dark, avatar style and
 * background wallpaper. Stored on this device only, like the web stores it in the browser. Colours stay as set by
 * the organisation.
 */
export const DEFAULT_PREFS = {
  mode: 'system', // 'system' | 'light' | 'dark'
  avatarStyle: 'photo', // 'photo' | 'initials' | 'gradient' | 'pattern'
  avatarSeed: 1,
  wallpaper: null, // preset id, custom id, or null
  customWallpapers: [], // [{ id, file }] (file name in the app's documents) or [{ id, uri }] on web
  blur: 10,
  dim: 15,
  glass: true,
};
export const MAX_CUSTOM_WALLPAPERS = 5;
const keyFor = (userId) => `hrms.prefs.v1.${String(userId).replace(/[^\w.-]/g, '_')}`;

/** Native controls (date pickers, alerts) follow the chosen mode too. Not available on web. */
function applyMode(mode) {
  if (Platform.OS !== 'web') Appearance.setColorScheme?.(mode === 'system' ? 'unspecified' : mode);
}

export const usePrefs = create((set, get) => ({
  ...DEFAULT_PREFS,
  userId: '',
  /** Loads the signed-in user's choices; '' (signed out) goes back to the defaults. */
  async load(userId) {
    const id = userId ? String(userId) : '';
    set({ ...DEFAULT_PREFS, userId: id });
    const saved = id ? await readJSON(keyFor(id)) : null;
    if (get().userId !== id) return; // another account signed in while reading
    if (saved) set(saved);
    applyMode(get().mode);
  },
  async update(patch) {
    set(patch);
    if ('mode' in patch) applyMode(patch.mode);
    const state = get();
    const { userId } = state;
    const prefs = Object.fromEntries(Object.keys(DEFAULT_PREFS).map((k) => [k, state[k]]));
    if (userId) await writeJSON(keyFor(userId), prefs);
  },
  /** `asset` from the image picker. Native: copied into the app's documents. Web: kept as a data URL. */
  async addWallpaper(asset) {
    const id = `wp-${Date.now().toString(36)}`;
    let entry;
    if (Platform.OS === 'web') {
      entry = { id, uri: asset.base64 ? `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}` : asset.uri };
    } else {
      const file = `${id}.${asset.mimeType === 'image/png' ? 'png' : 'jpg'}`;
      await new File(asset.uri).copy(new File(Paths.document, file));
      entry = { id, file };
    }
    await get().update({ customWallpapers: [...get().customWallpapers, entry], wallpaper: id });
  },
  async removeWallpaper(id) {
    const entry = get().customWallpapers.find((w) => w.id === id);
    if (entry?.file) {
      const file = new File(Paths.document, entry.file);
      if (file.exists) file.delete();
    }
    await get().update({
      customWallpapers: get().customWallpapers.filter((w) => w.id !== id),
      wallpaper: get().wallpaper === id ? null : get().wallpaper,
    });
  },
}));

/** Image URI of a custom wallpaper entry. The documents folder can move between app updates, so it is resolved here. */
export const wallpaperUri = (entry) => entry.uri ?? new File(Paths.document, entry.file).uri;
