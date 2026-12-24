import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PHYSICS,
  createInitialSimState,
  getSpeedBlocksPerSec,
  stepPhysics,
} from './physics';
import { LEVELS } from './levels';
import { InputState, LevelDefinition } from './types';

function emptyLevel(length = 120, ceilingY = 9): LevelDefinition {
  return {
    id: 'test-empty',
    index: 0,
    name: 'Test',
    difficulty: '쉬움',
    stars: 1,
    bpm: 120,
    length,
    ceilingY,
    theme: {
      x: 0,
      bgTop: '#000',
      bgBottom: '#111',
      groundTop: '#222',
      groundBottom: '#000',
      accent: '#fff',
    },
    colorTriggers: [],
    objects: [],
  };
}

function runSteps(
  sim: ReturnType<typeof createInitialSimState>,
  level: LevelDefinition,
  input: InputState,
  seconds: number
) {
  const steps = Math.round(seconds / PHYSICS.FIXED_DT);
  let lastResult: 'none' | 'respawn' | 'complete' = 'none';
  for (let i = 0; i < steps; i++) {
    lastResult = stepPhysics(sim, level, input, PHYSICS.FIXED_DT);
    if (lastResult !== 'none') break;
  }
  return lastResult;
}

test('cube jump arc matches authentic Geometry Dash feel (height, airtime, distance)', () => {
  const level = emptyLevel(100);
  const sim = createInitialSimState(1);
  const input: InputState = { held: false, justPressedBuffer: 0.1, jumpBuffer: 0.1 };

  let maxY = 0;
  let airborneTime = 0;
  let startX = sim.x;

  for (let i = 0; i < 240; i++) {
    stepPhysics(sim, level, input, PHYSICS.FIXED_DT);
    if (sim.y > maxY) maxY = sim.y;
    if (!sim.onGround) {
      airborneTime += PHYSICS.FIXED_DT;
    } else if (airborneTime > 0.1) {
      break;
    }
  }

  const distance = sim.x - startX;
  assert.ok(maxY >= 2.0 && maxY <= 2.3, `Expected jump apex ~2.13 blocks, got ${maxY.toFixed(3)}`);
  assert.ok(
    airborneTime >= 0.40 && airborneTime <= 0.47,
    `Expected airtime ~0.43s, got ${airborneTime.toFixed(3)}`
  );
  assert.ok(
    distance >= 4.2 && distance <= 4.8,
    `Expected flat jump distance ~4.47 blocks, got ${distance.toFixed(3)}`
  );
});

test('holding jump auto-jumps cleanly on every landing (signature GD hold-to-jump)', () => {
  const level = emptyLevel(100);
  const sim = createInitialSimState(1);
  const input: InputState = { held: true, justPressedBuffer: 0, jumpBuffer: 0 };

  let jumpCount = 0;
  for (let i = 0; i < 240 * 1.1; i++) {
    stepPhysics(sim, level, input, PHYSICS.FIXED_DT);
    while (sim.events.length > 0) {
      const ev = sim.events.pop();
      if (ev?.type === 'jump') jumpCount++;
    }
  }

  assert.ok(jumpCount >= 2, `Expected at least 2 consecutive auto-jumps while holding, got ${jumpCount}`);
});

test('yellow jump orb activates via buffered fresh press in midair', () => {
  const level = emptyLevel(60);
  level.objects.push({ id: 1, type: 'orb_yellow', x: 3.0, y: 2.0 });

  const sim = createInitialSimState(1);
  sim.x = 2.1;
  sim.y = 1.6;
  sim.vy = -6.0;
  sim.onGround = false;
  sim.coyoteTimer = 0;

  const input: InputState = { held: true, justPressedBuffer: PHYSICS.ORB_BUFFER_SEC, jumpBuffer: 0 };
  runSteps(sim, level, input, 0.08);

  assert.ok(sim.usedObjectIds.has(1), 'Yellow orb should have been triggered');
  assert.ok(sim.vy > 8.0, `Expected strong upward velocity after yellow orb, got ${sim.vy.toFixed(2)}`);
});

