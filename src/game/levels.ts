import { LevelDefinition, LevelObject, ObstacleType } from './types';

function makeBuilder() {
  let nextId = 1;
  const objects: LevelObject[] = [];

  const add = (
    type: ObstacleType,
    x: number,
    y: number,
    extra?: Partial<Omit<LevelObject, 'id' | 'type' | 'x' | 'y'>>
  ) => {
    objects.push({ id: nextId++, type, x, y, ...extra });
  };

  const block = (x: number, y: number, w = 1, h = 1) => add('block', x, y, { w, h });
  const slab = (x: number, y: number, w = 1) => add('slab', x, y, { w, h: 0.45 });
  const spike = (x: number, y = 0) => add('spike', x, y);
  const spikeDown = (x: number, y: number) => add('spike_down', x, y);
  const spikeShort = (x: number, y = 0) => add('spike_short', x, y);
  const spikes = (startX: number, count: number, y = 0) => {
    for (let i = 0; i < count; i++) add('spike', startX + i, y);
  };
  const saw = (x: number, y: number, radius = 0.95) => add('saw', x, y, { radius });
  const padYellow = (x: number, y = 0) => add('pad_yellow', x, y);
  const padPink = (x: number, y = 0) => add('pad_pink', x, y);
  const orbYellow = (x: number, y: number) => add('orb_yellow', x, y);
  const orbPink = (x: number, y: number) => add('orb_pink', x, y);
  const orbBlue = (x: number, y: number) => add('orb_blue', x, y);
  const coin = (x: number, y: number) => add('coin', x, y);
  const portalShip = (x: number, y = 1.0, h = 4.6) => add('portal_ship', x, y, { h });
  const portalCube = (x: number, y = 1.0, h = 4.6) => add('portal_cube', x, y, { h });
  const portalGravUp = (x: number, y = 1.0, h = 4.0) => add('portal_gravity_up', x, y, { h });
  const portalGravDown = (x: number, y = 1.0, h = 4.0) => add('portal_gravity_down', x, y, { h });
  const portalSlow = (x: number, y = 0.8, h = 4.0) => add('portal_speed_slow', x, y, { h });
  const portalNormal = (x: number, y = 0.8, h = 4.0) => add('portal_speed_normal', x, y, { h });
  const portalFast = (x: number, y = 0.8, h = 4.0) => add('portal_speed_fast', x, y, { h });

  return {
    objects,
    block,
    slab,
    spike,
    spikeDown,
    spikeShort,
    spikes,
    saw,
    padYellow,
    padPink,
    orbYellow,
    orbPink,
    orbBlue,
    coin,
    portalShip,
    portalCube,
    portalGravUp,
    portalGravDown,
    portalSlow,
    portalNormal,
    portalFast,
  };
}

/**
 * Level 1: Stereo Pulse (Easy · 128 BPM)
 * Classic opening flow with single/double/triple spikes, stepping pillars,
 * yellow jump pads, yellow orbs, a generous Ship corridor, and an exciting finale.
 * Opening runway is completely safe up to x = 25 (~2.4s at 1x speed).
 */
