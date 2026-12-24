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
  const portalUfo = (x: number, y = 1.0, h = 4.6) => add('portal_ufo', x, y, { h });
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
    portalUfo,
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

/**
 * Level 4: Sky Saucer (Easy · 130 BPM)
 * Friendly debut of UFO Mode! Smooth Cube warm-up followed by wide, rhythmic UFO hops.
 */
function buildSkySaucer(): LevelDefinition {
  const b = makeBuilder();

  // Gentle Cube warm-up (safe runway to x = 25)
  b.spike(26, 0);
  b.block(35, 0, 2, 1);
  b.spike(44, 0);
  b.spike(45, 0);
  b.padYellow(54, 0);
  b.block(57, 2, 4, 1);
  b.coin(59, 4.4);

  // === UFO DEBUT ===
  b.portalUfo(68, 0.5, 7.5);
  b.block(82, 0, 2, 2.2);
  b.block(93, 5.8, 2, 3.2);
  b.block(104, 0, 2, 2.6);
  b.block(104, 6.6, 2, 2.4);
  b.block(116, 0, 2, 2.0);
  b.block(116, 6.0, 2, 3.0);
  b.coin(117, 4.0);
  b.block(128, 0, 2, 3.2);
  b.saw(140, 4.5, 0.9);
  b.block(152, 5.6, 2, 3.4);
  b.block(164, 0, 2, 2.4);
  b.block(164, 6.4, 2, 2.6);
  b.block(176, 0, 2, 3.0);
  b.saw(188, 6.2, 0.95);
  b.block(200, 0, 2, 2.2);
  b.block(200, 6.2, 2, 2.8);

  // Back to Cube finale
  b.portalCube(212, 0.5, 7.5);
  b.spike(226, 0);
  b.block(234, 0, 2, 1);
  b.spikes(236, 2, 0);
  b.block(238, 0, 2, 1);
  b.padYellow(248, 0);
  b.block(251, 2, 3, 1);
  b.coin(252.5, 4.5);
  b.spikes(262, 2, 0);
  b.block(272, 0, 2, 1);
  b.spikes(282, 2, 0);
  b.spikes(296, 2, 0);

  return {
    id: 'sky-saucer',
    index: 3,
    name: 'Sky Saucer',
    difficulty: '쉬움',
    stars: 4,
    bpm: 130,
    length: 318,
    ceilingY: 9,
    theme: {
      x: 0,
      bgTop: '#431407',
      bgBottom: '#c2410c',
      groundTop: '#f97316',
      groundBottom: '#2b0d04',
      accent: '#fdba74',
    },
    colorTriggers: [
      {
        x: 68,
        bgTop: '#1e1b4b',
        bgBottom: '#4338ca',
        groundTop: '#6366f1',
        groundBottom: '#0f0e29',
        accent: '#fb923c',
      },
      {
        x: 212,
        bgTop: '#064e3b',
        bgBottom: '#059669',
        groundTop: '#10b981',
        groundBottom: '#022c22',
        accent: '#6ee7b7',
      },
    ],
    objects: b.objects,
  };
}

/**
 * Level 5: Neon Orbit (Normal · 136 BPM)
 * Alternating UFO pillars with midair Yellow Orbs and rhythmic Cube steps.
 */
