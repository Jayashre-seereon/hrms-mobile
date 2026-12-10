/**
 * The files under src/web are copied from the web app (`npm run sync:web`). The web keeps its session and settings
 * in the browser's localStorage; phones have none, so this gives them the same interface, kept in a file on the device.
 * (The file was renamed from sample-data.json when the sample screens were removed, so old sample records are dropped.)
 */
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

function deviceStorage() {
  const file = new File(Paths.document, 'web-state.json');
  let data = {};
  try {
    if (file.exists) data = JSON.parse(file.textSync()) ?? {};
  } catch {
    // unreadable file: start again empty
  }
  let timer = null;
  const saveSoon = () => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      try {
        if (!file.exists) file.create();
        file.writeSync(JSON.stringify(data));
      } catch (e) {
        console.warn('Settings could not be saved on this device.', e);
      }
    }, 250);
  };
  return {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
      saveSoon();
    },
    removeItem: (key) => {
      delete data[key];
      saveSoon();
    },
    clear: () => {
      data = {};
      saveSoon();
    },
    key: (index) => Object.keys(data)[index] ?? null,
    get length() {
      return Object.keys(data).length;
    },
  };
}

if (Platform.OS !== 'web') {
  if (!globalThis.localStorage) {
    Object.defineProperty(globalThis, 'localStorage', { value: deviceStorage(), configurable: true });
  }
  // The web stores listen for changes made in other browser tabs; an app has none.
  if (typeof window !== 'undefined' && !window.addEventListener) {
    window.addEventListener = () => {};
    window.removeEventListener = () => {};
  }
}
