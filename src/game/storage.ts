import { LevelDefinition, LevelObject, ObstacleType, SaveData } from './types';

const SAVE_KEY = 'gd_clone_save_v1';
const CUSTOM_LEVEL_KEY = 'gd_clone_custom_level_v1';

export function getDefaultSaveData(): SaveData {
  return {
    cosmetics: {
      iconId: 'classic',
      paletteIndex: 0,
    },
    muted: false,
    levels: {},
  };
}

export function loadSaveData(): SaveData {
  if (typeof window === 'undefined') return getDefaultSaveData();
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return getDefaultSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      cosmetics: {
        iconId: parsed.cosmetics?.iconId ?? 'classic',
        paletteIndex: parsed.cosmetics?.paletteIndex ?? 0,
      },
      muted: !!parsed.muted,
      levels: parsed.levels ?? {},
    };
  } catch {
    return getDefaultSaveData();
  }
}

export function persistSaveData(data: SaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function createStarterCustomLevel(): LevelDefinition {
  const starterObjects: LevelObject[] = [
    { id: 1, type: 'spike', x: 16, y: 0 },
    { id: 2, type: 'block', x: 24, y: 0, w: 1, h: 1 },
    { id: 3, type: 'block', x: 25, y: 0, w: 1, h: 1 },
    { id: 4, type: 'pad_yellow', x: 32, y: 0 },
    { id: 5, type: 'block', x: 35, y: 2, w: 1, h: 1 },
    { id: 6, type: 'block', x: 36, y: 2, w: 1, h: 1 },
    { id: 7, type: 'block', x: 37, y: 2, w: 1, h: 1 },
    { id: 8, type: 'coin', x: 36, y: 4.5 },
    { id: 9, type: 'spike', x: 43, y: 0 },
    { id: 10, type: 'spike', x: 44, y: 0 },
    { id: 11, type: 'orb_yellow', x: 51, y: 2.5 },
    { id: 12, type: 'spike', x: 50, y: 0 },
    { id: 13, type: 'spike', x: 51, y: 0 },
    { id: 14, type: 'spike', x: 52, y: 0 },
  ];

  return {
    id: 'custom-stage',
    index: 99,
    name: 'My Stage',
    difficulty: '보통',
    stars: 4,
    bpm: 132,
    length: 90,
    ceilingY: 9,
    theme: {
      x: 0,
      bgTop: '#0b2270',
      bgBottom: '#1d4ed8',
      groundTop: '#2563eb',
      groundBottom: '#0a194d',
      accent: '#38bdf8',
    },
    colorTriggers: [],
    objects: starterObjects,
  };
}

export function loadCustomLevel(): LevelDefinition {
  if (typeof window === 'undefined') return createStarterCustomLevel();
  try {
    const raw = window.localStorage.getItem(CUSTOM_LEVEL_KEY);
    if (!raw) return createStarterCustomLevel();
    const parsed = JSON.parse(raw) as LevelDefinition;
    if (!parsed || !Array.isArray(parsed.objects)) return createStarterCustomLevel();
    return parsed;
  } catch {
    return createStarterCustomLevel();
  }
}

export function persistCustomLevel(level: LevelDefinition): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_LEVEL_KEY, JSON.stringify(level));
  } catch {
    // ignore quota errors
  }
}

export interface EditorToolDef {
  id: ObstacleType | 'erase';
  label: string;
  color: string;
  accent?: string;
}

export const EDITOR_TOOLS: EditorToolDef[] = [
  { id: 'block', label: '블록', color: '#1e293b', accent: '#38bdf8' },
  { id: 'spike', label: '가시', color: '#0f172a', accent: '#ffffff' },
  { id: 'spike_down', label: '천장 가시', color: '#0f172a', accent: '#ffffff' },
  { id: 'pad_yellow', label: '점프대(강)', color: '#ffe600' },
  { id: 'pad_pink', label: '점프대(중)', color: '#ff4fd8' },
  { id: 'orb_yellow', label: '오브(강)', color: '#ffe600' },
  { id: 'orb_pink', label: '오브(중)', color: '#ff4fd8' },
  { id: 'orb_blue', label: '중력 오브', color: '#38bdf8' },
  { id: 'saw', label: '톱니바퀴', color: '#94a3b8' },
  { id: 'portal_ship', label: '비행 포탈', color: '#f43f5e' },
  { id: 'portal_ufo', label: 'UFO 포탈', color: '#fb923c' },
  { id: 'portal_cube', label: '큐브 포탈', color: '#22c55e' },
  { id: 'portal_gravity_up', label: '반전 포탈', color: '#facc15' },
  { id: 'portal_gravity_down', label: '정상 포탈', color: '#38bdf8' },
  { id: 'coin', label: '코인', color: '#fbbf24' },
  { id: 'erase', label: '지우개', color: '#ef4444' },
];