function buildNeonOrbit(): LevelDefinition {
  const b = makeBuilder();

  b.spikes(26, 2, 0);
  b.block(34, 0, 2, 1);
  b.orbYellow(39, 2.3);
  b.spikes(38, 3, 0);
  b.block(43, 1, 3, 1);

  // UFO Orbit Zone
  b.portalUfo(52, 0.5, 7.5);
  b.block(64, 0, 2, 2.8);
  b.block(75, 5.2, 2, 3.8);
  b.block(86, 0, 2, 3.4);
  b.block(86, 6.9, 2, 2.1);
  b.saw(98, 4.2, 1.0);
  b.block(110, 0, 2, 1.9);
  b.block(110, 5.7, 2, 3.3);
  b.coin(111, 3.8);
  b.block(122, 0, 2, 3.1);
  b.block(122, 6.7, 2, 2.3);
  b.block(134, 0, 2, 2.3);
  b.block(134, 5.9, 2, 3.1);
  b.saw(146, 2.9, 0.95);
  b.saw(146, 6.9, 0.95);

  // Brief Cube breather + Orb jump
  b.portalCube(156, 0.5, 7.5);
  b.spike(168, 0);
  b.padYellow(175, 0);
  b.block(178, 2, 3, 1);
  b.orbPink(184, 3.2);
  b.spikes(182, 4, 0);
  b.block(188, 1, 3, 1);
  b.coin(189.5, 3.5);

  // Second UFO Run
  b.portalUfo(198, 0.5, 7.5);
  b.block(212, 0, 2, 2.5);
  b.block(212, 6.3, 2, 2.7);
  b.saw(224, 4.8, 1.05);
  b.block(236, 0, 2, 3.6);
  b.block(236, 7.0, 2, 2.0);
  b.block(248, 0, 2, 1.8);
  b.block(248, 5.5, 2, 3.5);
  b.coin(249, 3.6);
  b.saw(260, 4.2, 1.0);

  b.portalCube(270, 0.5, 7.5);
  b.spikes(284, 2, 0);
  b.block(292, 0, 2, 1);
  b.spikes(294, 2, 0);
  b.block(296, 0, 2, 2);
  b.spikes(306, 3, 0);
  b.spikes(322, 2, 0);

  return {
    id: 'neon-orbit',
    index: 4,
    name: 'Neon Orbit',
    difficulty: '보통',
    stars: 5,
    bpm: 136,
    length: 342,
    ceilingY: 9,
    theme: {
      x: 0,
      bgTop: '#2e1065',
      bgBottom: '#6d28d9',
      groundTop: '#8b5cf6',
      groundBottom: '#170733',
      accent: '#c4b5fd',
    },
    colorTriggers: [
      {
        x: 52,
        bgTop: '#164e63',
        bgBottom: '#0891b2',
        groundTop: '#06b6d4',
        groundBottom: '#082633',
        accent: '#67e8f9',
      },
      {
        x: 198,
        bgTop: '#701a75',
        bgBottom: '#c026d3',
        groundTop: '#d946ef',
        groundBottom: '#320b35',
        accent: '#f5d0fe',
      },
    ],
    objects: b.objects,
  };
}

/**
 * Level 6: Pulse Flip (Normal · 142 BPM)
 * Inverted Gravity UFO & Gravity Orbs mixed with crisp Cube timing.
 */
