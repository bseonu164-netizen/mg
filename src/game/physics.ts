import {
  Checkpoint,
  InputState,
  LevelDefinition,
  LevelObject,
  SimState,
  SpeedKey,
} from './types';

/**
 * Exact Geometry Dash block-normalized physics constants (1 block = 1.0 unit).
 * Sub-stepped at 240 Hz so jump height, airtime, orb timing, and hitboxes
 * remain identical across 60Hz, 120Hz, 144Hz, and software-rendered frames.
 */
export const PHYSICS = {
  FIXED_DT: 1 / 240,
  MAX_FRAME_DT: 0.05,

  // Authentic Geometry Dash horizontal speeds (blocks/sec)
  SPEED_SLOW: 8.37,
  SPEED_NORMAL: 10.386,
  SPEED_FAST: 12.91,

  // Cube physics (apex ~2.13 blocks, airtime ~0.430s, flat distance ~4.47 blocks)
  CUBE_GRAVITY: 92.0,
  CUBE_JUMP_VEL: 19.8,
  CUBE_MAX_FALL: 28.0,
  CUBE_ROT_SPEED: (Math.PI / 0.4304), // exact 180 deg per full jump

  // Pads & Orbs (authentic feel)
  PAD_YELLOW_VEL: 26.8,
  PAD_PINK_VEL: 17.8,
  ORB_YELLOW_VEL: 20.1,
  ORB_PINK_VEL: 15.1,
  ORB_BLUE_VEL: 6.2,

  // Ship physics (symmetric buoyant control)
  SHIP_GRAVITY: 33.5,
  SHIP_THRUST: 67.5,
  SHIP_MAX_VY: 11.4,
  SHIP_DAMP_ON_FLIP: 0.88,

  // UFO (Bird) physics — authentic GD discrete rising-edge midair flap!
  // Apex ~2.08 blocks per tap, crisp parabolic drop, holding does NOT hover.
  UFO_GRAVITY: 44.5,
  UFO_JUMP_VEL: 13.6,
  UFO_MAX_FALL: 16.5,

  // Timing & input windows
  JUMP_BUFFER_SEC: 0.125,
  ORB_BUFFER_SEC: 0.135,
  COYOTE_SEC: 0.032,
  HITSTOP_DEATH_SEC: 0.045,
  RESPAWN_DELAY_SEC: 0.52,

  // Forgiving Geometry Dash dual-box hitboxes (in block units)
  PLAYER_SIZE: 1.0,
  INNER_SOLID_HALF: 0.17, // 0.34 x 0.34 inner crash box for solid blocks
  TOP_LAND_FORGIVENESS: 0.44, // generous snap onto block top when descending
  SPIKE_HITBOX_W: 0.28,
  SPIKE_HITBOX_H: 0.48,
  SPIKE_HITBOX_BOTTOM_OFFSET: 0.07,
  SPIKE_SHORT_HITBOX_W: 0.30,
  SPIKE_SHORT_HITBOX_H: 0.28,
  SAW_KILL_RATIO: 0.62,
} as const;

export function getSpeedBlocksPerSec(speedKey: SpeedKey): number {
  switch (speedKey) {
    case 'slow':
      return PHYSICS.SPEED_SLOW;
    case 'fast':
      return PHYSICS.SPEED_FAST;
    case 'normal':
    default:
      return PHYSICS.SPEED_NORMAL;
  }
}

