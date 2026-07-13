/** Design tokens — the single source of visual truth. No inline magic values. */
export const theme = {
  colors: {
    bg: '#0E0F13',
    surface: '#171922',
    surfaceAlt: '#1F2230',
    border: '#2A2E3D',
    primary: '#6C5CE7',
    primaryMuted: '#4E43A6',
    text: '#F4F5F7',
    textMuted: '#9AA0B4',
    textFaint: '#6B7185',
    success: '#2ECC71',
    danger: '#E74C6C',
    reaction: '#FF6B81',
  },
  spacing: (n: number) => n * 4,
  radius: { sm: 8, md: 12, lg: 18, pill: 999 },
  font: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 20,
    xl: 28,
  },
} as const;

export type Theme = typeof theme;