function buildPulseFlip(): LevelDefinition {
  const b = makeBuilder();

  b.spike(26, 0);
  b.spikes(34, 2, 0);
  b.block(42, 0, 2, 1);
  b.block(47, 0, 2, 2);

  // Enter UFO -> Flip Gravity!
  b.portalUfo(56, 0.5, 7.5);
  b.block(70, 0, 2, 2.4);
  b.block(82, 5.4, 2, 3.6);
  b.portalGravUp(94, 0.5, 7.0);
  b.block(108, 6.2, 2, 2.8);
  b.block(120, 0, 2, 3.1);
  b.saw(132, 4.6, 1.0);
  b.block(144, 6.0, 2, 3.0);
  b.block(144, 0, 2, 2.3);
  b.coin(145, 4.2);
  b.block(156, 5.6, 2, 3.4);
  b.block(168, 0, 2, 2.6);
  b.portalGravDown(178, 0.5, 7.0);
  b.block(192, 0, 2, 2.8);
  b.saw(204, 5.5, 1.05);
  b.block(216, 0, 2, 2.0);
  b.block(216, 5.8, 2, 3.2);
  b.coin(217, 3.9);

  // Cube finale with Blue Gravity Orb & pads
  b.portalCube(228, 0.5, 7.5);
  b.spikes(242, 2, 0);
  b.padYellow(250, 0);
  b.block(253, 2, 4, 1);
  b.spike(255, 3);
  b.spikes(264, 3, 0);
  b.orbYellow(265.5, 3.0);
  b.block(269, 1, 3, 1);
  b.coin(270.5, 3.5);
  b.spikes(279, 2, 0);
  b.block(288, 0, 2, 1);
  b.spikes(290, 2, 0);
  b.block(292, 0, 2, 1);
  b.spikes(305, 3, 0);
  b.spikes(320, 2, 0);

  return {
    id: 'pulse-flip',
    index: 5,
    name: 'Pulse Flip',
    difficulty: '보통',
    stars: 6,
    bpm: 142,
    length: 346,
    ceilingY: 9,
    theme: {
      x: 0,
      bgTop: '#134e4a',
      bgBottom: '#0f766e',
      groundTop: '#14b8a6',
      groundBottom: '#062624',
      accent: '#5eead4',
    },
    colorTriggers: [
      {
        x: 94,
        bgTop: '#713f12',
        bgBottom: '#ca8a04',
        groundTop: '#eab308',
        groundBottom: '#331c08',
        accent: '#fef08a',
      },
      {
        x: 178,
        bgTop: '#0c4a6e',
        bgBottom: '#0284c7',
        groundTop: '#38bdf8',
        groundBottom: '#052233',
        accent: '#bae6fd',
      },
    ],
    objects: b.objects,
  };
}

/**
 * Level 7: Sawstorm (Hard · 146 BPM)
 * Rapid Ship <-> UFO switching through rotating sawblade tunnels!
 */
function buildSawstorm(): LevelDefinition {
  const b = makeBuilder();

  b.spikes(26, 2, 0);
  b.block(34, 0, 2, 1);
  b.spikes(36, 3, 0);
  b.orbYellow(37.5, 2.8);
  b.block(41, 1, 3, 1);

  // Saw Ship Corridor
  b.portalShip(50, 0.5, 7.5);
  b.saw(64, 3.0, 1.0);
  b.saw(64, 7.1, 0.9);
  b.saw(76, 5.2, 1.1);
  b.block(88, 0, 2, 2.6);
  b.block(88, 6.2, 2, 2.8);
  b.coin(89, 4.4);
  b.saw(100, 3.4, 1.05);
  b.saw(112, 6.0, 1.05);

  // Instant switch to UFO Saw Tunnel!
  b.portalUfo(124, 0.5, 7.5);
  b.block(138, 0, 2, 2.8);
  b.saw(149, 5.8, 1.0);
  b.block(160, 0, 2, 2.0);
  b.block(160, 5.8, 2, 3.2);
  b.saw(172, 2.9, 0.95);
  b.saw(172, 6.9, 0.95);
  b.block(184, 0, 2, 3.2);
  b.block(184, 6.8, 2, 2.2);
  b.coin(185, 5.0);
  b.saw(196, 4.5, 1.1);
  b.block(208, 0, 2, 2.2);
  b.block(208, 5.8, 2, 3.2);

  // Back to Ship briefly
  b.portalShip(220, 0.5, 7.5);
  b.saw(234, 4.6, 1.1);
  b.block(246, 0, 2, 2.8);
  b.block(246, 6.4, 2, 2.6);
  b.saw(258, 3.2, 1.0);
  b.coin(258, 6.2);

  // Cube Finale
  b.portalCube(270, 0.5, 7.5);
  b.spikes(284, 2, 0);
  b.padPink(292, 0);
  b.block(295, 1, 3, 1);
  b.spikes(302, 3, 0);
  b.orbYellow(303.5, 2.8);
  b.block(307, 1, 3, 1);
  b.spikes(317, 3, 0);
  b.spikes(331, 2, 0);

  return {
    id: 'sawstorm',
    index: 6,
    name: 'Sawstorm',
    difficulty: '어려움',
    stars: 7,
    bpm: 146,
    length: 356,
    ceilingY: 9,
    theme: {
      x: 0,
      bgTop: '#450a0a',
      bgBottom: '#991b1b',
      groundTop: '#dc2626',
      groundBottom: '#240505',
      accent: '#fca5a5',
    },
    colorTriggers: [
      {
        x: 124,
        bgTop: '#172554',
        bgBottom: '#1d4ed8',
        groundTop: '#3b82f6',
        groundBottom: '#08112e',
        accent: '#fb923c',
      },
      {
        x: 220,
        bgTop: '#3b0764',
        bgBottom: '#7e22ce',
        groundTop: '#a855f7',
        groundBottom: '#1e0333',
        accent: '#e879f9',
      },
    ],
    objects: b.objects,
  };
}

