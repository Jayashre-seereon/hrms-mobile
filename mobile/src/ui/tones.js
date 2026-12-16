/**
 * Fixed icon colours, [ink, soft background] for light and dark mode. Only for icons and small pills that carry a
 * meaning (present = green, absent = red, …); surfaces stay neutral. Green / red are the attendance calendar's.
 */
const TONES = {
  green: { light: ['#047857', '#E3F5EC'], dark: ['#34D399', '#0F2E24'] },
  red: { light: ['#DC2626', '#FDECEC'], dark: ['#F87171', '#3A1414'] },
  orange: { light: ['#C2410C', '#FDEEE5'], dark: ['#FB923C', '#33200F'] },
  blue: { light: ['#1D4ED8', '#E8EFFE'], dark: ['#60A5FA', '#0F1D33'] },
  violet: { light: ['#7C3AED', '#F1EBFE'], dark: ['#A78BFA', '#221933'] },
  teal: { light: ['#0F766E', '#E3F4F2'], dark: ['#2DD4BF', '#0D2B28'] },
  gold: { light: ['#8A6100', '#F7EFD9'], dark: ['#F2CD6F', '#2E2914'] },
  slate: { light: ['#475569', '#EEF1F5'], dark: ['#A3B1C2', '#1B2129'] },
};

/** `[ink, soft]` of a tone in the current mode: `const [fg, bg] = tone(c, 'green')`. */
export const tone = (c, name) => (TONES[name] ?? TONES.slate)[c.isDark ? 'dark' : 'light'];