function buildStereoPulse(): LevelDefinition {
  const b = makeBuilder();

  // Intro single & double spikes (rhythmic pacing)
  b.spike(26, 0);
  b.spike(35, 0);
  b.spike(36, 0);

  // First stair climb with safe flat tops
  b.block(45, 0, 2, 1);
  b.block(49, 0, 2, 2);
  b.block(53, 0, 2, 3);
  b.block(57, 0, 2, 2);
  b.block(61, 0, 2, 1);
  // Subtle coin floating above high middle step
  b.coin(54, 4.4);

  // Ground rhythm + double spikes
  b.spike(71, 0);
  b.spike(72, 0);
  b.spike(80, 0);

  // Stepping block jump with single spike gap
  b.block(88, 0, 2, 1);
  b.spike(90, 0);
  b.spike(91, 0);
  b.block(92, 0, 3, 1);
  b.block(98, 0, 2, 2);
  b.spike(103, 0);
  b.spike(104, 0);

  // Pad bounce up to elevated highway!
  b.padYellow(112, 0);
  b.block(115, 2, 4, 1);
  b.spike(119, 0);
  b.spike(120, 0);
  b.spike(121, 0);
  b.block(122, 2, 4, 1);
  b.spike(123.5, 3); // jump on upper road
  b.block(129, 2, 3, 1);
  b.padYellow(131, 3);
  b.block(135, 4, 4, 1);
  b.coin(137, 6.2);

  // Drop down to Orb section
  b.spike(146, 0);
  b.spike(147, 0);
  b.orbYellow(150.5, 2.2);
  b.spike(150, 0);
  b.spike(151, 0);
  b.spike(152, 0);
  b.block(155, 0, 3, 2);

  // Second orb sequence over wider spike pit
  b.spikes(160, 4, 0);
  b.orbYellow(161.5, 3.0);
  b.block(165, 1, 3, 1);
  b.spikes(171, 2, 0);
  b.block(176, 0, 2, 1);
  b.block(181, 0, 2, 2);
  b.spike(183, 0);
  b.spike(184, 0);

  // === SHIP PORTAL SECTION ===
  b.portalShip(191, 0.5, 7.5);
  // Generous floating columns to weave through
  b.block(204, 0, 2, 2.2);
  b.block(214, 5.8, 2, 3.2);
  b.block(224, 0, 2, 2.8);
  b.block(224, 6.4, 2, 2.6);
  b.saw(235, 4.2, 1.0);
  b.block(245, 0, 2, 2.0);
  b.block(245, 5.8, 2, 3.2);
  b.coin(246, 3.9);
  b.block(256, 0, 2, 3.0);
  b.block(256, 6.7, 2, 2.3);
  b.saw(266, 2.8, 0.95);
  b.saw(266, 6.9, 0.95);

  // Return to Cube!
  b.portalCube(275, 0.5, 7.5);

  // Clean landing beat + finale gauntlet
  b.spike(288, 0);
  b.block(294, 0, 2, 1);
  b.spike(296, 0);
  b.spike(297, 0);
  b.block(298, 0, 2, 1);

  // Iconic Triple Spike moment (with generous spacing before/after!)
  b.spikes(309, 3, 0);

  // Final rhythmic hop & pad climb to finish line
  b.padPink(321, 0);
  b.block(324, 1, 3, 1);
  b.orbYellow(329.5, 2.7);
  b.spikes(328, 3, 0);
  b.block(333, 0, 3, 2);
  b.spike(342, 0);
  b.spike(343, 0);
  b.spikes(352, 2, 0);

  return {
    id: 'stereo-pulse',
    index: 0,
    name: 'Stereo Pulse',
    difficulty: '쉬움',
    stars: 3,
    bpm: 128,
    length: 368,
    ceilingY: 9,
    theme: {
      x: 0,
      bgTop: '#0b2270',
      bgBottom: '#1d4ed8',
      groundTop: '#2563eb',
      groundBottom: '#0a194d',
      accent: '#38bdf8',
    },
    colorTriggers: [
      {
        x: 110,
        bgTop: '#3b0764',
        bgBottom: '#7e22ce',
        groundTop: '#9333ea',
        groundBottom: '#260442',
        accent: '#e879f9',
      },
      {
        x: 190,
        bgTop: '#083344',
        bgBottom: '#0e7490',
        groundTop: '#06b6d4',
        groundBottom: '#04212d',
        accent: '#67e8f9',
      },
      {
        x: 274,
        bgTop: '#172554',
        bgBottom: '#2563eb',
        groundTop: '#3b82f6',
        groundBottom: '#0b163b',
        accent: '#60a5fa',
      },
    ],
    objects: b.objects,
  };
}

/**
 * Level 2: Gravity Drift (Normal · 138 BPM)
 * Introduces Gravity Portals (inverted ceiling running!), Pink Orbs,
 * tighter stairs, and a lively Ship weave.
 */
