import {
  Checkpoint,
  ColorTrigger,
  IconShapeId,
  LevelDefinition,
  LevelObject,
  PaletteOption,
  SimState,
} from './types';
import { sampleLevelTheme } from './physics';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  rot: number;
  vrot: number;
  gravity: number;
}

interface Shockwave {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface TrailPoint {
  x: number;
  y: number;
  life: number;
}

const MAX_PARTICLES = 180;
const MAX_SHOCKWAVES = 16;
const MAX_TRAIL = 34;

export interface CameraProjection {
  tile: number;
  originX: number;
  groundScreenY: number;
  width: number;
  height: number;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

interface NumericTheme {
  bgTop: RgbColor;
  bgBottom: RgbColor;
  groundTop: RgbColor;
  groundBottom: RgbColor;
  accent: RgbColor;
}

function hexToRgbObj(hex: string): RgbColor {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(num)) return { r: 20, g: 60, b: 180 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function themeToNumeric(t: ColorTrigger): NumericTheme {
  return {
    bgTop: hexToRgbObj(t.bgTop),
    bgBottom: hexToRgbObj(t.bgBottom),
    groundTop: hexToRgbObj(t.groundTop),
    groundBottom: hexToRgbObj(t.groundBottom),
    accent: hexToRgbObj(t.accent),
  };
}

function lerpRgb(cur: RgbColor, targetHex: string, t: number): void {
  const tgt = hexToRgbObj(targetHex);
  cur.r += (tgt.r - cur.r) * t;
  cur.g += (tgt.g - cur.g) * t;
  cur.b += (tgt.b - cur.b) * t;
}

function rgbStr(c: RgbColor): string {
  return `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`;
}

function rgbaStr(c: RgbColor, a: number): string {
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${a})`;
}

export class GameRenderer {
  private particles: Particle[] = [];
  private particleCursor = 0;
  private shockwaves: Shockwave[] = [];
  private shockwaveCursor = 0;
  private trail: TrailPoint[] = [];
  private trailTimer = 0;
  private clock = 0;

  // Smoothly interpolated numeric RGB theme palette for section transitions
  private curTheme: NumericTheme = themeToNumeric({
    x: 0,
    bgTop: '#0b2270',
    bgBottom: '#1d4ed8',
    groundTop: '#2563eb',
    groundBottom: '#0a194d',
    accent: '#38bdf8',
  });

  constructor() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 0.14,
        life: 0,
        maxLife: 0.4,
        color: '#fff',
        rot: 0,
        vrot: 0,
        gravity: 0,
      });
    }
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      this.shockwaves.push({
        active: false,
        x: 0,
        y: 0,
        radius: 0,
        maxRadius: 2,
        life: 0,
        maxLife: 0.4,
        color: '#fff',
      });
    }
  }

  public clearEffects(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) this.particles[i].active = false;
    for (let i = 0; i < MAX_SHOCKWAVES; i++) this.shockwaves[i].active = false;
    this.trail.length = 0;
  }

  public snapTheme(theme: ColorTrigger): void {
    this.curTheme = themeToNumeric(theme);
  }

  public spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    speedMin: number,
    speedMax: number,
    sizeMin: number,
    sizeMax: number,
    lifeMin: number,
    lifeMax: number,
    gravity = -24
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed + (gravity < 0 ? 2.5 : 0);
      p.size = sizeMin + Math.random() * (sizeMax - sizeMin);
      p.life = 0;
      p.maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
      p.color = color;
      p.rot = Math.random() * Math.PI * 2;
      p.vrot = (Math.random() - 0.5) * 14;
      p.gravity = gravity;
    }
  }

  public spawnDust(x: number, y: number, color: string, count = 4): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.45;
      p.y = y + 0.05;
      p.vx = -2 - Math.random() * 4.5;
      p.vy = 0.8 + Math.random() * 3.0;
      p.size = 0.1 + Math.random() * 0.12;
      p.life = 0;
      p.maxLife = 0.22 + Math.random() * 0.18;
      p.color = color;
      p.rot = Math.random() * Math.PI;
      p.vrot = (Math.random() - 0.5) * 6;
      p.gravity = -8;
    }
  }

  public spawnShockwave(x: number, y: number, maxRadius: number, color: string, maxLife = 0.36): void {
    const s = this.shockwaves[this.shockwaveCursor];
    this.shockwaveCursor = (this.shockwaveCursor + 1) % MAX_SHOCKWAVES;
    s.active = true;
    s.x = x;
    s.y = y;
    s.radius = 0.15;
    s.maxRadius = maxRadius;
    s.life = 0;
    s.maxLife = maxLife;
    s.color = color;
  }

  public updateEffects(sim: SimState, dt: number, primaryColor: string): void {
    this.clock += dt;

    // Update particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }

    // Update shockwaves
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const s = this.shockwaves[i];
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        continue;
      }
      const prog = s.life / s.maxLife;
      const eased = 1 - Math.pow(1 - prog, 3);
      s.radius = 0.15 + (s.maxRadius - 0.15) * eased;
    }

    // Trail emission
    if (sim.phase === 'running') {
      this.trailTimer += dt;
      if (this.trailTimer >= 0.014) {
        this.trailTimer = 0;
        this.trail.push({
          x: sim.x + 0.5,
          y: sim.y + 0.5,
          life: 1.0,
        });
        if (this.trail.length > MAX_TRAIL) {
          this.trail.shift();
        }
      }
      // Subtle floor sparks while gliding on ground in cube mode
      if (sim.onGround && sim.mode === 'cube' && Math.random() < 0.35) {
        this.spawnDust(sim.x + 0.18, sim.y + (sim.gravityDir === 1 ? 0 : 0.92), primaryColor, 1);
      }
    }

    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life -= dt * 3.8;
      if (this.trail[i].life <= 0) {
        this.trail.splice(i, 1);
      }
    }
  }

  public computeProjection(width: number, height: number, camX: number, camY: number, isEditor = false): CameraProjection {
    // Scale cleanly to preserve exact 1x Geometry Dash viewport (~11.5–13 blocks tall on desktop, comfortable on mobile)
    const minDim = Math.min(height, width * 0.72);
    const tile = Math.max(32, Math.min(62, minDim / (isEditor ? 11.2 : 11.8)));
    const playerAnchorX = isEditor ? 0 : Math.min(width * 0.28, 360);
    const originX = playerAnchorX - camX * tile;
    const groundScreenY = height * (isEditor ? 0.80 : 0.76) + camY * tile;
    return { tile, originX, groundScreenY, width, height };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    level: LevelDefinition,
    sim: SimState,
    palette: PaletteOption,
    iconId: IconShapeId,
    checkpoints: Checkpoint[],
    beatPulse: number,
    opts?: {
      isTitleDemo?: boolean;
      editorMode?: boolean;
      editorCamX?: number;
      editorHover?: { x: number; y: number } | null;
      selectedToolLabel?: string;
      showHitboxes?: boolean;
    }
  ): CameraProjection {
    const isEditor = !!opts?.editorMode;
    const targetTheme = sampleLevelTheme(level, isEditor ? (opts?.editorCamX ?? 0) : sim.x);
    const themeBlend = 0.06;
    lerpRgb(this.curTheme.bgTop, targetTheme.bgTop, themeBlend);
    lerpRgb(this.curTheme.bgBottom, targetTheme.bgBottom, themeBlend);
    lerpRgb(this.curTheme.groundTop, targetTheme.groundTop, themeBlend);
    lerpRgb(this.curTheme.groundBottom, targetTheme.groundBottom, themeBlend);
    lerpRgb(this.curTheme.accent, targetTheme.accent, themeBlend);

    const camX = isEditor ? (opts?.editorCamX ?? 0) : sim.x;
    const camY = isEditor ? 0 : sim.cameraY;

    // Trauma^2 camera shake
    let shakeX = 0;
    let shakeY = 0;
    if (!isEditor && sim.shakeTrauma > 0.001) {
      const mag = sim.shakeTrauma * sim.shakeTrauma * 14;
      shakeX = (Math.random() - 0.5) * 2 * mag;
      shakeY = (Math.random() - 0.5) * 2 * mag;
    }

    const proj = this.computeProjection(width, height, camX, camY, isEditor);
    const { tile, originX, groundScreenY } = proj;

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 1. Dynamic Background Gradient (vibrant classic Geometry Dash tones)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, rgbStr(this.curTheme.bgTop));
    bgGrad.addColorStop(1, rgbStr(this.curTheme.bgBottom));
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-20, -20, width + 40, height + 40);

    // Subtle beat brightness lift
    if (beatPulse > 0.02 && !isEditor) {
      ctx.fillStyle = `rgba(255,255,255,${beatPulse * 0.06})`;
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Parallax Geometric Skyline & Repeating Motifs (authentic GD background depth)
    this.drawParallaxBackdrop(ctx, width, height, camX, tile, beatPulse);

    // 3. Editor snap grid overlay
    if (isEditor) {
      this.drawEditorGrid(ctx, proj, level);
    }

    // 4. Ceiling rail (only visible in Ship / UFO / Inverted Gravity / Editor / high jump camera)
    const showCeiling =
      sim.mode === 'ship' ||
      sim.mode === 'ufo' ||
      sim.gravityDir === -1 ||
      isEditor ||
      (!opts?.isTitleDemo && sim.y > 4.2);
    if (showCeiling) {
      this.drawCeiling(ctx, proj, level, camX);
    }

    // 5. Floor / Ground with scrolling tiled squares & luminous horizon line
    this.drawGround(ctx, proj, camX, beatPulse);

    // 6. Iconic world-space "ATTEMPT N" text at spawn
    if (!opts?.isTitleDemo && !isEditor && sim.x < 18) {
      const attX = originX + 3.0 * tile;
      const attY = groundScreenY - 3.8 * tile;
      ctx.save();
      ctx.font = `700 ${Math.round(tile * 0.72)}px "Chakra Petch", sans-serif`;
      ctx.textAlign = 'left';
      ctx.lineWidth = Math.max(3, tile * 0.09);
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.fillStyle = '#ffffff';
      const label = `ATTEMPT ${sim.attempt}`;
      ctx.strokeText(label, attX, attY);
      ctx.fillText(label, attX, attY);
      ctx.restore();
    }

    // 7. Practice checkpoints (glowing green rotated diamonds)
    if (!opts?.isTitleDemo && !isEditor) {
      for (let i = 0; i < checkpoints.length; i++) {
        const cp = checkpoints[i];
        const sx = originX + (cp.x + 0.5) * tile;
        const sy = groundScreenY - (cp.y + 0.5) * tile;
        this.drawCheckpoint(ctx, sx, sy, tile);
      }
    }

    // 8. Finish Gate portal line at level.length
    this.drawFinishGate(ctx, proj, level);

    // 9. Visible Level Objects
    const minVisX = (0 - originX) / tile - 2.5;
    const maxVisX = (width - originX) / tile + 2.5;

    for (let i = 0; i < level.objects.length; i++) {
      const obj = level.objects[i];
      if (obj.x > maxVisX) continue;
      if (obj.x + (obj.w ?? obj.radius ?? 1) < minVisX) continue;
      if (obj.type === 'coin' && sim.collectedCoinIds.has(obj.id) && !isEditor) continue;
      this.drawObject(ctx, obj, proj, beatPulse, sim.usedObjectIds.has(obj.id));
    }

    // 10. Editor hover ghost preview
    if (isEditor && opts?.editorHover) {
      const hx = originX + opts.editorHover.x * tile;
      const hy = groundScreenY - (opts.editorHover.y + 1) * tile;
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.strokeStyle = '#7dff00';
      ctx.lineWidth = 2.5;
      ctx.fillRect(hx + 1, hy + 1, tile - 2, tile - 2);
      ctx.strokeRect(hx + 1, hy + 1, tile - 2, tile - 2);
      ctx.restore();
    }

    // 11. Player Trail Ribbon + Shockwaves + Particles + Player Icon
    if (!isEditor) {
      this.drawTrail(ctx, proj, palette.secondary, sim.mode === 'ship' || sim.mode === 'ufo');
      this.drawShockwaves(ctx, proj);

      if (sim.phase !== 'dead' || sim.hitstopTimer > 0) {
        this.drawPlayer(ctx, proj, sim, palette, iconId, sim.deathFlash > 0.2);
      }

      this.drawParticles(ctx, proj);
    }

    // 12. Portal / Death screen flash overlay (brief crisp pulse)
    if (!isEditor && sim.portalFlash > 0.01) {
      ctx.fillStyle = sim.portalFlashColor;
      ctx.globalAlpha = sim.portalFlash * 0.22;
      ctx.fillRect(-20, -20, width + 40, height + 40);
      ctx.globalAlpha = 1;
    }
    if (!isEditor && sim.deathFlash > 0.01) {
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = sim.deathFlash * 0.42;
      ctx.fillRect(-20, -20, width + 40, height + 40);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
    return proj;
  }

  private drawParallaxBackdrop(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camX: number,
    tile: number,
    beatPulse: number
  ): void {
    // Far parallax geometric blocks
    ctx.save();
    const farSpan = tile * 6.5;
    const farOffset = ((camX * tile * 0.14) % farSpan + farSpan) % farSpan;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let x = -farSpan; x < width + farSpan; x += farSpan) {
      const bx = x - farOffset;
      const bw = farSpan * 0.78;
      const bh = height * 0.56;
      ctx.fillRect(bx, height * 0.12, bw, bh);
      // Inner grid cutout
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.fillRect(bx + 12, height * 0.12 + 12, bw - 24, bh * 0.45);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    }

    // Mid parallax floating diagonal squares reacting softly to beat
    const midSpan = tile * 4.2;
    const midOffset = ((camX * tile * 0.28) % midSpan + midSpan) % midSpan;
    const pulseScale = 1 + beatPulse * 0.08;
    ctx.strokeStyle = 'rgba(255,255,255,0.085)';
    ctx.lineWidth = 2;
    for (let x = -midSpan; x < width + midSpan; x += midSpan) {
      const cx = x - midOffset + midSpan * 0.5;
      const cy = height * 0.34;
      const sz = tile * 1.4 * pulseScale;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
    ctx.restore();
  }

  private drawEditorGrid(ctx: CanvasRenderingContext2D, proj: CameraProjection, level: LevelDefinition): void {
    const { tile, originX, groundScreenY, width } = proj;
    ctx.save();
    ctx.lineWidth = 1;
    const startCol = Math.max(0, Math.floor((0 - originX) / tile));
    const endCol = Math.min(level.length + 2, Math.ceil((width - originX) / tile));

    for (let col = startCol; col <= endCol; col++) {
      const sx = originX + col * tile;
      ctx.strokeStyle = col % 4 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.moveTo(sx, groundScreenY - level.ceilingY * tile);
      ctx.lineTo(sx, groundScreenY);
      ctx.stroke();
    }

    for (let row = 0; row <= level.ceilingY; row++) {
      const sy = groundScreenY - row * tile;
      ctx.strokeStyle = row % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      ctx.moveTo(Math.max(0, originX), sy);
      ctx.lineTo(width, sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawGround(
    ctx: CanvasRenderingContext2D,
    proj: CameraProjection,
    camX: number,
    beatPulse: number
  ): void {
    const { tile, groundScreenY, width, height } = proj;
    const gGrad = ctx.createLinearGradient(0, groundScreenY, 0, height);
    gGrad.addColorStop(0, rgbStr(this.curTheme.groundTop));
    gGrad.addColorStop(1, rgbStr(this.curTheme.groundBottom));
    ctx.fillStyle = gGrad;
    ctx.fillRect(-20, groundScreenY, width + 40, height - groundScreenY + 40);

    // Classic scrolling ground square grid tiles
    const cell = tile * 1.95;
    const offset = ((camX * tile) % cell + cell) % cell;
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.lineWidth = 2;
    for (let x = -cell; x < width + cell; x += cell) {
      const tx = x - offset;
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(tx + 4, groundScreenY + 6, cell - 8, cell - 8);
      ctx.strokeRect(tx + 4, groundScreenY + 6, cell - 8, cell - 8);

      // Subtle inner bevel highlight
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(tx + 8, groundScreenY + 10, cell - 16, (cell - 16) * 0.24);
    }

    // Crisp luminous horizon line
    const lineGrad = ctx.createLinearGradient(0, 0, width, 0);
    lineGrad.addColorStop(0, 'rgba(255,255,255,0.2)');
    lineGrad.addColorStop(0.5, '#ffffff');
    lineGrad.addColorStop(1, 'rgba(255,255,255,0.2)');
    ctx.fillStyle = lineGrad;
    ctx.fillRect(-20, groundScreenY - 1.5, width + 40, 3.5 + beatPulse * 1.5);
    ctx.restore();
  }

  private drawCeiling(
    ctx: CanvasRenderingContext2D,
    proj: CameraProjection,
    level: LevelDefinition,
    camX: number
  ): void {
    const { tile, groundScreenY, width } = proj;
    const ceilY = groundScreenY - level.ceilingY * tile;
    const cGrad = ctx.createLinearGradient(0, ceilY - tile * 3, 0, ceilY);
    cGrad.addColorStop(0, rgbStr(this.curTheme.groundBottom));
    cGrad.addColorStop(1, rgbStr(this.curTheme.groundTop));
    ctx.fillStyle = cGrad;
    ctx.fillRect(-20, -40, width + 40, ceilY + 40);

    const cell = tile * 1.95;
    const offset = ((camX * tile) % cell + cell) % cell;
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let x = -cell; x < width + cell; x += cell) {
      ctx.fillRect(x - offset + 4, ceilY - cell + 4, cell - 8, cell - 8);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-20, ceilY - 2, width + 40, 3.5);
  }

  private drawFinishGate(ctx: CanvasRenderingContext2D, proj: CameraProjection, level: LevelDefinition): void {
    const { tile, originX, groundScreenY } = proj;
    const fx = originX + level.length * tile;
    const topY = groundScreenY - level.ceilingY * tile;
    const h = level.ceilingY * tile;

    ctx.save();
    // Vertical light wall
    const grad = ctx.createLinearGradient(fx - tile * 1.4, 0, fx + tile * 1.4, 0);
    grad.addColorStop(0, 'rgba(125,255,0,0)');
    grad.addColorStop(0.5, 'rgba(125,255,0,0.45)');
    grad.addColorStop(1, 'rgba(125,255,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(fx - tile * 1.4, topY, tile * 2.8, h);

    // Checkered finish strip
    const sq = tile * 0.45;
    const rows = Math.ceil(h / sq);
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = r % 2 === 0 ? '#ffffff' : '#0b1220';
      ctx.fillRect(fx - 4, topY + r * sq, sq, sq);
      ctx.fillStyle = r % 2 === 0 ? '#0b1220' : '#ffffff';
      ctx.fillRect(fx + sq - 4, topY + r * sq, sq, sq);
    }
    ctx.restore();
  }

  private drawCheckpoint(ctx: CanvasRenderingContext2D, sx: number, sy: number, tile: number): void {
    const sz = tile * 0.46;
    const pulse = 1 + Math.sin(this.clock * 7) * 0.1;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(pulse, pulse);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#00ff88';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
    ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  }

  private drawObject(
    ctx: CanvasRenderingContext2D,
    obj: LevelObject,
    proj: CameraProjection,
    beatPulse: number,
    used: boolean
  ): void {
    const { tile, originX, groundScreenY } = proj;

    switch (obj.type) {
      case 'block':
      case 'slab': {
        const w = (obj.w ?? 1) * tile;
        const h = (obj.h ?? 1) * tile;
        const sx = originX + obj.x * tile;
        const sy = groundScreenY - (obj.y + (obj.h ?? 1)) * tile;

        ctx.save();
        ctx.fillStyle = '#050811';
        ctx.fillRect(sx, sy, w, h);

        // Beveled internal grid shading
        const bGrad = ctx.createLinearGradient(sx, sy, sx, sy + h);
        bGrad.addColorStop(0, 'rgba(255,255,255,0.16)');
        bGrad.addColorStop(0.28, 'rgba(255,255,255,0.03)');
        bGrad.addColorStop(1, 'rgba(0,0,0,0.45)');
        ctx.fillStyle = bGrad;
        ctx.fillRect(sx + 2, sy + 2, w - 4, h - 4);

        // Inner cell cross-lines for large blocks
        const cols = Math.max(1, Math.round(obj.w ?? 1));
        const rows = Math.max(1, Math.round(obj.h ?? 1));
        ctx.strokeStyle = 'rgba(255,255,255,0.13)';
        ctx.lineWidth = 1;
        for (let c = 1; c < cols; c++) {
          ctx.beginPath();
          ctx.moveTo(sx + c * tile, sy + 2);
          ctx.lineTo(sx + c * tile, sy + h - 2);
          ctx.stroke();
        }
        for (let r = 1; r < rows; r++) {
          ctx.beginPath();
          ctx.moveTo(sx + 2, sy + r * tile);
          ctx.lineTo(sx + w - 2, sy + r * tile);
          ctx.stroke();
        }

        // Crisp white Geometry Dash outer border + top accent glow edge
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(sx + 1, sy + 1, w - 2, h - 2);
        ctx.fillStyle = rgbaStr(this.curTheme.accent, 0.95);
        ctx.fillRect(sx + 2, sy + 2, w - 4, 3);
        ctx.restore();
        break;
      }

      case 'spike':
      case 'spike_short': {
        const sx = originX + obj.x * tile;
        const baseY = groundScreenY - obj.y * tile;
        const spikeH = obj.type === 'spike_short' ? tile * 0.52 : tile * 0.96;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sx + 2, baseY);
        ctx.lineTo(sx + tile * 0.5, baseY - spikeH);
        ctx.lineTo(sx + tile - 2, baseY);
        ctx.closePath();

        const sg = ctx.createLinearGradient(sx, baseY - spikeH, sx, baseY);
        sg.addColorStop(0, '#1e293b');
        sg.addColorStop(1, '#02040a');
        ctx.fillStyle = sg;
        ctx.fill();

        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // Inner highlight ridge
        ctx.beginPath();
        ctx.moveTo(sx + tile * 0.5, baseY - spikeH + 5);
        ctx.lineTo(sx + tile * 0.5, baseY - 3);
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'spike_down': {
        const sx = originX + obj.x * tile;
        const topY = groundScreenY - (obj.y + 1) * tile;
        const spikeH = tile * 0.96;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sx + 2, topY);
        ctx.lineTo(sx + tile * 0.5, topY + spikeH);
        ctx.lineTo(sx + tile - 2, topY);
        ctx.closePath();
        ctx.fillStyle = '#050811';
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'saw': {
        const cx = originX + obj.x * tile;
        const cy = groundScreenY - obj.y * tile;
        const r = (obj.radius ?? 0.95) * tile;
        const teeth = 12;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(this.clock * 4.5);

        ctx.beginPath();
        for (let i = 0; i < teeth * 2; i++) {
          const rad = i % 2 === 0 ? r : r * 0.68;
          const a = (i / (teeth * 2)) * Math.PI * 2;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#0a0f1c';
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // Inner hub
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
        ctx.fillStyle = rgbStr(this.curTheme.accent);
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'pad_yellow':
      case 'pad_pink': {
        const sx = originX + obj.x * tile;
        const by = groundScreenY - obj.y * tile;
        const color = obj.type === 'pad_yellow' ? '#ffe600' : '#ff4fd8';
        const glowColor = obj.type === 'pad_yellow' ? 'rgba(255,230,0,0.45)' : 'rgba(255,79,216,0.45)';

        ctx.save();
        // Upward glow aura
        const grad = ctx.createRadialGradient(
          sx + tile * 0.5,
          by - 2,
          2,
          sx + tile * 0.5,
          by - 8,
          tile * 0.72
        );
        grad.addColorStop(0, glowColor);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx + tile * 0.5, by, tile * 0.72, Math.PI, 0);
        ctx.fill();

        // Pad dome
        ctx.beginPath();
        ctx.ellipse(sx + tile * 0.5, by, tile * 0.44, tile * 0.22, 0, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'orb_yellow':
      case 'orb_pink':
      case 'orb_blue': {
        const cx = originX + obj.x * tile;
        const cy = groundScreenY - obj.y * tile;
        const color =
          obj.type === 'orb_yellow' ? '#ffe600' : obj.type === 'orb_pink' ? '#ff4fd8' : '#38bdf8';
        const r = tile * (0.34 + beatPulse * 0.04);

        ctx.save();
        ctx.translate(cx, cy);
        if (used) ctx.globalAlpha = 0.45;

        // Rotating outer halo ring
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
        ctx.stroke();

        // White dashed orbit ring
        ctx.rotate(this.clock * 2.4);
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Solid glowing orb center
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 'portal_ship':
      case 'portal_cube':
      case 'portal_ufo':
      case 'portal_gravity_up':
      case 'portal_gravity_down':
      case 'portal_speed_slow':
      case 'portal_speed_normal':
      case 'portal_speed_fast': {
        const h = (obj.h ?? 3.5) * tile;
        const cx = originX + obj.x * tile;
        const cy = groundScreenY - (obj.y + (obj.h ?? 3.5) * 0.5) * tile;
        let color = '#f43f5e';
        let label = 'SHIP';
        if (obj.type === 'portal_cube') {
          color = '#22c55e';
          label = 'CUBE';
        } else if (obj.type === 'portal_ufo') {
          color = '#fb923c';
          label = 'UFO';
        } else if (obj.type === 'portal_gravity_up') {
          color = '#facc15';
          label = '▲';
        } else if (obj.type === 'portal_gravity_down') {
          color = '#38bdf8';
          label = '▼';
        } else if (obj.type === 'portal_speed_slow') {
          color = '#fbbf24';
          label = '0.5×';
        } else if (obj.type === 'portal_speed_normal') {
          color = '#38bdf8';
          label = '1×';
        } else if (obj.type === 'portal_speed_fast') {
          color = '#fb7185';
          label = '2×';
        }

        ctx.save();
        // Outer glow column
        const glow = ctx.createLinearGradient(cx - tile * 0.7, 0, cx + tile * 0.7, 0);
        glow.addColorStop(0, 'rgba(0,0,0,0)');
        glow.addColorStop(0.5, `${color}55`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(cx - tile * 0.7, cy - h * 0.5, tile * 1.4, h);

        // Iconic oval portal ring
        ctx.beginPath();
        ctx.ellipse(cx, cy, tile * 0.34, h * 0.48, 0, 0, Math.PI * 2);
        ctx.fillStyle = `${color}38`;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = color;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(cx, cy, tile * 0.24, h * 0.42, 0, 0, Math.PI * 2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // Crisp speed/mode indicator inside portal
        if (label.includes('×') || label === '▲' || label === '▼' || label === 'UFO') {
          ctx.font = `700 ${Math.round(tile * (label === 'UFO' ? 0.30 : 0.40))}px "Chakra Petch", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#ffffff';
          ctx.fillText(label, cx, cy);
        }
        ctx.restore();
        break;
      }

