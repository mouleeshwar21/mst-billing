export type MstThemeId =
  | 'emerald-mango'
  | 'alphonso-saffron'
  | 'royal-indigo'
  | 'classic-paper'
  | 'midnight-dark';

export type MstGlassMode = 'frosted' | 'solid';
export type MstDensityMode = 'comfortable' | 'compact';

export interface MstThemeDefinition {
  id: MstThemeId;
  name: string;
  kannadaName: string;
  badge: string;
  description: string;
  isDark: boolean;
  swatches: [string, string, string, string];
  preview: {
    canvas: string;
    shell: string;
    card: string;
    accent: string;
    text: string;
    mutedText: string;
  };
}

export const DEFAULT_THEME_ID: MstThemeId = 'alphonso-saffron';
export const DEFAULT_GLASS_MODE: MstGlassMode = 'frosted';
export const DEFAULT_DENSITY_MODE: MstDensityMode = 'comfortable';

export const STORAGE_THEME_KEY = 'mst_software_theme_v1';
export const STORAGE_DEFAULT_THEME_KEY = 'mst_software_default_theme_v1';
export const STORAGE_THEME_MIGRATED_KEY = 'mst_theme_default_saffron_v1';
export const STORAGE_GLASS_KEY = 'mst_software_glass_v1';
export const STORAGE_DENSITY_KEY = 'mst_software_density_v1';

export const MST_THEMES: MstThemeDefinition[] = [
  {
    id: 'emerald-mango',
    name: 'Emerald & Mango Gold',
    kannadaName: 'ಪಚ್ಚೆ ಮತ್ತು ಮಾವಿನ ಚಿನ್ನ',
    badge: 'Signature',
    description:
      'Signature deep forest emerald navigation with sunlit sage-pearl glass and warm mango-gold highlights.',
    isDark: false,
    swatches: ['#102b24', '#d97706', '#eef1ec', '#10b981'],
    preview: {
      canvas: '#eef1ec',
      shell: '#102b24',
      card: '#ffffff',
      accent: '#f59e0b',
      text: '#0f172a',
      mutedText: '#64748b',
    },
  },
  {
    id: 'alphonso-saffron',
    name: 'Alphonso Saffron Sun',
    kannadaName: 'ಆಲ್ಫೋನ್ಸೊ ಕೇಸರಿ',
    badge: 'Default',
    description:
      'Roasted teak shell, warm ivory parchment canvas, and ripe saffron-amber tones crafted for bright yard daylight.',
    isDark: false,
    swatches: ['#3b1b0a', '#ea580c', '#fbf6ec', '#f59e0b'],
    preview: {
      canvas: '#fbf6ec',
      shell: '#3b1b0a',
      card: '#fffdf9',
      accent: '#ea580c',
      text: '#291509',
      mutedText: '#785a43',
    },
  },
  {
    id: 'royal-indigo',
    name: 'Srinivasapur Royal Khata',
    kannadaName: 'ರಾಯಲ್ ಖಾತಾ ನೀಲಿ',
    badge: 'Ledger',
    description:
      'Classic Indian APMC account-book navy & cobalt styling paired with crisp cool-alabaster billing cards.',
    isDark: false,
    swatches: ['#0f2447', '#2563eb', '#eef3fa', '#f59e0b'],
    preview: {
      canvas: '#eef3fa',
      shell: '#0f2447',
      card: '#ffffff',
      accent: '#2563eb',
      text: '#0f172a',
      mutedText: '#475569',
    },
  },
  {
    id: 'classic-paper',
    name: 'Classic Paper Ledger',
    kannadaName: 'ಕ್ಲಾಸಿಕ್ ಬಿಳಿ ಕಾಗದ',
    badge: 'High Contrast',
    description:
      'Crisp ink-charcoal shell over clean neutral paper surfaces for rapid counter billing and effortless readability.',
    isDark: false,
    swatches: ['#18181b', '#059669', '#f8fafc', '#d97706'],
    preview: {
      canvas: '#f4f4f5',
      shell: '#18181b',
      card: '#ffffff',
      accent: '#059669',
      text: '#09090b',
      mutedText: '#52525b',
    },
  },
  {
    id: 'midnight-dark',
    name: 'Midnight Mandi Dark',
    kannadaName: 'ಮಧ್ಯರಾತ್ರಿ ಡಾರ್ಕ್ ಥೀಮ್',
    badge: 'Dark Mode',
    description:
      'Deep obsidian-pine dark workspace with glowing mango-gold figures for low-light night weighment and ledger closing.',
    isDark: true,
    swatches: ['#07110e', '#11221d', '#fbbf24', '#34d399'],
    preview: {
      canvas: '#08110e',
      shell: '#0d221c',
      card: '#11211c',
      accent: '#fbbf24',
      text: '#f1f5f9',
      mutedText: '#94a3b8',
    },
  },
];

export function isValidThemeId(id: string | null | undefined): id is MstThemeId {
  return Boolean(id && MST_THEMES.some((t) => t.id === id));
}

export function getThemeDefinition(id: string | null | undefined): MstThemeDefinition {
  return MST_THEMES.find((t) => t.id === id) || getThemeDefinitionByIdSafe(DEFAULT_THEME_ID);
}

function getThemeDefinitionByIdSafe(id: MstThemeId): MstThemeDefinition {
  return MST_THEMES.find((t) => t.id === id) || MST_THEMES[0];
}

export function getStoredDefaultThemeId(): MstThemeId {
  try {
    const savedDefault = localStorage.getItem(STORAGE_DEFAULT_THEME_KEY);
    if (isValidThemeId(savedDefault)) {
      return savedDefault;
    }
  } catch {
    // ignore storage read errors
  }
  return DEFAULT_THEME_ID;
}

export function getStoredThemeId(): MstThemeId {
  try {
    const migrated = localStorage.getItem(STORAGE_THEME_MIGRATED_KEY);
    if (!migrated) {
      localStorage.setItem(STORAGE_THEME_MIGRATED_KEY, '1');
      if (!isValidThemeId(localStorage.getItem(STORAGE_DEFAULT_THEME_KEY))) {
        localStorage.setItem(STORAGE_DEFAULT_THEME_KEY, DEFAULT_THEME_ID);
      }
      localStorage.setItem(STORAGE_THEME_KEY, DEFAULT_THEME_ID);
      return DEFAULT_THEME_ID;
    }
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (isValidThemeId(saved)) {
      return saved;
    }
  } catch {
    // ignore storage read errors
  }
  return getStoredDefaultThemeId();
}

export function getStoredGlassMode(): MstGlassMode {
  try {
    const saved = localStorage.getItem(STORAGE_GLASS_KEY);
    if (saved === 'frosted' || saved === 'solid') return saved;
  } catch {
    // ignore
  }
  return DEFAULT_GLASS_MODE;
}

export function getStoredDensityMode(): MstDensityMode {
  try {
    const saved = localStorage.getItem(STORAGE_DENSITY_KEY);
    if (saved === 'comfortable' || saved === 'compact') return saved;
  } catch {
    // ignore
  }
  return DEFAULT_DENSITY_MODE;
}

export function applyThemeToDocument(
  themeId: MstThemeId,
  glassMode: MstGlassMode = DEFAULT_GLASS_MODE,
  densityMode: MstDensityMode = DEFAULT_DENSITY_MODE
): void {
  if (typeof document === 'undefined') return;
  const theme = getThemeDefinition(themeId);
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.dataset.glass = glassMode;
  root.dataset.density = densityMode;
  root.classList.toggle('dark', theme.isDark);
}