/**
 * Level 8: Hyper Bounce (Hard · 152 BPM)
 * 2x Speed UFO sections with crisp rapid rhythmic tapping!
 */
function buildHyperBounce(): LevelDefinition {
  const b = makeBuilder();

  b.spikes(26, 2, 0);
  b.block(34, 0, 2, 1);
  b.spikes(36, 2, 0);
  b.block(38, 0, 2, 2);
  b.padYellow(45, 2);
  b.block(49, 4, 4, 1);
  b.coin(51, 6.4);

  // 2x Speed UFO Drop!
  b.portalFast(60, 0.5, 7.5);
  b.portalUfo(64, 0.5, 7.5);
  b.block(82, 0, 2, 2.5);
  b.block(98, 5.4, 2, 3.6);
  b.block(114, 0, 2, 3.0);
  b.block(114, 6.6, 2, 2.4);
  b.saw(130, 4.3, 1.05);
  b.block(146, 0, 2, 2.1);
  b.block(146, 5.8, 2, 3.2);
  b.coin(147, 3.9);
  b.block(162, 0, 2, 3.2);
  b.block(162, 6.7, 2, 2.3);
  b.saw(178, 3.0, 0.95);
  b.saw(178, 7.0, 0.95);
  b.block(194, 0, 2, 2.4);
  b.block(194, 6.0, 2, 3.0);

  // Fast Cube Gauntlet
  b.portalCube(208, 0.5, 7.5);
  b.spikes(228, 2, 0);
  b.block(238, 0, 3, 1);
  b.spikes(241, 2, 0);
  b.block(243, 0, 3, 1);
  b.spikes(256, 3, 0);
  b.padYellow(268, 0);
  b.block(272, 2, 4, 1);
  b.coin(274, 4.4);
  b.spikes(282, 3, 0);
  b.orbYellow(284, 3.2);
  b.block(289, 1, 4, 1);
  b.spikes(304, 3, 0);
  b.spikes(322, 2, 0);
  b.portalNormal(332, 0.5, 7.5);
  b.spikes(344, 2, 0);

  return {
    id: 'hyper-bounce',
    index: 7,
    name: 'Hyper Bounce',
    difficulty: '어려움',
    stars: 8,
    bpm: 152,
    length: 368,
    ceilingY: 9,
    theme: {
      x: 0,
      bgTop: '#082f49',
      bgBottom: '#0369a1',
      groundTop: '#0ea5e9',
      groundBottom: '#041826',
      accent: '#38bdf8',
    },
    colorTriggers: [
      {
        x: 60,
        bgTop: '#4c1d95',
        bgBottom: '#7c3aed',
        groundTop: '#a78bfa',
        groundBottom: '#220b45',
        accent: '#fbbf24',
      },
      {
        x: 208,
        bgTop: '#881337',
        bgBottom: '#e11d48',
        groundTop: '#fb7185',
        groundBottom: '#3c0819',
        accent: '#ffe4e6',
      },
    ],
    objects: b.objects,
  };
}