test('forgiving spike hitbox spares outer corner grazes but kills on center hit', () => {
  // Grazing the very tip / upper-left corner of spike must survive
  const grazeLevel = emptyLevel(40);
  grazeLevel.objects.push({ id: 1, type: 'spike', x: 5.0, y: 0 });
  const simGraze = createInitialSimState(1);
  simGraze.x = 4.05; // right edge at 5.05 (only 0.05 into spike tile)
  simGraze.y = 0.65; // upper air corner of spike triangle
  simGraze.vy = 10;
  simGraze.onGround = false;
  stepPhysics(simGraze, grazeLevel, { held: false, justPressedBuffer: 0, jumpBuffer: 0 });
  assert.equal(simGraze.phase, 'running', 'Grazing outer transparent corner of spike must survive');

  // Running straight into spike center must kill
  const hitLevel = emptyLevel(40);
  hitLevel.objects.push({ id: 1, type: 'spike', x: 5.0, y: 0 });
  const simHit = createInitialSimState(1);
  simHit.x = 4.9;
  simHit.y = 0.0;
  simHit.onGround = true;
  stepPhysics(simHit, hitLevel, { held: false, justPressedBuffer: 0, jumpBuffer: 0 });
  assert.equal(simHit.phase, 'dead', 'Hitting center of spike must kill player');
});

test('solid block allows generous top landing while front collision kills', () => {
  // Landing slightly below top lip (within forgiveness) snaps smoothly to top
  const landLevel = emptyLevel(40);
  landLevel.objects.push({ id: 1, type: 'block', x: 5.0, y: 0, w: 2, h: 1 });
  const simLand = createInitialSimState(1);
  simLand.x = 4.9;
  simLand.y = 0.80; // bottom is 0.20 below top surface (within 0.44 forgiveness)
  simLand.prevY = 0.86;
  simLand.vy = -5.0;
  simLand.onGround = false;
  stepPhysics(simLand, landLevel, { held: false, justPressedBuffer: 0, jumpBuffer: 0 });
  assert.equal(simLand.phase, 'running');
  assert.equal(simLand.y, 1.0);
  assert.equal(simLand.onGround, true);

  // Dead-center wall impact kills
  const crashLevel = emptyLevel(40);
  crashLevel.objects.push({ id: 1, type: 'block', x: 5.0, y: 0, w: 2, h: 2 });
  const simCrash = createInitialSimState(1);
  simCrash.x = 4.6; // center at 5.1, inner box inside block
  simCrash.y = 0.5;
  simCrash.vy = 0;
  simCrash.onGround = true;
  stepPhysics(simCrash, crashLevel, { held: false, justPressedBuffer: 0, jumpBuffer: 0 });
  assert.equal(simCrash.phase, 'dead');
});

test('death sequence runs hitstop then triggers respawn cleanly', () => {
  const level = emptyLevel(40);
  level.objects.push({ id: 1, type: 'spike', x: 5.0, y: 0 });
  const sim = createInitialSimState(1);
  sim.x = 4.9;
  sim.y = 0;

  stepPhysics(sim, level, { held: false, justPressedBuffer: 0, jumpBuffer: 0 });
  assert.equal(sim.phase, 'dead');
  assert.ok(sim.hitstopTimer > 0, 'Hitstop should activate immediately on death');

  const res = runSteps(sim, level, { held: false, justPressedBuffer: 0, jumpBuffer: 0 }, 0.7);
  assert.equal(res, 'respawn', 'Simulation should request instant respawn after death delay');
});

test('ship mode thrusts upward when held, falls when released, and glides safely on floor/ceiling', () => {
  const level = emptyLevel(80, 9);
  const sim = createInitialSimState(1);
  sim.mode = 'ship';
  sim.y = 4.0;
  sim.vy = 0;

  runSteps(sim, level, { held: true, justPressedBuffer: 0, jumpBuffer: 0 }, 0.25);
  assert.ok(sim.y > 4.6 && sim.vy > 0, 'Ship must rise smoothly when holding thrust');

  runSteps(sim, level, { held: false, justPressedBuffer: 0, jumpBuffer: 0 }, 0.6);
  assert.ok(sim.vy < 0 || sim.y === 0, 'Ship must descend smoothly when released');

  // Survive sliding along floor & ceiling
  sim.y = 0;
  runSteps(sim, level, { held: false, justPressedBuffer: 0, jumpBuffer: 0 }, 0.2);
  assert.equal(sim.phase, 'running');
  sim.y = 8.0;
  runSteps(sim, level, { held: true, justPressedBuffer: 0, jumpBuffer: 0 }, 0.2);
  assert.equal(sim.phase, 'running');
});