function buildGravityDrift(): LevelDefinition {
  const b = makeBuilder();

  // Safe runway up to x = 25
  b.spikes(26, 2, 0);
  b.block(34, 0, 2, 1);
  b.padPink(35, 1);
  b.block(38, 2, 3, 1);
  b.spike(43, 0);
  b.spike(44, 0);
  b.block(47, 0, 2, 2);

  // Syncopated orb hop
  b.spikes(52, 3, 0);
  b.orbYellow(53.5, 2.5);
  b.block(57, 1, 3, 1);
  b.orbPink(62.5, 2.6);
  b.spikes(61, 3, 0);
  b.block(66, 0, 3, 1);

  // === INVERTED GRAVITY SECTION ===
  b.portalGravUp(74, 0.5, 6.5);
  // Ceiling starts at y = 9 -> player top rides y = 9, inverted spikes point down at y = 8
  b.spikeDown(87, 8);
  b.spikeDown(96, 8);
  b.spikeDown(97, 8);
  b.block(104, 7, 3, 2);
  b.coin(105.5, 5.2);
  b.spikeDown(112, 8);
  b.spikeDown(113, 8);
  b.block(118, 7, 2, 2);

  // Back to normal gravity
  b.portalGravDown(126, 1.5, 6.5);

  // Energetic Cube run with double spikes & blue orb
  b.spike(138, 0);
  b.spike(139, 0);
  b.padYellow(146, 0);
  b.block(149, 2, 4, 1);
  b.spike(151, 3);
  b.block(156, 2, 3, 1);
  b.spikes(162, 3, 0);
  b.orbYellow(163.5, 3.0);
  b.block(167, 2, 3, 1);
  b.coin(168.5, 4.4);

  // === SHIP CORRIDOR ===
  b.portalShip(178, 0.5, 7.5);
  b.block(190, 0, 2, 2.6);
  b.saw(200, 5.8, 1.1);
  b.block(210, 5.4, 2, 3.6);
  b.block(210, 0, 2, 1.8);
  b.saw(222, 3.0, 1.0);
  b.saw(222, 7.2, 0.85);
  b.block(233, 0, 2, 3.2);
  b.block(233, 6.5, 2, 2.5);
  b.block(244, 0, 2, 1.8);
  b.block(244, 5.2, 2, 3.8);
  b.coin(245, 3.4);
  b.saw(255, 4.3, 1.05);
  b.portalCube(264, 0.5, 7.5);

  // Tight finale with triple spikes & pads
  b.spikes(276, 2, 0);
  b.block(283, 0, 2, 1);
  b.block(287, 0, 2, 2);
  b.spike(291, 0);
  b.spike(292, 0);
  b.spike(293, 0);
  b.padYellow(298, 0);
  b.block(301, 2, 3, 1);
  b.orbPink(306.5, 3.5);
  b.spikes(305, 4, 0);
  b.block(310, 1, 3, 1);
  b.spike(318, 0);
  b.spike(319, 0);
  b.spikes(328, 3, 0);
  b.block(338, 0, 2, 1);
  b.spike(340, 0);
  b.spike(341, 0);
  b.block(342, 0, 2, 1);
  b.spikes(352, 2, 0);

  return {
    id: 'gravity-drift',
    index: 1,
    name: 'Gravity Drift',
    difficulty: '보통',
    stars: 5,
    bpm: 138,
    length: 372,
    ceilingY: 9,
    theme: {
      x: 0,
      bgTop: '#4c0519',
      bgBottom: '#9f1239',
      groundTop: '#e11d48',
      groundBottom: '#2d0310',
      accent: '#fb7185',
    },
    colorTriggers: [
      {
        x: 74,
        bgTop: '#451a03',
        bgBottom: '#b45309',
        groundTop: '#d97706',
        groundBottom: '#2a0f02',
        accent: '#fbbf24',
      },
      {
        x: 178,
        bgTop: '#064e3b',
        bgBottom: '#047857',
        groundTop: '#10b981',
        groundBottom: '#03281e',
        accent: '#34d399',
      },
      {
        x: 264,
        bgTop: '#7f1d1d',
        bgBottom: '#dc2626',
        groundTop: '#ef4444',
        groundBottom: '#350a0a',
        accent: '#fca5a5',
      },
    ],
    objects: b.objects,
  };
}

/**
 * Level 3: Mach Nine (Hard · 148 BPM)
 * Features 2x Speed Portal, rapid orb chains, inverted ceiling sprint,
 * sawblade Ship gauntlet, and dramatic slow→fast drop!
 */