/**
 * Level 9: Starlight Core (Hard · 156 BPM)
 * Triple-mode medley: Cube -> Ship -> Inverted UFO -> 2x Cube finale!
 */
function buildStarlightCore(): LevelDefinition {
  const b = makeBuilder();

  b.spikes(26, 2, 0);
  b.block(34, 0, 2, 1);
  b.spikes(36, 3, 0);
  b.orbYellow(37.5, 2.8);
  b.block(41, 2, 2, 1);
  b.spikes(44, 3, 0);
  b.orbPink(45.5, 3.2);
  b.block(49, 1, 3, 1);

  // Ship section
  b.portalShip(58, 0.5, 7.5);
  b.block(72, 0, 2, 2.8);
  b.block(72, 6.4, 2, 2.6);
  b.saw(84, 4.4, 1.05);
  b.block(96, 0, 2, 2.1);
  b.block(96, 5.6, 2, 3.4);
  b.coin(97, 3.8);
  b.saw(108, 3.1, 0.95);
  b.saw(108, 6.8, 0.95);

  // Inverted Gravity UFO section!
  b.portalUfo(122, 0.5, 7.5);
  b.portalGravUp(126, 0.5, 7.5);
  b.block(142, 6.0, 2, 3.0);
  b.block(154, 0, 2, 3.1);
  b.saw(166, 4.8, 1.05);
  b.block(178, 6.2, 2, 2.8);
  b.block(178, 0, 2, 2.4);
  b.coin(179, 4.3);
  b.block(190, 5.8, 2, 3.2);
  b.block(202, 0, 2, 2.8);
  b.portalGravDown(214, 0.5, 7.5);

  // Dramatic 2x Cube Finale
  b.portalCube(224, 0.5, 7.5);
  b.portalFast(228, 0.5, 7.5);
  b.spikes(246, 2, 0);
  b.padYellow(256, 0);
  b.block(260, 2, 4, 1);
  b.spike(262, 3);
  b.block(268, 2, 4, 1);
  b.spikes(276, 3, 0);
  b.orbYellow(278, 3.2);
  b.block(283, 1, 4, 1);
  b.coin(285, 3.5);
  b.spikes(298, 3, 0);
  b.block(312, 0, 3, 1);
  b.spikes(315, 2, 0);
  b.block(317, 0, 3, 1);
  b.spikes(332, 3, 0);
  b.spikes(352, 2, 0);

  return {
    id: 'starlight-core',
    index: 8,
    name: 'Starlight Core',
    difficulty: '어려움',
    stars: 9,
    bpm: 156,
    length: 378,
    ceilingY: 9,
    theme: {
      x: 0,
      bgTop: '#0f172a',
      bgBottom: '#1e3a8a',
      groundTop: '#2563eb',
      groundBottom: '#050914',
      accent: '#93c5fd',
    },
    colorTriggers: [
      {
        x: 122,
        bgTop: '#4a044e',
        bgBottom: '#86198f',
        groundTop: '#d946ef',
        groundBottom: '#210224',
        accent: '#f0abfc',
      },
      {
        x: 224,
        bgTop: '#7c2d12',
        bgBottom: '#ea580c',
        groundTop: '#f97316',
        groundBottom: '#331206',
        accent: '#fed7aa',
      },
    ],
    objects: b.objects,
  };
}

/**
 * Level 10: Cosmic Apex (Extreme · 162 BPM)
 * Grand Finale combining every single mechanic: Cube, Ship, UFO, Gravity Flips,
 * 0.5x slow breathers, 2x speed drops, sawblades, orb chains, and triple spikes!
 */