      case 'coin': {
        const cx = originX + obj.x * tile;
        const cy = groundScreenY - obj.y * tile + Math.sin(this.clock * 4 + obj.x) * 4;
        const r = tile * 0.42;

        ctx.save();
        ctx.translate(cx, cy);
        // Subtle spin illusion
        const sx = 0.78 + Math.abs(Math.cos(this.clock * 2.8 + obj.x)) * 0.22;
        ctx.scale(sx, 1);

        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#fef08a';
        ctx.stroke();

        // Inner star/diamond
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.56);
        ctx.lineTo(r * 0.19, -r * 0.19);
        ctx.lineTo(r * 0.56, 0);
        ctx.lineTo(r * 0.19, r * 0.19);
        ctx.lineTo(0, r * 0.56);
        ctx.lineTo(-r * 0.19, r * 0.19);
        ctx.lineTo(-r * 0.56, 0);
        ctx.lineTo(-r * 0.19, -r * 0.19);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }
    }
  }

  private drawTrail(
    ctx: CanvasRenderingContext2D,
    proj: CameraProjection,
    color: string,
    isShip: boolean
  ): void {
    if (this.trail.length < 2) return;
    const { tile, originX, groundScreenY } = proj;
    ctx.save();
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1];
      const b = this.trail[i];
      ctx.beginPath();
      ctx.moveTo(originX + a.x * tile, groundScreenY - a.y * tile);
      ctx.lineTo(originX + b.x * tile, groundScreenY - b.y * tile);
      ctx.strokeStyle = color;
      ctx.globalAlpha = b.life * (isShip ? 0.55 : 0.36);
      ctx.lineWidth = tile * (isShip ? 0.24 : 0.34) * b.life;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    proj: CameraProjection,
    sim: SimState,
    palette: PaletteOption,
    iconId: IconShapeId,
    whiteFlash: boolean
  ): void {
    const { tile, originX, groundScreenY } = proj;
    const cx = originX + (sim.x + 0.5) * tile;
    const cy = groundScreenY - (sim.y + 0.5) * tile;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(sim.rotation);
    ctx.scale(sim.scaleX, sim.scaleY * ((sim.mode === 'ship' || sim.mode === 'ufo') && sim.gravityDir === -1 ? -1 : 1));

    const p = whiteFlash ? '#ffffff' : palette.primary;
    const s = whiteFlash ? '#ffffff' : palette.secondary;

    if (sim.mode === 'cube') {
      const sz = tile * 0.96;
      const half = sz / 2;

      // Outer crisp square body
      ctx.fillStyle = p;
      ctx.fillRect(-half, -half, sz, sz);
      ctx.strokeStyle = '#050811';
      ctx.lineWidth = 3;
      ctx.strokeRect(-half, -half, sz, sz);

      // Selected geometric face detail
      this.drawCubeFace(ctx, iconId, sz, s);
    } else if (sim.mode === 'ufo') {
      // Iconic Geometry Dash domed UFO (Bird) saucer with mini cube pilot!
      // Glass dome canopy
      ctx.beginPath();
      ctx.arc(0, -tile * 0.02, tile * 0.36, Math.PI, 0, false);
      ctx.closePath();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#050811';
      ctx.stroke();

      // Mini pilot cube inside dome
      const pz = tile * 0.34;
      ctx.fillStyle = p;
      ctx.strokeStyle = '#050811';
      ctx.lineWidth = 2;
      ctx.fillRect(-pz / 2, -pz * 0.86, pz, pz * 0.78);
      ctx.strokeRect(-pz / 2, -pz * 0.86, pz, pz * 0.78);
      ctx.fillStyle = s;
      ctx.fillRect(-pz * 0.25, -pz * 0.65, pz * 0.5, pz * 0.34);

      // Wide saucer hull
      ctx.beginPath();
      ctx.ellipse(0, tile * 0.14, tile * 0.52, tile * 0.22, 0, 0, Math.PI * 2);
      ctx.fillStyle = p;
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#050811';
      ctx.stroke();

      // Saucer rim lights
      ctx.fillStyle = s;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(i * tile * 0.25, tile * 0.15, tile * 0.075, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle bottom propulsion dome
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.ellipse(0, tile * 0.34, tile * 0.18, tile * 0.09, 0, 0, Math.PI);
      ctx.fill();
    } else {
      // Sleek Geometry Dash Ship with mini cube pilot riding inside!
      const sz = tile * 0.5;
      // Pilot cube seated on top
      ctx.fillStyle = p;
      ctx.strokeStyle = '#050811';
      ctx.lineWidth = 2;
      ctx.fillRect(-sz * 0.45, -sz * 0.95, sz, sz);
      ctx.strokeRect(-sz * 0.45, -sz * 0.95, sz, sz);
      ctx.fillStyle = s;
      ctx.fillRect(-sz * 0.2, -sz * 0.72, sz * 0.5, sz * 0.5);

      // Ship hull
      ctx.beginPath();
      ctx.moveTo(-tile * 0.56, -tile * 0.05);
      ctx.lineTo(tile * 0.62, tile * 0.08);
      ctx.lineTo(tile * 0.25, tile * 0.36);
      ctx.lineTo(-tile * 0.52, tile * 0.32);
      ctx.closePath();
      ctx.fillStyle = s;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#050811';
      ctx.stroke();

      // Rear thruster flame
      const flame = 0.6 + Math.random() * 0.55;
      ctx.fillStyle = '#ffe600';
      ctx.beginPath();
      ctx.moveTo(-tile * 0.54, tile * 0.02);
      ctx.lineTo(-tile * (0.54 + 0.32 * flame), tile * 0.16);
      ctx.lineTo(-tile * 0.54, tile * 0.28);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawCubeFace(
    ctx: CanvasRenderingContext2D,
    iconId: IconShapeId,
    sz: number,
    secondary: string
  ): void {
    const h = sz / 2;
    ctx.fillStyle = secondary;
    ctx.strokeStyle = '#050811';
    ctx.lineWidth = 2.2;

    switch (iconId) {
      case 'cross': {
        ctx.fillRect(-sz * 0.16, -h + 5, sz * 0.32, sz - 10);
        ctx.fillRect(-h + 5, -sz * 0.16, sz - 10, sz * 0.32);
        ctx.fillStyle = '#050811';
        ctx.fillRect(-sz * 0.11, -sz * 0.11, sz * 0.22, sz * 0.22);
        break;
      }
      case 'core': {
        ctx.strokeRect(-sz * 0.32, -sz * 0.32, sz * 0.64, sz * 0.64);
        ctx.fillRect(-sz * 0.22, -sz * 0.22, sz * 0.44, sz * 0.44);
        break;
      }
      case 'arrow': {
        ctx.beginPath();
        ctx.moveTo(-sz * 0.28, -sz * 0.3);
        ctx.lineTo(sz * 0.34, 0);
        ctx.lineTo(-sz * 0.28, sz * 0.3);
        ctx.lineTo(-sz * 0.08, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'diamond': {
        ctx.beginPath();
        ctx.moveTo(0, -sz * 0.36);
        ctx.lineTo(sz * 0.36, 0);
        ctx.lineTo(0, sz * 0.36);
        ctx.lineTo(-sz * 0.36, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'circuit': {
        ctx.fillRect(-sz * 0.32, -sz * 0.32, sz * 0.2, sz * 0.2);
        ctx.fillRect(sz * 0.12, -sz * 0.32, sz * 0.2, sz * 0.2);
        ctx.fillRect(-sz * 0.32, sz * 0.12, sz * 0.64, sz * 0.18);
        break;
      }
      case 'classic':
      default: {
        // Iconic Geometry Dash smile/eye cube!
        ctx.fillRect(-sz * 0.30, -sz * 0.26, sz * 0.20, sz * 0.20);
        ctx.strokeRect(-sz * 0.30, -sz * 0.26, sz * 0.20, sz * 0.20);
        ctx.fillRect(sz * 0.10, -sz * 0.26, sz * 0.20, sz * 0.20);
        ctx.strokeRect(sz * 0.10, -sz * 0.26, sz * 0.20, sz * 0.20);
        ctx.fillRect(-sz * 0.30, sz * 0.12, sz * 0.60, sz * 0.16);
        ctx.strokeRect(-sz * 0.30, sz * 0.12, sz * 0.60, sz * 0.16);
        break;
      }
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, proj: CameraProjection): void {
    const { tile, originX, groundScreenY } = proj;
    ctx.save();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const alpha = 1 - p.life / p.maxLife;
      const sx = originX + p.x * tile;
      const sy = groundScreenY - p.y * tile;
      const sz = p.size * tile * (0.45 + alpha * 0.55);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sx, sy);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
    ctx.restore();
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D, proj: CameraProjection): void {
    const { tile, originX, groundScreenY } = proj;
    ctx.save();
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const s = this.shockwaves[i];
      if (!s.active) continue;
      const alpha = 1 - s.life / s.maxLife;
      ctx.beginPath();
      ctx.arc(originX + s.x * tile, groundScreenY - s.y * tile, s.radius * tile, 0, Math.PI * 2);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = Math.max(1.5, 6 * alpha);
      ctx.stroke();
    }
    ctx.restore();
  }
}