function buildMachNine(): LevelDefinition {
  const b = makeBuilder();

  // Safe runway up to x = 25
  b.spikes(26, 2, 0);
  b.block(33, 0, 2, 1);
  b.spikes(35, 2, 0);
  b.block(37, 0, 2, 2);
  b.spike(43, 0);
  b.spike(44, 0);
  b.spike(45, 0);

  // Double Orb chain
  b.padYellow(52, 0);
  b.block(55, 2, 3, 1);
  b.spikes(59, 4, 0);
  b.orbYellow(60.5, 3.6);
  b.block(64, 2, 2, 1);
  b.spikes(67, 3, 0);
  b.orbPink(68.5, 3.4);
  b.block(72, 1, 3, 1);
  b.coin(73.5, 3.6);

  // === 2X SPEED DROP ===
  b.portalFast(82, 0.5, 6.5);
  b.spikes(96, 2, 0);
  b.block(105, 0, 3, 1);
  b.spikes(108, 2, 0);
  b.block(110, 0, 3, 1);
  b.spikes(121, 3, 0);
  b.padYellow(131, 0);
  b.block(135, 2, 4, 1);
  b.spike(137, 3);
  b.block(143, 2, 4, 1);
  b.spikes(151, 3, 0);
  b.orbYellow(153, 3.2);
  b.block(158, 1, 4, 1);

  // Fast Gravity flip
  b.portalGravUp(168, 0.5, 6.5);
  b.spikeDown(183, 8);
  b.spikeDown(184, 8);
  b.block(193, 7, 3, 2);
  b.spikeDown(203, 8);
  b.spikeDown(204, 8);
  b.spikeDown(205, 8);
  b.portalGravDown(214, 1.5, 6.5);
  b.portalNormal(220, 0.5, 6.5);

  // === SHIP GAUNTLET ===
  b.portalShip(228, 0.5, 7.5);
  b.saw(240, 2.8, 0.95);
  b.saw(240, 6.8, 0.95);
  b.block(250, 0, 2, 2.7);
  b.block(250, 6.1, 2, 2.9);
  b.coin(251, 4.4);
  b.saw(261, 4.5, 1.15);
  b.block(272, 0, 2, 3.3);
  b.block(272, 6.7, 2, 2.3);
  b.block(283, 0, 2, 1.9);
  b.block(283, 5.2, 2, 3.8);
  b.saw(294, 3.5, 1.0);
  b.saw(304, 5.5, 1.0);
  b.portalCube(314, 0.5, 7.5);

  // Dramatic 0.5x slow breather before final 2x sprint
  b.portalSlow(324, 0.5, 6.5);
  b.block(332, 0, 2, 1);
  b.spike(337, 0);
  b.coin(337.5, 3.2);
  b.portalFast(344, 0.5, 6.5);

  // Final sprint!
  b.spikes(357, 2, 0);
  b.block(366, 0, 2, 1);
  b.spikes(374, 3, 0);
  b.padYellow(384, 0);
  b.block(388, 2, 4, 1);
  b.spikes(396, 3, 0);
  b.orbYellow(397.5, 3.2);
  b.block(403, 0, 3, 1);
  b.spikes(414, 2, 0);

  return {
    id: 'mach-nine',
    index: 2,
    name: 'Mach Nine',
    difficulty: '어려움',
    stars: 8,
    bpm: 148,
    length: 432,
    ceilingY: 9,
    theme: {
      x: 0,
      bgTop: '#1e1b4b',
      bgBottom: '#312e81',
      groundTop: '#4f46e5',
      groundBottom: '#0f0d2b',
      accent: '#818cf8',
    },
    colorTriggers: [
      {
        x: 82,
        bgTop: '#042f2e',
        bgBottom: '#0f766e',
        groundTop: '#14b8a6',
        groundBottom: '#021a19',
        accent: '#2dd4bf',
      },
      {
        x: 168,
        bgTop: '#4a044e',
        bgBottom: '#a21caf',
        groundTop: '#d946ef',
        groundBottom: '#250228',
        accent: '#f0abfc',
      },
      {
        x: 228,
        bgTop: '#4c0519',
        bgBottom: '#be123c',
        groundTop: '#f43f5e',
        groundBottom: '#26030d',
        accent: '#fda4af',
      },
      {
        x: 344,
        bgTop: '#0c1445',
        bgBottom: '#1e40af',
        groundTop: '#3b82f6',
        groundBottom: '#050924',
        accent: '#93c5fd',
      },
    ],
    objects: b.objects,
  };
}

export const LEVELS: LevelDefinition[] = [
  buildStereoPulse(),
  buildGravityDrift(),
  buildMachNine(),
];

export const PALETTE_OPTIONS = [
  { id: 'gd-classic', name: '클래식 라임', primary: '#7dff00', secondary: '#00e5ff', glow: '#7dff00' },
  { id: 'cobalt-flare', name: '코발트 스카이', primary: '#38bdf8', secondary: '#facc15', glow: '#38bdf8' },
  { id: 'solar-crimson', name: '솔라 크림슨', primary: '#ff3b5c', secondary: '#ffe600', glow: '#ff3b5c' },
  { id: 'violet-pulse', name: '바이올렛 펄스', primary: '#c084fc', secondary: '#2dd4bf', glow: '#c084fc' },
  { id: 'amber-volt', name: '앰버 볼트', primary: '#fbbf24', secondary: '#ffffff', glow: '#fbbf24' },
  { id: 'emerald-mint', name: '에메랄드 민트', primary: '#10b981', secondary: '#fef08a', glow: '#10b981' },
];

export const ICON_OPTIONS: { id: 'classic' | 'cross' | 'core' | 'arrow' | 'diamond' | 'circuit'; name: string }[] = [
  { id: 'classic', name: '클래식' },
  { id: 'cross', name: '크로스' },
  { id: 'core', name: '코어' },
  { id: 'arrow', name: '애로우' },
  { id: 'diamond', name: '다이아' },
  { id: 'circuit', name: '서킷' },
];