test('gravity portal inverts gravity cleanly and settles on ceiling', () => {
  const level = emptyLevel(80, 9);
  level.objects.push({ id: 1, type: 'portal_gravity_up', x: 3.0, y: 0, h: 6 });
  const sim = createInitialSimState(1);
  sim.x = 2.4;

  runSteps(sim, level, { held: false, justPressedBuffer: 0, jumpBuffer: 0 }, 1.0);
  assert.equal(sim.gravityDir, -1, 'Gravity must invert after entering yellow gravity portal');
  assert.equal(sim.y, level.ceilingY - 1, 'Cube must rest flush on ceiling when inverted');
  assert.equal(sim.onGround, true);
});

test('all built-in levels have safe 2+ second opening runway and 3 collectible coins', () => {
  const safeMinX = getSpeedBlocksPerSec('normal') * 2.1; // > 21.8 blocks
  for (const level of LEVELS) {
    assert.ok(level.length >= 300, `${level.name} should have substantial length`);
    const coins = level.objects.filter((o) => o.type === 'coin');
    assert.equal(coins.length, 3, `${level.name} must contain exactly 3 coins`);

    for (const obj of level.objects) {
      if (obj.type === 'spike' || obj.type === 'spike_down' || obj.type === 'saw' || obj.type === 'block') {
        assert.ok(
          obj.x >= safeMinX,
          `${level.name} has early hazard/block (${obj.type}) at x=${obj.x}, must be >= ${safeMinX.toFixed(1)}`
        );
      }
    }
  }
});

test('crossing level length completes level with victory event', () => {
  const level = emptyLevel(20);
  const sim = createInitialSimState(1);
  const res = runSteps(sim, level, { held: false, justPressedBuffer: 0, jumpBuffer: 0 }, 2.5);
  assert.equal(res, 'complete');
  assert.equal(sim.phase, 'complete');
  assert.equal(sim.progress, 100);
});

test('ufo mode flaps upward ONLY on fresh rising-edge taps, not continuous hold', () => {
  const level = emptyLevel(80, 9);
  const sim = createInitialSimState(1);
  sim.mode = 'ufo';
  sim.y = 3.0;
  sim.vy = -5.0;
  sim.onGround = false;
  sim.coyoteTimer = 0;

  // Fresh tap triggers instant midair upward impulse
  const tapInput: InputState = { held: true, justPressedBuffer: PHYSICS.ORB_BUFFER_SEC, jumpBuffer: 0 };
  stepPhysics(sim, level, tapInput, PHYSICS.FIXED_DT);
  assert.ok(sim.vy > 12.0, `Expected strong upward UFO flap velocity, got ${sim.vy.toFixed(2)}`);

  // Continuing to hold MUST fall due to gravity (never float continuously like Ship!)
  runSteps(sim, level, tapInput, 0.55);
  assert.ok(sim.vy < 0, `Expected UFO to fall while holding without new tap, got vy=${sim.vy.toFixed(2)}`);
});

test('ufo portal switches player cleanly into ufo mode and supports ceiling/floor glide', () => {
  const level = emptyLevel(60, 9);
  level.objects.push({ id: 1, type: 'portal_ufo', x: 3.0, y: 0.5, h: 6.5 });
  const sim = createInitialSimState(1);
  sim.x = 2.4;

  runSteps(sim, level, { held: false, justPressedBuffer: 0, jumpBuffer: 0 }, 0.35);
  assert.equal(sim.mode, 'ufo', 'Orange UFO portal should switch mode to ufo');
  assert.equal(sim.phase, 'running');

  // Survive ceiling/floor contact safely
  sim.y = 8.0;
  runSteps(sim, level, { held: false, justPressedBuffer: 0, jumpBuffer: 0 }, 0.15);
  assert.equal(sim.phase, 'running');
});

test('all 10 stages exist and UFO stages feature portal_ufo', () => {
  assert.equal(LEVELS.length, 10, 'Expected exactly 10 stages');
  const ufoStages = LEVELS.filter((l) => l.objects.some((o) => o.type === 'portal_ufo'));
  assert.ok(ufoStages.length >= 6, `Expected at least 6 stages featuring UFO mode, got ${ufoStages.length}`);
});
