export const DESIGN_TOKENS = {
  brand: {
    name: 'LOCALFIT',
    market: 'Ho Chi Minh City, Vietnam',
    direction: 'Dopamine Design × Y2K Streetwear × Neo-Brutalism × Colorful Editorial × Urban Discovery',
  },
  colors: {
    // Primary Dopamine Accents
    electricPurple: '#792EFF',
    hotPink: '#FF3D9A',
    electricBlue: '#245BFF',
    tangerine: '#FF6B24',
    acidLime: '#D7FF38',
    cyberCyan: '#20DFFF',
    violet: '#B34DFF',
    solarAmber: '#FFB52E',

    // Neutrals & Surfaces
    canvas: '#F8F7FF',
    surface: '#FFFFFF',
    surfaceMuted: '#F0ECFF',
    deepBlack: '#151322',
    darkSurface: '#211D31',
    ink: '#151322',
    inkMuted: '#4A4461',
    inkSubtle: '#6E6787',
    hairline: '#DDD6F6',
    accent: '#792EFF',
    accentHover: '#621CE6',
    cobalt: '#245BFF',

    semantic: {
      success: '#15803D',
      warning: '#C2410C',
      error: '#DC2626',
      info: '#245BFF',
    },

    // Part 6 Map Category Markers (exact Dopamine hexes)
    categoryMarkers: {
      vintage: '#FF6B24',
      thrift: '#D7FF38',
      secondhand: '#20DFFF',
      streetwear: '#151322',
      'local-brand': '#FF3D9A',
      'avant-garde': '#792EFF',
    },
  },
  gradients: {
    PURPLE_PINK: 'linear-gradient(135deg, #792EFF 0%, #FF3D9A 100%)',
    BLUE_CYAN: 'linear-gradient(135deg, #245BFF 0%, #20DFFF 100%)',
    ORANGE_PINK: 'linear-gradient(135deg, #FF6B24 0%, #FF3D9A 100%)',
    PURPLE_BLUE: 'linear-gradient(135deg, #B34DFF 0%, #245BFF 100%)',
    LIME_ORANGE: 'linear-gradient(135deg, #D7FF38 0%, #FFB52E 100%)',
  },
  typography: {
    display: '"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif',
    body: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    scale: {
      heroDesktop: 'clamp(4rem, 7vw, 7rem)',
      heroMobile: 'clamp(2.625rem, 12vw, 4rem)',
      hero: 'clamp(2.625rem, 7vw, 7rem)',
      sectionDesktop: 'clamp(2.5rem, 4vw, 3.5rem)',
      sectionMobile: 'clamp(1.75rem, 6.5vw, 2.25rem)',
      h1: 'clamp(2rem, 4vw, 3.25rem)',
      h2: '1.5rem',
      h3: '1.125rem',
      body: '1rem',
      meta: '0.75rem',
    },
  },
  spacing: {
    pageGutterMobile: '1rem',
    pageGutterDesktop: '2rem',
    sectionGap: '4rem',
    cardPadding: '1.25rem',
  },
  radii: {
    sm: '0.5rem',
    md: '0.875rem',
    lg: '1.25rem',
    xl: '1.5rem',
    sheet: '1.5rem',
    pill: '9999px',
  },
  shadows: {
    hairline: '0 0 0 1px rgba(21, 19, 34, 0.1)',
    elevated: '0 12px 32px rgba(21, 19, 34, 0.14)',
    purple: '0 12px 32px rgba(121, 46, 255, 0.20)',
    pink: '0 12px 32px rgba(255, 61, 154, 0.20)',
    blue: '0 12px 32px rgba(36, 91, 255, 0.18)',
    brutal: '4px 4px 0px #151322',
    brutalLg: '6px 6px 0px #151322',
    sheet: '0 -12px 36px rgba(21, 19, 34, 0.22)',
  },
  focusRing: '0 0 0 2px #FFFFFF, 0 0 0 4px #245BFF',
  motion: {
    editorialEase: [0.16, 1, 0.3, 1] as const,
    fastMs: 150,
    standardMs: 220,
    sheetMs: 240,
  },
  touch: {
    mobileMinPx: 44,
    desktopMinPx: 40,
    mobileStickyCapPercent: 15,
  },
} as const;

export interface CategoryDopamineTheme {
  bg: string;
  bgSoft: string;
  textOnBg: string;
  textAccent: string;
  border: string;
  shadow: string;
  label: string;
}

export const CATEGORY_DOPAMINE_THEME: Record<string, CategoryDopamineTheme> = {
  vintage: {
    bg: '#FF6B24',
    bgSoft: '#FFF1E8',
    textOnBg: '#151322',
    textAccent: '#C2410C',
    border: '#FF6B24',
    shadow: '0 12px 28px rgba(255, 107, 36, 0.20)',
    label: 'Vintage',
  },
  thrift: {
    bg: '#D7FF38',
    bgSoft: '#F7FFE0',
    textOnBg: '#151322',
    textAccent: '#3F6212',
    border: '#B8E600',
    shadow: '0 12px 28px rgba(215, 255, 56, 0.26)',
    label: 'Thrift',
  },
  secondhand: {
    bg: '#20DFFF',
    bgSoft: '#E6FCFF',
    textOnBg: '#151322',
    textAccent: '#0E7490',
    border: '#20DFFF',
    shadow: '0 12px 28px rgba(32, 223, 255, 0.22)',
    label: 'Secondhand',
  },
  streetwear: {
    bg: '#FF3D9A',
    bgSoft: '#FFEAF4',
    textOnBg: '#FFFFFF',
    textAccent: '#BE185D',
    border: '#FF3D9A',
    shadow: '0 12px 28px rgba(255, 61, 154, 0.22)',
    label: 'Streetwear',
  },
  'local-brand': {
    bg: '#792EFF',
    bgSoft: '#F1EAFF',
    textOnBg: '#FFFFFF',
    textAccent: '#621CE6',
    border: '#792EFF',
    shadow: '0 12px 28px rgba(121, 46, 255, 0.22)',
    label: 'Local Brand',
  },
  'avant-garde': {
    bg: '#B34DFF',
    bgSoft: '#F6ECFF',
    textOnBg: '#FFFFFF',
    textAccent: '#7E22CE',
    border: '#B34DFF',
    shadow: '0 12px 28px rgba(179, 77, 255, 0.22)',
    label: 'Avant-Garde',
  },
};

export function getCategoryTheme(categorySlug?: string): CategoryDopamineTheme {
  if (!categorySlug) {
    return CATEGORY_DOPAMINE_THEME['local-brand'];
  }
  return CATEGORY_DOPAMINE_THEME[categorySlug] ?? CATEGORY_DOPAMINE_THEME['local-brand'];
}