function buildCosmicApex(): LevelDefinition {
  const b = makeBuilder();

  // Safe warm-up runway up to x = 25
  b.spikes(26, 2, 0);
  b.block(34, 0, 2, 1);
  b.spikes(36, 3, 0);
  b.block(39, 0, 2, 2);
  b.spikes(46, 3, 0);

  // Rapid Orb Chain
  b.padYellow(54, 0);
  b.block(57, 2, 3, 1);
  b.spikes(61, 4, 0);
  b.orbYellow(62.5, 3.6);
  b.block(66, 2, 2, 1);
  b.spikes(69, 3, 0);
  b.orbPink(70.5, 3.4);
  b.block(74, 1, 3, 1);
  b.coin(75.5, 3.8);

  // === 2X SPEED UFO GAUNTLET ===
  b.portalFast(84, 0.5, 7.5);
  b.portalUfo(88, 0.5, 7.5);
  b.block(106, 0, 2, 2.7);
  b.block(106, 6.4, 2, 2.6);
  b.saw(120, 4.4, 1.05);
  b.block(136, 0, 2, 2.0);
  b.block(136, 5.6, 2, 3.4);
  b.portalGravUp(150, 0.5, 7.5);
  b.block(168, 6.1, 2, 2.9);
  b.block(168, 0, 2, 2.3);
  b.coin(169, 4.2);
  b.saw(184, 4.6, 1.05);
  b.block(200, 5.8, 2, 3.2);
  b.portalGravDown(214, 0.5, 7.5);

  // === SHIP SAW CORRIDOR ===
  b.portalShip(224, 0.5, 7.5);
  b.saw(240, 3.0, 1.0);
  b.saw(240, 7.0, 0.95);
  b.block(256, 0, 2, 2.8);
  b.block(256, 6.4, 2, 2.6);
  b.saw(272, 4.7, 1.15);
  b.block(288, 0, 2, 2.0);
  b.block(288, 5.5, 2, 3.5);
  b.coin(289, 3.7);
  b.saw(304, 3.3, 1.0);

  // === 0.5X BREATHER ===
  b.portalCube(318, 0.5, 7.5);
  b.portalSlow(324, 0.5, 7.5);
  b.block(334, 0, 2, 1);
  b.spike(340, 0);

  // === FINAL 2X CROWN SPRINT ===
  b.portalFast(348, 0.5, 7.5);
  b.spikes(364, 3, 0);
  b.padYellow(376, 0);
  b.block(380, 2, 4, 1);
  b.spike(382, 3);
  b.spikes(390, 3, 0);
  b.orbYellow(392, 3.3);
  b.block(397, 1, 4, 1);
  b.spikes(412, 3, 0);
  b.spikes(428, 3, 0);

  return {
    id: 'cosmic-apex',
    index: 9,
    name: 'Cosmic Apex',
    difficulty: '익스트림',
    stars: 10,
    bpm: 162,
    length: 452,
    ceilingY: 9,
    theme: {
      x: 0,
      bgTop: '#09051d',
      bgBottom: '#3b0764',
      groundTop: '#7e22ce',
      groundBottom: '#050210',
      accent: '#f0abfc',
    },
    colorTriggers: [
      {
        x: 84,
        bgTop: '#4c0519',
        bgBottom: '#be123c',
        groundTop: '#f43f5e',
        groundBottom: '#26020c',
        accent: '#fbbf24',
      },
      {
        x: 224,
        bgTop: '#042f2e',
        bgBottom: '#0d9488',
        groundTop: '#14b8a6',
        groundBottom: '#021a19',
        accent: '#99f6e4',
      },
      {
        x: 348,
        bgTop: '#172554',
        bgBottom: '#2563eb',
        groundTop: '#60a5fa',
        groundBottom: '#070f2b',
        accent: '#7dff00',
      },
    ],
    objects: b.objects,
  };
}

export const LEVELS: LevelDefinition[] = [
  buildStereoPulse(),
  buildGravityDrift(),
  buildMachNine(),
  buildSkySaucer(),
  buildNeonOrbit(),
  buildPulseFlip(),
  buildSawstorm(),
  buildHyperBounce(),
  buildStarlightCore(),
  buildCosmicApex(),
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
