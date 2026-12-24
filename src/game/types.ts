export type GamePhase = 'title' | 'playing' | 'paused' | 'victory';

export type PlayerMode = 'cube' | 'ship' | 'ufo';

export type SpeedKey = 'slow' | 'normal' | 'fast';

export type ObstacleType =
  | 'block'
  | 'slab'
  | 'spike'
  | 'spike_down'
  | 'spike_short'
  | 'saw'
  | 'pad_yellow'
  | 'pad_pink'
  | 'orb_yellow'
  | 'orb_pink'
  | 'orb_blue'
  | 'portal_ship'
  | 'portal_cube'
  | 'portal_ufo'
  | 'portal_gravity_down'
  | 'portal_gravity_up'
  | 'portal_speed_slow'
  | 'portal_speed_normal'
  | 'portal_speed_fast'
  | 'coin';

export interface LevelObject {
  id: number;
  type: ObstacleType;
  /** World X in block units (left edge for blocks, center for orbs/coins/saws) */
  x: number;
  /** World Y in block units measured UP from ground surface (0 = ground floor) */
  y: number;
  /** Width in block units (default 1) */
  w?: number;
  /** Height in block units (default 1) */
  h?: number;
  /** Optional radius for saws (in block units) */
  radius?: number;
}

export interface ColorTrigger {
  x: number;
  bgTop: string;
  bgBottom: string;
  groundTop: string;
  groundBottom: string;
  accent: string;
}

export interface LevelDefinition {
  id: string;
  index: number;
  name: string;
  difficulty: '쉬움' | '보통' | '어려움' | '익스트림';
  stars: number;
  bpm: number;
  /** Total length in block units to reach 100% / finish portal */
  length: number;
  /** Ceiling height in block units (active in ship mode & inverted gravity) */
  ceilingY: number;
  /** Base theme colors */
  theme: ColorTrigger;
  /** Dynamic color shift triggers as player progresses */
  colorTriggers: ColorTrigger[];
  objects: LevelObject[];
}

export interface Checkpoint {
  x: number;
  y: number;
  vy: number;
  mode: PlayerMode;
  gravityDir: 1 | -1;
  speedKey: SpeedKey;
  rotation: number;
}

export interface InputState {
  held: boolean;
  /** Consumed when an orb or fresh-press action fires */
  justPressedBuffer: number;
  /** Pre-landing ground jump buffer */
  jumpBuffer: number;
}

export interface SimEvent {
  type:
    | 'jump'
    | 'ufo_jump'
    | 'land'
    | 'pad_yellow'
    | 'pad_pink'
    | 'orb_yellow'
    | 'orb_pink'
    | 'orb_blue'
    | 'portal_mode'
    | 'portal_gravity'
    | 'portal_speed'
    | 'coin'
    | 'death'
    | 'victory';
  x: number;
  y: number;
  intensity?: number;
  coinId?: number;
}

export interface SimState {
  phase: 'running' | 'dead' | 'complete';
  x: number;
  y: number;
  vy: number;
  mode: PlayerMode;
  /** 1 = normal downward gravity, -1 = inverted upward gravity */
  gravityDir: 1 | -1;
  speedKey: SpeedKey;
  onGround: boolean;
  /** Small edge tolerance timer after walking off a ledge */
  coyoteTimer: number;
  /** Rotation in radians (cube rotates cleanly, ship tilts by velocity) */
  rotation: number;
  /** Visual squash & stretch scale */
  scaleX: number;
  scaleY: number;
  /** Death/respawn sequence timers */
  hitstopTimer: number;
  deadTimer: number;
  deathFlash: number;
  shakeTrauma: number;
  /** Run progress metrics */
  elapsedTime: number;
  attempt: number;
  progress: number;
  bestProgressInRun: number;
  /** Tracked one-shot activations so orbs/pads don't double-fire */
  usedObjectIds: Set<number>;
  collectedCoinIds: Set<number>;
  /** Current camera vertical offset in block units */
  cameraY: number;
  /** Visual pulse 0..1 when hitting pads/portals/beat */
  pulse: number;
  /** Latest physics events for audio & particles (drained each render frame) */
  events: SimEvent[];
  /** Previous position for swept landing checks */
  prevY: number;
  prevX: number;
  /** Last ground contact X for trail drawing */
  lastJumpX: number;
  /** Gravity transition flash */
  portalFlash: number;
  portalFlashColor: string;
}

export type IconShapeId = 'classic' | 'cross' | 'core' | 'arrow' | 'diamond' | 'circuit';

export interface PlayerCosmetics {
  iconId: IconShapeId;
  paletteIndex: number;
}

export interface PaletteOption {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  glow: string;
}

export interface LevelProgress {
  bestPercent: number;
  coins: number[];
  attempts: number;
  completed: boolean;
  bestTime: number | null;
}

export interface SaveData {
  cosmetics: PlayerCosmetics;
  muted: boolean;
  levels: Record<string, LevelProgress>;
}

export interface HudSnapshot {
  phase: GamePhase;
  levelIndex: number;
  levelName: string;
  progress: number;
  bestPercent: number;
  attempt: number;
  practiceMode: boolean;
  checkpointCount: number;
  coinsCollected: number;
  elapsedTime: number;
  mode: PlayerMode;
  muted: boolean;
  newBest: boolean;
}
