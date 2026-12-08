const palettes = {
  dark: {
    primary: '#4B70DB',
    danger: '#B91C1C',
    success: '#15803D',
    warning: '#B45309',
    background: '#0F1218',
    card: '#181D27',
    text: '#EEF1F6',
    textMuted: '#9AA5B8',
    border: '#262E3D',
    surfaceMuted: '#1E2533',
    accentSurface: '#242D44',
    secondary: '#344054',
  },
  light: {
    primary: '#1E6FEB',
    danger: '#E5484D',
    success: '#2E9E5B',
    warning: '#F5A623',
    background: '#F4F6FA',
    card: '#FFFFFF',
    text: '#1B2430',
    textMuted: '#6B7684',
    border: '#E1E5EB',
    surfaceMuted: '#F8FAFC',
    accentSurface: '#EEF4FF',
    secondary: '#64748B',
  },
};

export const colors = { ...palettes.dark };

export function setColorPalette(theme) {
  Object.assign(colors, palettes[theme === 'light' ? 'light' : 'dark']);
}