export function createInitialSimState(attempt = 1, checkpoint?: Checkpoint | null): SimState {
  if (checkpoint) {
    return {
      phase: 'running',
      x: checkpoint.x,
      y: checkpoint.y,
      vy: checkpoint.vy,
      mode: checkpoint.mode,
      gravityDir: checkpoint.gravityDir,
      speedKey: checkpoint.speedKey,
      onGround: false,
      coyoteTimer: 0,
      rotation: checkpoint.rotation,
      scaleX: 1,
      scaleY: 1,
      hitstopTimer: 0,
      deadTimer: 0,
      deathFlash: 0,
      shakeTrauma: 0,
      elapsedTime: 0,
      attempt,
      progress: 0,
      bestProgressInRun: 0,
      usedObjectIds: new Set<number>(),
      collectedCoinIds: new Set<number>(),
      cameraY: Math.max(0, checkpoint.y - 2.2),
      pulse: 0,
      events: [],
      prevY: checkpoint.y,
      prevX: checkpoint.x,
      lastJumpX: checkpoint.x,
      portalFlash: 0,
      portalFlashColor: '#38bdf8',
    };
  }

  return {
    phase: 'running',
    x: 0,
    y: 0,
    vy: 0,
    mode: 'cube',
    gravityDir: 1,
    speedKey: 'normal',
    onGround: true,
    coyoteTimer: PHYSICS.COYOTE_SEC,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    hitstopTimer: 0,
    deadTimer: 0,
    deathFlash: 0,
    shakeTrauma: 0,
    elapsedTime: 0,
    attempt,
    progress: 0,
    bestProgressInRun: 0,
    usedObjectIds: new Set<number>(),
    collectedCoinIds: new Set<number>(),
    cameraY: 0,
    pulse: 0,
    events: [],
    prevY: 0,
    prevX: 0,
    lastJumpX: 0,
    portalFlash: 0,
    portalFlashColor: '#38bdf8',
  };
}

export function createCheckpointFromSim(sim: SimState): Checkpoint {
  return {
    x: sim.x,
    y: sim.y,
    vy: sim.vy,
    mode: sim.mode,
    gravityDir: sim.gravityDir,
    speedKey: sim.speedKey,
    rotation: sim.rotation,
  };
}

function rectsOverlap(
  ax1: number,
  ay1: number,
  ax2: number,
  ay2: number,
  bx1: number,
  by1: number,
  bx2: number,
  by2: number
): boolean {
  return ax1 < bx2 && ax2 > bx1 && ay1 < by2 && ay2 > by1;
}

function circleRectOverlap(
  cx: number,
  cy: number,
  r: number,
  rx1: number,
  ry1: number,
  rx2: number,
  ry2: number
): boolean {
  const closestX = Math.max(rx1, Math.min(cx, rx2));
  const closestY = Math.max(ry1, Math.min(cy, ry2));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

function snapToRightAngle(rad: number): number {
  const quarter = Math.PI / 2;
  return Math.round(rad / quarter) * quarter;
}

export function triggerDeath(sim: SimState): void {
  if (sim.phase !== 'running') return;
  sim.phase = 'dead';
  sim.hitstopTimer = PHYSICS.HITSTOP_DEATH_SEC;
  sim.deadTimer = 0;
  sim.deathFlash = 1.0;
  sim.shakeTrauma = 1.0;
  sim.events.push({ type: 'death', x: sim.x + 0.5, y: sim.y + 0.5, intensity: 1 });
}

function getObjectBounds(obj: LevelObject): { x1: number; y1: number; x2: number; y2: number } {
  const w = obj.w ?? 1;
  const h = obj.h ?? 1;
  return { x1: obj.x, y1: obj.y, x2: obj.x + w, y2: obj.y + h };
}

/**
 * Advances simulation by one deterministic fixed physics sub-step (1/240s).
 * Returns true if the run requests an auto-respawn right after death delay.
 */
export function stepPhysics(
  sim: SimState,
  level: LevelDefinition,
  input: InputState,
  dt: number = PHYSICS.FIXED_DT
): 'none' | 'respawn' | 'complete' {
  // Always decay screen-feel timers smoothly in real time
  if (sim.deathFlash > 0) sim.deathFlash = Math.max(0, sim.deathFlash - dt * 5.2);
  if (sim.shakeTrauma > 0) sim.shakeTrauma = Math.max(0, sim.shakeTrauma - dt * 2.8);
  if (sim.portalFlash > 0) sim.portalFlash = Math.max(0, sim.portalFlash - dt * 3.8);
  if (sim.pulse > 0) sim.pulse = Math.max(0, sim.pulse - dt * 3.5);

  if (sim.phase === 'dead') {
    if (sim.hitstopTimer > 0) {
      sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
      return 'none';
    }
    sim.deadTimer += dt;
    if (sim.deadTimer >= PHYSICS.RESPAWN_DELAY_SEC) {
      return 'respawn';
    }
    return 'none';
  }

  if (sim.phase === 'complete') {
    return 'complete';
  }

  // Decay input buffers
  if (input.jumpBuffer > 0) input.jumpBuffer = Math.max(0, input.jumpBuffer - dt);
  if (input.justPressedBuffer > 0) input.justPressedBuffer = Math.max(0, input.justPressedBuffer - dt);

  sim.prevX = sim.x;
  sim.prevY = sim.y;
  sim.elapsedTime += dt;

  // Recover squash & stretch smoothly
  const relax = 1 - Math.exp(-18 * dt);
  sim.scaleX += (1 - sim.scaleX) * relax;
  sim.scaleY += (1 - sim.scaleY) * relax;

  const speed = getSpeedBlocksPerSec(sim.speedKey);
  const gDir = sim.gravityDir; // 1 = normal (down is -y), -1 = inverted (up is +y)

  // Horizontal advance
  sim.x += speed * dt;

  // Cube / Ship jump & vertical acceleration
  if (sim.mode === 'cube') {
    if (sim.onGround) {
      sim.coyoteTimer = PHYSICS.COYOTE_SEC;
    } else if (sim.coyoteTimer > 0) {
      // Only allow brief edge-of-ledge coyote tolerance when gently leaving a ledge,
      // never when falling swiftly through midair toward a jump orb.
      if (sim.vy * gDir < -4.2 || sim.vy * gDir > 0.5) {
        sim.coyoteTimer = 0;
      } else {
        sim.coyoteTimer = Math.max(0, sim.coyoteTimer - dt);
      }
    }

    const canGroundJump = sim.onGround || sim.coyoteTimer > 0;
    const wantsCubeJump = input.held || input.jumpBuffer > 0;

    if (canGroundJump && wantsCubeJump) {
      sim.vy = PHYSICS.CUBE_JUMP_VEL * gDir;
      sim.onGround = false;
      sim.coyoteTimer = 0;
      input.jumpBuffer = 0;
      // Don't consume justPressedBuffer for a midair orb if pressed while airborne,
      // but clear it if this jump actually used the ground press so an immediate orb requires timing.
      input.justPressedBuffer = 0;
      sim.scaleX = 0.88;
      sim.scaleY = 1.14;
      sim.lastJumpX = sim.x;
      sim.events.push({ type: 'jump', x: sim.x + 0.5, y: sim.y + (gDir === 1 ? 0 : 1) });
    }

    // Apply gravity (exact GD constant acceleration)
    sim.vy -= PHYSICS.CUBE_GRAVITY * gDir * dt;
    if (gDir === 1 && sim.vy < -PHYSICS.CUBE_MAX_FALL) sim.vy = -PHYSICS.CUBE_MAX_FALL;
    if (gDir === -1 && sim.vy > PHYSICS.CUBE_MAX_FALL) sim.vy = PHYSICS.CUBE_MAX_FALL;
  } else if (sim.mode === 'ufo') {
    // Authentic GD UFO mode: ONLY fresh tap/click (rising edge) fires a midair flap!
    // Holding the button does NOT continuously thrust like Ship mode.
    if (input.justPressedBuffer > 0) {
      input.justPressedBuffer = 0;
      input.jumpBuffer = 0;
      sim.vy = PHYSICS.UFO_JUMP_VEL * gDir;
      sim.onGround = false;
      sim.coyoteTimer = 0;
      sim.scaleX = 1.16;
      sim.scaleY = 0.84;
      sim.pulse = 0.45;
      sim.events.push({ type: 'ufo_jump', x: sim.x + 0.5, y: sim.y + (gDir === 1 ? 0.15 : 0.85) });
    }

    // Apply parabolic UFO gravity (works cleanly in both normal and inverted gravity)
    sim.vy -= PHYSICS.UFO_GRAVITY * gDir * dt;
    if (sim.vy > PHYSICS.UFO_MAX_FALL) sim.vy = PHYSICS.UFO_MAX_FALL;
    if (sim.vy < -PHYSICS.UFO_MAX_FALL) sim.vy = -PHYSICS.UFO_MAX_FALL;
  } else {
    // Ship mode: hold to thrust opposite gravity, release to fall with gravity
    const accel = input.held
      ? (PHYSICS.SHIP_THRUST - PHYSICS.SHIP_GRAVITY) * gDir
      : -PHYSICS.SHIP_GRAVITY * gDir;

    // Slight snappy counter-boost when reversing direction for buttery micro-taps
    const reversing = (input.held && sim.vy * gDir < 0) || (!input.held && sim.vy * gDir > 0);
    if (reversing) {
      sim.vy += accel * 1.16 * dt;
    } else {
      sim.vy += accel * dt;
    }

    if (sim.vy > PHYSICS.SHIP_MAX_VY) sim.vy = PHYSICS.SHIP_MAX_VY;
    if (sim.vy < -PHYSICS.SHIP_MAX_VY) sim.vy = -PHYSICS.SHIP_MAX_VY;
  }

  sim.y += sim.vy * dt;

  // Player outer bounds
  const px1 = sim.x;
  const px2 = sim.x + PHYSICS.PLAYER_SIZE;
  const py1 = sim.y;
  const py2 = sim.y + PHYSICS.PLAYER_SIZE;
  const pcx = sim.x + 0.5;
  const pcy = sim.y + 0.5;

  // Player inner solid-crash box
  const ix1 = pcx - PHYSICS.INNER_SOLID_HALF;
  const ix2 = pcx + PHYSICS.INNER_SOLID_HALF;
  const iy1 = pcy - PHYSICS.INNER_SOLID_HALF;
  const iy2 = pcy + PHYSICS.INNER_SOLID_HALF;

  const wasOnGround = sim.onGround;
  sim.onGround = false;

  // Ground surface (y = 0)
  if (sim.y <= 0) {
    sim.y = 0;
    if (sim.vy < 0) sim.vy = 0;
    if (gDir === 1) {
      sim.onGround = true;
    } else if (sim.mode === 'ship' || sim.mode === 'ufo') {
      sim.onGround = true;
    }
  }

  // Ceiling surface (y = ceilingY - 1)
  const maxPlayerY = level.ceilingY - PHYSICS.PLAYER_SIZE;
  if (sim.y >= maxPlayerY) {
    sim.y = maxPlayerY;
    if (sim.vy > 0) sim.vy = 0;
    if (gDir === -1) {
      sim.onGround = true;
    } else if (sim.mode === 'ship' || sim.mode === 'ufo') {
      sim.onGround = true;
    }
  }

  // Iterate nearby level objects (fast cull around player X)
  const objs = level.objects;
  const minCheckX = sim.x - 2.6;
  const maxCheckX = sim.x + 3.6;

  for (let i = 0; i < objs.length; i++) {
    const obj = objs[i];
    if (obj.x > maxCheckX) continue;
    const objRight = obj.x + (obj.w ?? obj.radius ?? 1);
    if (objRight < minCheckX) continue;

    switch (obj.type) {
      case 'block':
      case 'slab': {
        const b = getObjectBounds(obj);
        if (!rectsOverlap(px1, py1, px2, py2, b.x1, b.y1, b.x2, b.y2)) break;

        if (sim.mode === 'cube') {
          if (gDir === 1) {
            const fallingOrFlat = sim.vy <= 0.1;
            const prevBottom = sim.prevY;
            const topPenetration = b.y2 - sim.y;
            const canLandTop =
              fallingOrFlat &&
              (prevBottom >= b.y2 - 0.12 || topPenetration <= PHYSICS.TOP_LAND_FORGIVENESS);

            if (canLandTop) {
              sim.y = b.y2;
              sim.vy = 0;
              sim.onGround = true;
              break;
            }
          } else {
            // Inverted gravity: land on underside of block (b.y1)
            const risingOrFlat = sim.vy >= -0.1;
            const prevTop = sim.prevY + PHYSICS.PLAYER_SIZE;
            const bottomPenetration = sim.y + PHYSICS.PLAYER_SIZE - b.y1;
            const canLandBottom =
              risingOrFlat &&
              (prevTop <= b.y1 + 0.12 || bottomPenetration <= PHYSICS.TOP_LAND_FORGIVENESS);

            if (canLandBottom) {
              sim.y = b.y1 - PHYSICS.PLAYER_SIZE;
              sim.vy = 0;
              sim.onGround = true;
              break;
            }
          }

          // Otherwise check inner crash hitbox for fair GD front-clipping
          if (rectsOverlap(ix1, iy1, ix2, iy2, b.x1, b.y1, b.x2, b.y2)) {
            triggerDeath(sim);
            return 'none';
          }
        } else {
          // Ship mode: smoothly glide on top & bottom surfaces of blocks, die on inner front collision
          const topPen = b.y2 - sim.y;
          const botPen = sim.y + PHYSICS.PLAYER_SIZE - b.y1;
          if (sim.vy <= 0 && (sim.prevY >= b.y2 - 0.12 || topPen <= 0.34)) {
            sim.y = b.y2;
            sim.vy = 0;
            sim.onGround = true;
          } else if (sim.vy >= 0 && (sim.prevY + PHYSICS.PLAYER_SIZE <= b.y1 + 0.12 || botPen <= 0.34)) {
            sim.y = b.y1 - PHYSICS.PLAYER_SIZE;
            sim.vy = 0;
            sim.onGround = true;
          } else if (rectsOverlap(ix1, iy1, ix2, iy2, b.x1, b.y1, b.x2, b.y2)) {
            triggerDeath(sim);
            return 'none';
          }
        }
        break;
      }

      case 'spike': {
        const w = PHYSICS.SPIKE_HITBOX_W;
        const h = PHYSICS.SPIKE_HITBOX_H;
        const sx1 = obj.x + (1 - w) * 0.5;
        const sx2 = sx1 + w;
        const sy1 = obj.y + PHYSICS.SPIKE_HITBOX_BOTTOM_OFFSET;
        const sy2 = sy1 + h;
        if (rectsOverlap(px1 + 0.05, py1 + 0.05, px2 - 0.05, py2 - 0.05, sx1, sy1, sx2, sy2)) {
          triggerDeath(sim);
          return 'none';
        }
        break;
      }

      case 'spike_down': {
        const w = PHYSICS.SPIKE_HITBOX_W;
        const h = PHYSICS.SPIKE_HITBOX_H;
        const sx1 = obj.x + (1 - w) * 0.5;
        const sx2 = sx1 + w;
        const sy2 = obj.y + 1 - PHYSICS.SPIKE_HITBOX_BOTTOM_OFFSET;
        const sy1 = sy2 - h;
        if (rectsOverlap(px1 + 0.05, py1 + 0.05, px2 - 0.05, py2 - 0.05, sx1, sy1, sx2, sy2)) {
          triggerDeath(sim);
          return 'none';
        }
        break;
      }

      case 'spike_short': {
        const w = PHYSICS.SPIKE_SHORT_HITBOX_W;
        const h = PHYSICS.SPIKE_SHORT_HITBOX_H;
        const sx1 = obj.x + (1 - w) * 0.5;
        const sx2 = sx1 + w;
        const sy1 = obj.y + 0.04;
        const sy2 = sy1 + h;
        if (rectsOverlap(px1 + 0.05, py1 + 0.05, px2 - 0.05, py2 - 0.05, sx1, sy1, sx2, sy2)) {
          triggerDeath(sim);
          return 'none';
        }
        break;
      }

      case 'saw': {
        const radius = (obj.radius ?? 0.95) * PHYSICS.SAW_KILL_RATIO;
        if (circleRectOverlap(obj.x, obj.y, radius, px1 + 0.08, py1 + 0.08, px2 - 0.08, py2 - 0.08)) {
          triggerDeath(sim);
          return 'none';
        }
        break;
      }

      case 'pad_yellow':
      case 'pad_pink': {
        if (sim.usedObjectIds.has(obj.id)) break;
        const pw1 = obj.x + 0.06;
        const pw2 = obj.x + 0.94;
        const ph1 = obj.y - 0.05;
        const ph2 = obj.y + 0.34;
        if (rectsOverlap(px1, py1, px2, py2, pw1, ph1, pw2, ph2)) {
          sim.usedObjectIds.add(obj.id);
          const vel = obj.type === 'pad_yellow' ? PHYSICS.PAD_YELLOW_VEL : PHYSICS.PAD_PINK_VEL;
          sim.vy = vel * gDir;
          sim.onGround = false;
          sim.coyoteTimer = 0;
          sim.scaleX = 0.80;
          sim.scaleY = 1.24;
          sim.pulse = 0.7;
          sim.shakeTrauma = Math.max(sim.shakeTrauma, 0.22);
          sim.events.push({
            type: obj.type,
            x: obj.x + 0.5,
            y: obj.y + 0.15,
          });
        }
        break;
      }

      case 'orb_yellow':
      case 'orb_pink':
      case 'orb_blue': {
        if (sim.usedObjectIds.has(obj.id)) break;
        // Generous GD orb trigger halo (center dist)
        const r = 0.78;
        if (circleRectOverlap(obj.x, obj.y, r, px1 - 0.12, py1 - 0.12, px2 + 0.12, py2 + 0.12)) {
          if (input.justPressedBuffer > 0) {
            sim.usedObjectIds.add(obj.id);
            input.justPressedBuffer = 0;
            input.jumpBuffer = 0;
            sim.onGround = false;
            sim.coyoteTimer = 0;
            sim.pulse = 0.85;
            sim.shakeTrauma = Math.max(sim.shakeTrauma, 0.25);

            if (obj.type === 'orb_yellow') {
              sim.vy = PHYSICS.ORB_YELLOW_VEL * gDir;
              sim.scaleX = 0.84;
              sim.scaleY = 1.18;
            } else if (obj.type === 'orb_pink') {
              sim.vy = PHYSICS.ORB_PINK_VEL * gDir;
              sim.scaleX = 0.88;
              sim.scaleY = 1.14;
            } else {
              // Blue gravity orb: flips gravity cleanly
              sim.gravityDir = gDir === 1 ? -1 : 1;
              sim.vy = PHYSICS.ORB_BLUE_VEL * sim.gravityDir;
              sim.portalFlash = 0.55;
              sim.portalFlashColor = '#38bdf8';
            }

            sim.events.push({
              type: obj.type,
              x: obj.x,
              y: obj.y,
            });
          }
        }
        break;
      }

      case 'portal_ship':
      case 'portal_cube':
      case 'portal_ufo': {
        if (sim.usedObjectIds.has(obj.id)) break;
        const b = { x1: obj.x - 0.35, y1: obj.y, x2: obj.x + 0.55, y2: obj.y + (obj.h ?? 3.2) };
        if (rectsOverlap(px1, py1, px2, py2, b.x1, b.y1, b.x2, b.y2)) {
          sim.usedObjectIds.add(obj.id);
          const nextMode =
            obj.type === 'portal_ship'
              ? 'ship'
              : obj.type === 'portal_ufo'
                ? 'ufo'
                : 'cube';
          if (sim.mode !== nextMode) {
            sim.mode = nextMode;
            sim.vy *= 0.45;
            sim.portalFlash = 0.55;
            sim.portalFlashColor =
              nextMode === 'ship' ? '#f43f5e' : nextMode === 'ufo' ? '#fb923c' : '#22c55e';
            sim.pulse = 1;
            sim.events.push({ type: 'portal_mode', x: obj.x, y: pcy });
          }
        }
        break;
      }

      case 'portal_gravity_up':
      case 'portal_gravity_down': {
        if (sim.usedObjectIds.has(obj.id)) break;
        const b = { x1: obj.x - 0.35, y1: obj.y, x2: obj.x + 0.55, y2: obj.y + (obj.h ?? 3.0) };
        if (rectsOverlap(px1, py1, px2, py2, b.x1, b.y1, b.x2, b.y2)) {
          sim.usedObjectIds.add(obj.id);
          const nextDir: 1 | -1 = obj.type === 'portal_gravity_up' ? -1 : 1;
          if (sim.gravityDir !== nextDir) {
            sim.gravityDir = nextDir;
            sim.onGround = false;
            sim.vy *= 0.35;
            sim.portalFlash = 0.5;
            sim.portalFlashColor = nextDir === -1 ? '#facc15' : '#38bdf8';
            sim.pulse = 0.9;
            sim.events.push({ type: 'portal_gravity', x: obj.x, y: pcy });
          }
        }
        break;
      }

      case 'portal_speed_slow':
      case 'portal_speed_normal':
      case 'portal_speed_fast': {
        if (sim.usedObjectIds.has(obj.id)) break;
        const b = { x1: obj.x - 0.35, y1: obj.y, x2: obj.x + 0.55, y2: obj.y + (obj.h ?? 3.0) };
        if (rectsOverlap(px1, py1, px2, py2, b.x1, b.y1, b.x2, b.y2)) {
          sim.usedObjectIds.add(obj.id);
          const nextSpeed: SpeedKey =
            obj.type === 'portal_speed_slow'
              ? 'slow'
              : obj.type === 'portal_speed_fast'
                ? 'fast'
                : 'normal';
          if (sim.speedKey !== nextSpeed) {
            sim.speedKey = nextSpeed;
            sim.portalFlash = 0.4;
            sim.portalFlashColor = nextSpeed === 'fast' ? '#fb7185' : nextSpeed === 'slow' ? '#fbbf24' : '#38bdf8';
            sim.pulse = 0.85;
            sim.events.push({ type: 'portal_speed', x: obj.x, y: pcy });
          }
        }
        break;
      }

      case 'coin': {
        if (sim.collectedCoinIds.has(obj.id)) break;
        if (circleRectOverlap(obj.x, obj.y, 0.72, px1, py1, px2, py2)) {
          sim.collectedCoinIds.add(obj.id);
          sim.pulse = 0.65;
          sim.events.push({ type: 'coin', x: obj.x, y: obj.y, coinId: obj.id });
        }
        break;
      }
    }
  }

  // Landing feedback (squash + snap rotation + dust particles)
  if (sim.onGround && !wasOnGround && sim.mode === 'cube') {
    sim.scaleX = 1.15;
    sim.scaleY = 0.85;
    sim.rotation = snapToRightAngle(sim.rotation);
    sim.events.push({
      type: 'land',
      x: sim.x + 0.5,
      y: sim.y + (sim.gravityDir === 1 ? 0 : 1),
    });
  }

  // Rotation update
  if (sim.mode === 'cube') {
    if (!sim.onGround) {
      sim.rotation += PHYSICS.CUBE_ROT_SPEED * gDir * dt;
    } else {
      const target = snapToRightAngle(sim.rotation);
      const diff = target - sim.rotation;
      sim.rotation += diff * Math.min(1, dt * 32);
    }
  } else if (sim.mode === 'ufo') {
    // UFO tilts subtly with vertical impulse, staying upright & readable
    const targetAngle = Math.max(-0.42, Math.min(0.42, Math.atan2(-sim.vy * 0.45, speed * 1.15)));
    sim.rotation += (targetAngle - sim.rotation) * Math.min(1, dt * 14);
  } else {
    // Ship smoothly tilts toward velocity vector
    const targetAngle = Math.max(-0.62, Math.min(0.62, Math.atan2(-sim.vy * 0.75, speed * 0.95)));
    sim.rotation += (targetAngle - sim.rotation) * Math.min(1, dt * 16);
  }

  // Smooth vertical camera follow (keeps ground framed cleanly, lifts in ship/ufo/high sections)
  let targetCamY = 0;
  if (sim.mode === 'ship' || sim.mode === 'ufo') {
    targetCamY = Math.max(0, Math.min(level.ceilingY - 8.2, (level.ceilingY - 9) * 0.5 + 0.5));
  } else if (sim.gravityDir === -1) {
    targetCamY = Math.max(0, level.ceilingY - 8.2);
  } else if (sim.y > 4.2) {
    targetCamY = Math.min(level.ceilingY - 7.5, sim.y - 3.6);
  }
  sim.cameraY += (targetCamY - sim.cameraY) * (1 - Math.exp(-6.5 * dt));

  // Progress update
  sim.progress = Math.max(0, Math.min(100, (sim.x / level.length) * 100));
  if (sim.progress > sim.bestProgressInRun) {
    sim.bestProgressInRun = sim.progress;
  }

  // Finish gate!
  if (sim.x >= level.length) {
    sim.phase = 'complete';
    sim.progress = 100;
    sim.pulse = 1.0;
    sim.events.push({ type: 'victory', x: sim.x, y: sim.y + 0.5 });
    return 'complete';
  }

  return 'none';
}

/** Utility to interpolate active level theme colors at player X */
export function sampleLevelTheme(level: LevelDefinition, x: number) {
  let active = level.theme;
  for (let i = 0; i < level.colorTriggers.length; i++) {
    if (x >= level.colorTriggers[i].x) {
      active = level.colorTriggers[i];
    } else {
      break;
    }
  }
  return active;
}
