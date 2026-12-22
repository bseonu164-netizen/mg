/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Flag,
  Pause,
  Pencil,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameAudio } from './game/audio';
import { LEVELS, PALETTE_OPTIONS } from './game/levels';
import {
  PHYSICS,
  createCheckpointFromSim,
  createInitialSimState,
  stepPhysics,
} from './game/physics';
import { GameRenderer } from './game/renderer';
import {
  loadCustomLevel,
  loadSaveData,
  persistCustomLevel,
  persistSaveData,
} from './game/storage';
import {
  Checkpoint,
  InputState,
  LevelDefinition,
  LevelObject,
  ObstacleType,
  PlayerCosmetics,
  SaveData,
  SimState,
} from './game/types';
import { EditorToolbar } from './components/EditorToolbar';
import { IconGarageModal } from './components/IconGarageModal';
import { CoinBadge, CubePreviewSvg, PlayIcon, TitleEmblem } from './components/Icons';

type AppScreen = 'title' | 'playing' | 'paused' | 'victory' | 'editor';

interface VictorySnapshot {
  levelName: string;
  attempt: number;
  elapsedTime: number;
  coinsCollected: number;
  newBest: boolean;
  isCustom: boolean;
}

export default function App() {
  const initialSave = useRef<SaveData>(loadSaveData());
  const customLevelRef = useRef<LevelDefinition>(loadCustomLevel());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<GameAudio>(new GameAudio(initialSave.current.muted));
  const rendererRef = useRef<GameRenderer>(new GameRenderer());

  const [screen, setScreen] = useState<AppScreen>('title');
  const [selectedLevelIdx, setSelectedLevelIdx] = useState(0);
  const [cosmetics, setCosmetics] = useState<PlayerCosmetics>(initialSave.current.cosmetics);
  const [muted, setMuted] = useState(initialSave.current.muted);
  const [garageOpen, setGarageOpen] = useState(false);
  const [practiceMode, setPracticeMode] = useState(false);
  const [checkpointCount, setCheckpointCount] = useState(0);
  const [testingCustom, setTestingCustom] = useState(false);

  // Live HUD state (updated only on discrete integer/phase changes, never raw 60Hz floats)
  const [progressPct, setProgressPct] = useState(0);
  const [attemptNum, setAttemptNum] = useState(1);
  const [bestPct, setBestPct] = useState(
    initialSave.current.levels[LEVELS[0].id]?.bestPercent ?? 0
  );
  const [victoryStats, setVictoryStats] = useState<VictorySnapshot | null>(null);

  // Editor state
  const [selectedTool, setSelectedTool] = useState<ObstacleType | 'erase'>('spike');
  const [editorCamX, setEditorCamX] = useState(0);
  const [editorObjCount, setEditorObjCount] = useState(customLevelRef.current.objects.length);

  // Refs mirrored for the isolated requestAnimationFrame loop
  const screenRef = useRef<AppScreen>('title');
  const levelIdxRef = useRef(0);
  const testingCustomRef = useRef(false);
  const cosmeticsRef = useRef<PlayerCosmetics>(initialSave.current.cosmetics);
  const practiceRef = useRef(false);
  const saveRef = useRef<SaveData>(initialSave.current);
  const selectedToolRef = useRef<ObstacleType | 'erase'>('spike');
  const editorCamXRef = useRef(0);
  const editorHoverRef = useRef<{ x: number; y: number } | null>(null);
  const editorDragActionRef = useRef<'place' | 'erase' | null>(null);
  const keysHeldEditorRef = useRef<Set<string>>(new Set());

  const simRef = useRef<SimState>(createInitialSimState(1));
  const checkpointsRef = useRef<Checkpoint[]>([]);
  const inputRef = useRef<InputState>({
    held: false,
    justPressedBuffer: 0,
    jumpBuffer: 0,
  });
  const demoSimRef = useRef<SimState>(createInitialSimState(1));
  const lastHudPctRef = useRef(-1);
  const lastHudAttemptRef = useRef(-1);
  const progressBarFillRef = useRef<HTMLDivElement | null>(null);

  const getActiveLevel = (): LevelDefinition => {
    if (testingCustomRef.current || screenRef.current === 'editor') {
      return customLevelRef.current;
    }
    return LEVELS[levelIdxRef.current] ?? LEVELS[0];
  };

  // Sync body[data-state] for clean state machine observability
  useEffect(() => {
    const mapped =
      screen === 'victory'
        ? 'gameover'
        : screen === 'editor'
          ? 'title'
          : screen;
    document.body.dataset.state = mapped;
  }, [screen]);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    levelIdxRef.current = selectedLevelIdx;
    const lvl = LEVELS[selectedLevelIdx] ?? LEVELS[0];
    setBestPct(saveRef.current.levels[lvl.id]?.bestPercent ?? 0);
  }, [selectedLevelIdx]);

  useEffect(() => {
    cosmeticsRef.current = cosmetics;
    saveRef.current = { ...saveRef.current, cosmetics };
    persistSaveData(saveRef.current);
  }, [cosmetics]);

  useEffect(() => {
    practiceRef.current = practiceMode;
  }, [practiceMode]);

  useEffect(() => {
    selectedToolRef.current = selectedTool;
  }, [selectedTool]);

  useEffect(() => {
    editorCamXRef.current = editorCamX;
  }, [editorCamX]);

  const clearInputs = () => {
    inputRef.current.held = false;
    inputRef.current.jumpBuffer = 0;
    inputRef.current.justPressedBuffer = 0;
    keysHeldEditorRef.current.clear();
  };

  const triggerJumpPress = () => {
    audioRef.current.unlock();
    inputRef.current.held = true;
    inputRef.current.jumpBuffer = PHYSICS.JUMP_BUFFER_SEC;
    inputRef.current.justPressedBuffer = PHYSICS.ORB_BUFFER_SEC;
  };

  const triggerJumpRelease = () => {
    inputRef.current.held = false;
  };

  const startLevelRun = (customMode: boolean, overrideAttempt?: number, fromCheckpoint = false, isAutoStart = false) => {
    if (!isAutoStart) {
      audioRef.current.unlock();
    }
    testingCustomRef.current = customMode;
    setTestingCustom(customMode);

    const lvl = customMode ? customLevelRef.current : LEVELS[levelIdxRef.current] ?? LEVELS[0];
    if (!fromCheckpoint) {
      checkpointsRef.current = [];
      setCheckpointCount(0);
    }

    const cp =
      fromCheckpoint && practiceRef.current && checkpointsRef.current.length > 0
        ? checkpointsRef.current[checkpointsRef.current.length - 1]
        : null;

    const nextAttempt = overrideAttempt ?? (simRef.current.attempt || 1);
    simRef.current = createInitialSimState(nextAttempt, cp);
    rendererRef.current.clearEffects();
    rendererRef.current.snapTheme(lvl.theme);
    audioRef.current.resetSong(customMode ? 0 : lvl.index, lvl.bpm);

    clearInputs();
    lastHudPctRef.current = 0;
    lastHudAttemptRef.current = nextAttempt;
    setProgressPct(0);
    setAttemptNum(nextAttempt);
    setBestPct(saveRef.current.levels[lvl.id]?.bestPercent ?? 0);
    setVictoryStats(null);
    setGarageOpen(false);

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    canvasRef.current?.focus();

    document.body.dataset.state = 'playing';
    screenRef.current = 'playing';
    setScreen('playing');
  };

  const restartRunFromStart = () => {
    const nextAttempt = simRef.current.attempt + 1;
    startLevelRun(testingCustomRef.current, nextAttempt, false);
  };

  const handleToggleMute = () => {
    audioRef.current.unlock();
    const next = !audioRef.current.isMuted();
    audioRef.current.setMuted(next);
    setMuted(next);
    saveRef.current = { ...saveRef.current, muted: next };
    persistSaveData(saveRef.current);
  };

  const handleTogglePractice = () => {
    setPracticeMode((prev) => {
      const next = !prev;
      practiceRef.current = next;
      if (!next) {
        checkpointsRef.current = [];
        setCheckpointCount(0);
      }
      return next;
    });
  };

  const placeCheckpoint = () => {
    if (screenRef.current !== 'playing' || !practiceRef.current) return;
    if (simRef.current.phase !== 'running') return;
    checkpointsRef.current.push(createCheckpointFromSim(simRef.current));
    setCheckpointCount(checkpointsRef.current.length);
    rendererRef.current.spawnShockwave(simRef.current.x + 0.5, simRef.current.y + 0.5, 1.5, '#00ff88', 0.28);
  };

  const removeLastCheckpoint = () => {
    if (!practiceRef.current || checkpointsRef.current.length === 0) return;
    checkpointsRef.current.pop();
    setCheckpointCount(checkpointsRef.current.length);
  };

  const saveProgressSnapshot = (lvl: LevelDefinition, pct: number, completed: boolean, coinIds: Set<number>, time: number) => {
    if (lvl.id === 'custom-stage') return;
    const prev = saveRef.current.levels[lvl.id] ?? {
      bestPercent: 0,
      coins: [],
      attempts: 0,
      completed: false,
      bestTime: null,
    };
    const mergedCoins = Array.from(new Set([...prev.coins, ...Array.from(coinIds)]));
    const updated = {
      bestPercent: Math.max(prev.bestPercent, Math.floor(pct)),
      coins: mergedCoins,
      attempts: prev.attempts + (completed ? 1 : 0),
      completed: prev.completed || completed,
      bestTime: completed ? (prev.bestTime === null ? time : Math.min(prev.bestTime, time)) : prev.bestTime,
    };
    saveRef.current = {
      ...saveRef.current,
      levels: { ...saveRef.current.levels, [lvl.id]: updated },
    };
    persistSaveData(saveRef.current);
    setBestPct(updated.bestPercent);
    return pct > prev.bestPercent;
  };

  // Screen -> World block coordinates for the Stage Editor
  const pointerToGrid = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const proj = rendererRef.current.computeProjection(
      rect.width,
      rect.height,
      editorCamXRef.current,
      0,
      true
    );
    const wx = Math.floor((px - proj.originX) / proj.tile);
    const wy = Math.floor((proj.groundScreenY - py) / proj.tile);
    if (wx < 0 || wx >= customLevelRef.current.length) return null;
    if (wy < 0 || wy >= customLevelRef.current.ceilingY) return null;
    return { x: wx, y: wy };
  };

  const applyEditorAction = (cell: { x: number; y: number }, mode: 'place' | 'erase') => {
    const lvl = customLevelRef.current;
    if (mode === 'erase' || selectedToolRef.current === 'erase') {
      const before = lvl.objects.length;
      lvl.objects = lvl.objects.filter(
        (o) => !(Math.floor(o.x) === cell.x && Math.floor(o.y) === cell.y)
      );
      if (lvl.objects.length !== before) {
        persistCustomLevel(lvl);
        setEditorObjCount(lvl.objects.length);
      }
      return;
    }

    // Avoid duplicate identical object on same cell
    const tool = selectedToolRef.current;
    lvl.objects = lvl.objects.filter(
      (o) => !(Math.floor(o.x) === cell.x && Math.floor(o.y) === cell.y)
    );

    const maxId = lvl.objects.reduce((m, o) => Math.max(m, o.id), 0);
    const obj: LevelObject = {
      id: maxId + 1,
      type: tool,
      x:
        tool === 'orb_yellow' ||
        tool === 'orb_pink' ||
        tool === 'orb_blue' ||
        tool === 'coin' ||
        tool === 'saw'
          ? cell.x + 0.5
          : cell.x,
      y:
        tool === 'orb_yellow' ||
        tool === 'orb_pink' ||
        tool === 'orb_blue' ||
        tool === 'coin' ||
        tool === 'saw'
          ? cell.y + 0.5
          : cell.y,
    };
    if (tool === 'block') {
      obj.w = 1;
      obj.h = 1;
    } else if (tool === 'saw') {
      obj.radius = 0.85;
    } else if (tool.startsWith('portal_')) {
      obj.h = 4.2;
    }

    lvl.objects.push(obj);
    persistCustomLevel(lvl);
    setEditorObjCount(lvl.objects.length);
  };

  // Global keyboard shortcuts & focus-loss release
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
      }

      const cur = screenRef.current;

      if (cur === 'editor') {
        keysHeldEditorRef.current.add(e.code);
        if (e.code === 'Escape') {
          setScreen('title');
        }
        return;
      }

      if (cur === 'title' && !garageOpen) {
        if (e.code === 'Enter' || e.code === 'Space') {
          startLevelRun(false, 1, false);
        } else if (e.code === 'KeyM') {
          handleToggleMute();
        }
        return;
      }

      if (cur === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'Enter' || e.code === 'Space') {
          clearInputs();
          setScreen('playing');
        } else if (e.code === 'KeyR') {
          restartRunFromStart();
        } else if (e.code === 'KeyM') {
          handleToggleMute();
        }
        return;
      }

      if (cur === 'victory') {
        if (e.code === 'Enter' || e.code === 'Space') {
          if (testingCustomRef.current) {
            setScreen('editor');
          } else {
            const nextIdx = (levelIdxRef.current + 1) % LEVELS.length;
            setSelectedLevelIdx(nextIdx);
            levelIdxRef.current = nextIdx;
            startLevelRun(false, 1, false);
          }
        }
        return;
      }

      // Playing state controls
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (!e.repeat) {
          triggerJumpPress();
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (!e.repeat) {
          clearInputs();
          setScreen('paused');
        }
      } else if (e.code === 'KeyR') {
        if (!e.repeat) {
          restartRunFromStart();
        }
      } else if (e.code === 'KeyM') {
        if (!e.repeat) {
          handleToggleMute();
        }
      } else if (e.code === 'KeyZ') {
        if (!e.repeat) placeCheckpoint();
      } else if (e.code === 'KeyX') {
        if (!e.repeat) removeLastCheckpoint();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldEditorRef.current.delete(e.code);
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        triggerJumpRelease();
      }
    };

    const onBlurOrHide = () => {
      clearInputs();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurOrHide);
    document.addEventListener('visibilitychange', onBlurOrHide);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurOrHide);
      document.removeEventListener('visibilitychange', onBlurOrHide);
    };
  }, [garageOpen]);

  // Honor ?autostart=1 for instant playtesting
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      startLevelRun(false, 1, false, true);
    }
  }, []);

  // Main isolated 60fps render loop + 240Hz deterministic physics sub-stepper
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const loop = (now: number) => {
      const rawDt = Math.max(0, (now - lastTime) / 1000);
      lastTime = now;
      const frameDt = Math.min(rawDt, PHYSICS.MAX_FRAME_DT);

      const curScreen = screenRef.current;
      const lvl = getActiveLevel();
      const palette = PALETTE_OPTIONS[cosmeticsRef.current.paletteIndex] ?? PALETTE_OPTIONS[0];
      const iconId = cosmeticsRef.current.iconId;

      if (curScreen === 'title') {
        // Live world scrolling camera tour with calm invulnerable demo cube hopping over hazards!
        const demo = demoSimRef.current;
        demo.x += 7.6 * frameDt;
        if (demo.x > lvl.length - 40) demo.x = 0;

        const hazardAhead = lvl.objects.some(
          (o) =>
            (o.type === 'spike' || o.type === 'block') &&
            o.x > demo.x + 0.2 &&
            o.x < demo.x + 2.6 &&
            o.y <= 1.2
        );
        if (demo.onGround && hazardAhead) {
          demo.vy = PHYSICS.CUBE_JUMP_VEL * 0.96;
          demo.onGround = false;
        }
        if (!demo.onGround) {
          demo.vy -= PHYSICS.CUBE_GRAVITY * frameDt;
          demo.y += demo.vy * frameDt;
          demo.rotation += PHYSICS.CUBE_ROT_SPEED * frameDt;
          if (demo.y <= 0) {
            demo.y = 0;
            demo.vy = 0;
            demo.onGround = true;
            demo.rotation = Math.round(demo.rotation / (Math.PI / 2)) * (Math.PI / 2);
          }
        }
        demo.mode = 'cube';
        demo.gravityDir = 1;
        demo.phase = 'running';
        demo.cameraY = 0;
        rendererRef.current.updateEffects(demo, frameDt, palette.primary);
        rendererRef.current.render(
          ctx,
          width,
          height,
          lvl,
          demo,
          palette,
          iconId,
          [],
          0.18,
          { isTitleDemo: true }
        );
      } else if (curScreen === 'editor') {
        // Keyboard scrolling inside stage editor
        let scrollDelta = 0;
        if (keysHeldEditorRef.current.has('ArrowRight') || keysHeldEditorRef.current.has('KeyD')) {
          scrollDelta += 18 * frameDt;
        }
        if (keysHeldEditorRef.current.has('ArrowLeft') || keysHeldEditorRef.current.has('KeyA')) {
          scrollDelta -= 18 * frameDt;
        }
        if (scrollDelta !== 0) {
          const nextCam = Math.max(0, Math.min(lvl.length - 10, editorCamXRef.current + scrollDelta));
          editorCamXRef.current = nextCam;
          setEditorCamX(nextCam);
        }

        const dummySim = createInitialSimState(1);
        rendererRef.current.render(
          ctx,
          width,
          height,
          lvl,
          dummySim,
          palette,
          iconId,
          [],
          0,
          {
            editorMode: true,
            editorCamX: editorCamXRef.current,
            editorHover: editorHoverRef.current,
          }
        );
      } else if (curScreen === 'playing') {
        const sim = simRef.current;

        // 240Hz fixed-timestep accumulator
        accumulator += frameDt;
        let outcome: 'none' | 'respawn' | 'complete' = 'none';

        while (accumulator >= PHYSICS.FIXED_DT) {
          const res = stepPhysics(sim, lvl, inputRef.current, PHYSICS.FIXED_DT);
          accumulator -= PHYSICS.FIXED_DT;
          if (res !== 'none') {
            outcome = res;
            break;
          }
        }

        // Drain physics events to Web Audio SFX & pooled particle ring buffer
        while (sim.events.length > 0) {
          const ev = sim.events.shift()!;
          switch (ev.type) {
            case 'jump':
              audioRef.current.playJump();
              rendererRef.current.spawnDust(ev.x, ev.y, palette.primary, 4);
              break;
            case 'land':
              rendererRef.current.spawnDust(ev.x, ev.y, '#ffffff', 5);
              break;
            case 'pad_yellow':
              audioRef.current.playPad(true);
              rendererRef.current.spawnBurst(ev.x, ev.y, '#ffe600', 10, 2, 8, 0.1, 0.2, 0.2, 0.42);
              rendererRef.current.spawnShockwave(ev.x, ev.y, 1.4, '#ffe600', 0.26);
              break;
            case 'pad_pink':
              audioRef.current.playPad(false);
              rendererRef.current.spawnBurst(ev.x, ev.y, '#ff4fd8', 10, 2, 7, 0.1, 0.2, 0.2, 0.38);
              rendererRef.current.spawnShockwave(ev.x, ev.y, 1.3, '#ff4fd8', 0.24);
              break;
            case 'orb_yellow':
              audioRef.current.playOrb('yellow');
              rendererRef.current.spawnBurst(ev.x, ev.y, '#ffe600', 12, 2, 9, 0.1, 0.22, 0.2, 0.4);
              rendererRef.current.spawnShockwave(ev.x, ev.y, 1.6, '#ffe600', 0.28);
              break;
            case 'orb_pink':
              audioRef.current.playOrb('pink');
              rendererRef.current.spawnBurst(ev.x, ev.y, '#ff4fd8', 10, 2, 8, 0.1, 0.2, 0.2, 0.38);
              rendererRef.current.spawnShockwave(ev.x, ev.y, 1.4, '#ff4fd8', 0.26);
              break;
            case 'orb_blue':
              audioRef.current.playOrb('blue');
              rendererRef.current.spawnBurst(ev.x, ev.y, '#38bdf8', 12, 2, 9, 0.1, 0.2, 0.2, 0.4);
              rendererRef.current.spawnShockwave(ev.x, ev.y, 1.7, '#38bdf8', 0.3);
              break;
            case 'portal_mode':
            case 'portal_gravity':
            case 'portal_speed':
              audioRef.current.playPortal();
              rendererRef.current.spawnShockwave(ev.x, ev.y, 2.2, '#ffffff', 0.34);
              break;
            case 'coin':
              audioRef.current.playCoin();
              rendererRef.current.spawnBurst(ev.x, ev.y, '#fbbf24', 16, 3, 10, 0.12, 0.24, 0.28, 0.55);
              rendererRef.current.spawnShockwave(ev.x, ev.y, 1.8, '#fef08a', 0.32);
              break;
            case 'death':
              audioRef.current.playDeath();
              rendererRef.current.spawnBurst(ev.x, ev.y, palette.primary, 24, 4, 15, 0.14, 0.32, 0.35, 0.68, -28);
              rendererRef.current.spawnBurst(ev.x, ev.y, palette.secondary, 10, 3, 11, 0.1, 0.24, 0.3, 0.58, -22);
              rendererRef.current.spawnShockwave(ev.x, ev.y, 3.0, palette.primary, 0.42);
              if (!practiceRef.current) {
                saveProgressSnapshot(lvl, sim.bestProgressInRun, false, sim.collectedCoinIds, sim.elapsedTime);
              }
              break;
            case 'victory':
              audioRef.current.playVictory();
              rendererRef.current.spawnBurst(ev.x, ev.y, '#7dff00', 28, 4, 14, 0.14, 0.28, 0.5, 1.0, -14);
              rendererRef.current.spawnBurst(ev.x, ev.y, '#ffe600', 20, 3, 12, 0.12, 0.26, 0.5, 0.95, -14);
              break;
          }
        }

        // Update soundtrack sequencer locked directly to run time
        audioRef.current.updateMusic(sim.elapsedTime, sim.phase === 'running', frameDt);

        rendererRef.current.updateEffects(sim, frameDt, palette.primary);
        rendererRef.current.render(
          ctx,
          width,
          height,
          lvl,
          sim,
          palette,
          iconId,
          checkpointsRef.current,
          audioRef.current.getBeatPulse()
        );

        // Update smooth DOM progress bar via compositor-only scaleX transform (zero layout thrash!)
        if (progressBarFillRef.current) {
          progressBarFillRef.current.style.transform = `scaleX(${(sim.progress / 100).toFixed(4)})`;
        }

        const intPct = Math.floor(sim.progress);
        if (intPct !== lastHudPctRef.current) {
          lastHudPctRef.current = intPct;
          setProgressPct(intPct);
        }
        if (sim.attempt !== lastHudAttemptRef.current) {
          lastHudAttemptRef.current = sim.attempt;
          setAttemptNum(sim.attempt);
        }

        if (outcome === 'respawn') {
          const nextAttempt = sim.attempt + 1;
          const cp =
            practiceRef.current && checkpointsRef.current.length > 0
              ? checkpointsRef.current[checkpointsRef.current.length - 1]
              : null;
          simRef.current = createInitialSimState(nextAttempt, cp);
          accumulator = 0;
          rendererRef.current.clearEffects();
          if (!cp) {
            rendererRef.current.snapTheme(lvl.theme);
            audioRef.current.resetSong(testingCustomRef.current ? 0 : lvl.index, lvl.bpm);
          }
          // Preserve held jump button across instant GD respawn so holding works effortlessly!
        } else if (outcome === 'complete') {
          const isNewBest = !!saveProgressSnapshot(
            lvl,
            100,
            true,
            sim.collectedCoinIds,
            sim.elapsedTime
          );
          setVictoryStats({
            levelName: lvl.name,
            attempt: sim.attempt,
            elapsedTime: sim.elapsedTime,
            coinsCollected: sim.collectedCoinIds.size,
            newBest: isNewBest,
            isCustom: testingCustomRef.current,
          });
          setScreen('victory');
        }
      } else {
        // Paused or Victory: keep rendering static frozen frame + decaying particles
        rendererRef.current.render(
          ctx,
          width,
          height,
          lvl,
          simRef.current,
          palette,
          iconId,
          checkpointsRef.current,
          0
        );
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // Canvas pointer handlers (Jump in play mode, Place/Erase in editor mode)
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (screenRef.current === 'editor') {
      const cell = pointerToGrid(e.clientX, e.clientY);
      if (!cell) return;
      const mode: 'place' | 'erase' = e.button === 2 || selectedToolRef.current === 'erase' ? 'erase' : 'place';
      editorDragActionRef.current = mode;
      applyEditorAction(cell, mode);
      return;
    }

    if (screenRef.current === 'playing') {
      if (e.button !== 0) return;
      triggerJumpPress();
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (screenRef.current !== 'editor') return;
    const cell = pointerToGrid(e.clientX, e.clientY);
    editorHoverRef.current = cell;
    if (cell && editorDragActionRef.current) {
      applyEditorAction(cell, editorDragActionRef.current);
    }
  };

  const handleCanvasPointerUp = () => {
    editorDragActionRef.current = null;
    if (screenRef.current === 'playing') {
      triggerJumpRelease();
    }
  };

  const activeLevel = testingCustom ? customLevelRef.current : LEVELS[selectedLevelIdx] ?? LEVELS[0];
  const activePalette = PALETTE_OPTIONS[cosmetics.paletteIndex] ?? PALETTE_OPTIONS[0];
  const savedLevel = saveRef.current.levels[activeLevel.id];

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#050b1f]">
      {/* Isolated Full-Bleed 2D Canvas */}
      <canvas
        ref={canvasRef}
        tabIndex={0}
        data-testid="game-canvas"
        aria-label="Geometry Dash 게임 화면"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerLeave={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        onContextMenu={(e) => {
          if (screenRef.current === 'editor') e.preventDefault();
        }}
        className="block w-full h-full outline-none cursor-pointer"
      />

      {/* === TITLE SCREEN === */}
      {screen === 'title' && (
        <div className="fixed inset-0 pointer-events-none z-10 flex flex-col justify-between p-5 sm:p-8">
          {/* Top-right compact utility icons */}
          <div className="flex items-center justify-end gap-2.5 pointer-events-auto">
            <button
              type="button"
              onClick={() => setGarageOpen(true)}
              aria-label="아이콘 꾸미기"
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0d1836]/85 border-2 border-white/80 hover:bg-[#162755] cursor-pointer gd-button-bevel"
            >
              <CubePreviewSvg
                iconId={cosmetics.iconId}
                primary={activePalette.primary}
                secondary={activePalette.secondary}
                size={24}
              />
              <span className="text-sm font-bold text-white whitespace-nowrap">아이콘</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditorCamX(0);
                setEditorObjCount(customLevelRef.current.objects.length);
                setScreen('editor');
              }}
              aria-label="스테이지 에디터 열기"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1836]/85 border-2 border-white/80 hover:bg-[#162755] text-sm font-bold text-white cursor-pointer gd-button-bevel whitespace-nowrap"
            >
              <Pencil className="w-4 h-4" />
              에디터
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? '소리 켜기' : '소리 끄기'}
              className="p-2.5 rounded-lg bg-[#0d1836]/85 border-2 border-white/80 hover:bg-[#162755] text-white cursor-pointer gd-button-bevel"
            >
              {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
          </div>

          {/* Center Emblem + Play Button + Stage Selector */}
          <div className="flex flex-col items-center justify-center gap-5 -mt-6">
            <TitleEmblem />

            <button
              type="button"
              data-start="true"
              onClick={() => startLevelRun(false, 1, false)}
              className="pointer-events-auto flex items-center gap-3 px-12 py-4 rounded-xl bg-[#7dff00] border-[3.5px] border-[#04101d] text-2xl font-bold tracking-wide text-[#04101d] gd-button-bevel cursor-pointer"
            >
              <PlayIcon size={28} />
              <span>시작</span>
            </button>

            {/* Stage Picker Row */}
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 mt-1">
              {LEVELS.map((lvl, idx) => {
                const active = selectedLevelIdx === idx;
                const prog = saveRef.current.levels[lvl.id];
                const best = prog?.bestPercent ?? 0;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => {
                      setSelectedLevelIdx(idx);
                      levelIdxRef.current = idx;
                      rendererRef.current.snapTheme(lvl.theme);
                    }}
                    className={`flex flex-col items-start px-4 py-2.5 rounded-lg border-2 min-w-[148px] transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0e1b3d]/95 border-[#ffe600] text-white shadow-[0_4px_0_rgba(0,0,0,0.45)]'
                        : 'bg-[#08122b]/80 border-white/40 text-white/85 hover:border-white'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full gap-3">
                      <span className="text-sm font-bold whitespace-nowrap">{lvl.name}</span>
                      <span className="font-mono-num text-xs font-bold text-[#7dff00]">
                        {best}%
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-sky-200/85 mt-0.5 whitespace-nowrap">
                      <span>{lvl.difficulty}</span>
                      <span aria-hidden="true">·</span>
                      <span>★{lvl.stars}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lvl.bpm} BPM</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Flat borderless bottom control hint */}
          <div className="text-center text-xs sm:text-sm font-bold text-white/90 hud-text-shadow-sm">
            스페이스 · ↑ · 클릭 점프 · P 일시정지 · Z 체크포인트 · R 재시작
          </div>
        </div>
      )}

      {/* === PLAYING HUD === */}
      {screen === 'playing' && (
        <div className="fixed inset-0 pointer-events-none z-10 flex flex-col justify-between p-3 sm:p-4">
          <div className="flex items-center justify-between gap-3">
            {/* Top-left quick info (stage name & attempt) */}
            <div className="flex items-center gap-2.5 min-w-[110px]">
              <span className="text-sm sm:text-base font-bold text-white hud-text-shadow-sm whitespace-nowrap">
                {activeLevel.name}
              </span>
              {testingCustom && (
                <button
                  type="button"
                  onClick={() => {
                    clearInputs();
                    setScreen('editor');
                  }}
                  className="pointer-events-auto flex items-center gap-1 px-2.5 py-1 rounded bg-[#0d1836]/90 border border-white/75 text-xs font-bold text-white cursor-pointer hover:bg-[#162755] whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  에디터로
                </button>
              )}
            </div>

            {/* Razor-sharp Top-Center Progress Bar */}
            <div className="flex items-center gap-2.5 flex-1 max-w-md mx-auto">
              <div className="relative w-full h-3.5 rounded-full bg-black/55 border-2 border-white/85 overflow-hidden">
                {bestPct > 0 && bestPct < 100 && !testingCustom && (
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-[#ffe600] z-10"
                    style={{ left: `${bestPct}%` }}
                    title={`최고 기록 ${bestPct}%`}
                  />
                )}
                <div
                  ref={progressBarFillRef}
                  className="h-full w-full origin-left bg-[#7dff00]"
                  style={{ transform: `scaleX(${progressPct / 100})` }}
                />
              </div>
              <span
                className="font-mono-num text-sm sm:text-base font-bold text-white hud-text-shadow-sm min-w-[44px] text-right"
                data-testid="hud-progress"
              >
                {progressPct}%
              </span>
            </div>

            {/* Top-Right Compact Utility Icon Buttons */}
            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleToggleMute();
                }}
                aria-label={muted ? '소리 켜기' : '소리 끄기'}
                className="p-2 rounded-lg bg-black/45 border-2 border-white/75 text-white hover:bg-black/65 cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  restartRunFromStart();
                }}
                aria-label="처음부터 재시작"
                className="p-2 rounded-lg bg-black/45 border-2 border-white/75 text-white hover:bg-black/65 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  clearInputs();
                  setScreen('paused');
                }}
                aria-label="일시정지"
                className="p-2 rounded-lg bg-black/45 border-2 border-white/75 text-white hover:bg-black/65 cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Bottom compact practice controls (only visible in Practice Mode) */}
          <div className="flex items-center justify-between">
            {practiceMode ? (
              <div className="flex items-center gap-2 pointer-events-auto">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    placeCheckpoint();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] border-2 border-white text-xs font-bold text-white cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  체크포인트 [Z] ({checkpointCount})
                </button>
                {checkpointCount > 0 && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      removeLastCheckpoint();
                    }}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-black/60 border-2 border-white/70 text-xs font-bold text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    삭제 [X]
                  </button>
                )}
              </div>
            ) : (
              <span className="font-mono-num text-xs font-bold text-white/75 hud-text-shadow-sm">
                시도 {attemptNum}
              </span>
            )}
          </div>
        </div>
      )}

      {/* === PAUSE MODAL === */}
      {screen === 'paused' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-label="일시정지"
        >
          <div className="w-full max-w-sm rounded-xl bg-[#0e1b3d] border-[3px] border-white/85 p-6 text-center gd-panel-frame">
            <h2 className="text-3xl font-bold text-white mb-1">{activeLevel.name}</h2>
            <p className="font-mono-num text-sm font-bold text-[#7dff00] mb-5">
              진행률 {progressPct}% · 최고 {bestPct}% · 시도 {attemptNum}
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  clearInputs();
                  setScreen('playing');
                }}
                className="w-full py-3 rounded-lg bg-[#7dff00] border-2 border-[#04101d] text-lg font-bold text-[#04101d] gd-button-bevel cursor-pointer"
              >
                계속하기
              </button>

              <button
                type="button"
                onClick={handleTogglePractice}
                className={`w-full py-2.5 rounded-lg border-2 text-sm font-bold cursor-pointer transition-colors ${
                  practiceMode
                    ? 'bg-[#059669] border-white text-white'
                    : 'bg-[#071026] border-white/40 text-white hover:border-white'
                }`}
              >
                연습 모드: {practiceMode ? '켜짐' : '꺼짐'}
              </button>

              <button
                type="button"
                onClick={restartRunFromStart}
                className="w-full py-2.5 rounded-lg bg-[#1d4ed8] border-2 border-white/80 text-base font-bold text-white gd-button-bevel cursor-pointer"
              >
                처음부터 다시
              </button>

              {testingCustom ? (
                <button
                  type="button"
                  onClick={() => setScreen('editor')}
                  className="w-full py-2.5 rounded-lg bg-[#071026] border-2 border-white/40 text-sm font-bold text-white hover:border-white cursor-pointer"
                >
                  에디터로 돌아가기
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setScreen('title')}
                  className="w-full py-2.5 rounded-lg bg-[#071026] border-2 border-white/40 text-sm font-bold text-white hover:border-white cursor-pointer"
                >
                  타이틀로
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* === VICTORY MODAL === */}
      {screen === 'victory' && victoryStats && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65"
          role="dialog"
          aria-modal="true"
          aria-label="스테이지 클리어"
        >
          <div className="w-full max-w-md rounded-xl bg-[#0e1b3d] border-[3px] border-[#7dff00] p-6 text-center gd-panel-frame">
            <div className="flex items-center justify-center gap-2 text-[#ffe600] mb-1">
              <Sparkles className="w-6 h-6" />
              <span className="text-sm font-bold tracking-wider">STAGE CLEAR</span>
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="text-3xl font-bold text-white mb-4">{victoryStats.levelName} 완료!</h2>

            <div className="grid grid-cols-3 gap-2.5 mb-5">
              <div className="p-3 rounded-lg bg-[#071026] border border-white/20">
                <div className="text-[11px] font-bold text-sky-200/80">시도</div>
                <div className="font-mono-num text-xl font-bold text-white">
                  {victoryStats.attempt}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#071026] border border-white/20">
                <div className="text-[11px] font-bold text-sky-200/80">클리어 타임</div>
                <div className="font-mono-num text-xl font-bold text-white">
                  {victoryStats.elapsedTime.toFixed(1)}s
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#071026] border border-white/20 flex flex-col items-center">
                <div className="text-[11px] font-bold text-sky-200/80 mb-1">코인</div>
                <div className="flex items-center gap-1">
                  {[0, 1, 2].map((i) => (
                    <CoinBadge key={i} filled={i < victoryStats.coinsCollected} />
                  ))}
                </div>
              </div>
            </div>

            {savedLevel?.completed && !victoryStats.isCustom && (
              <div className="text-xs font-bold text-[#7dff00] mb-4">
                최고 기록 100% 달성!
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              {victoryStats.isCustom ? (
                <button
                  type="button"
                  data-start="true"
                  onClick={() => setScreen('editor')}
                  className="w-full py-3 rounded-lg bg-[#7dff00] border-2 border-[#04101d] text-lg font-bold text-[#04101d] gd-button-bevel cursor-pointer"
                >
                  에디터로 돌아가기
                </button>
              ) : (
                <button
                  type="button"
                  data-start="true"
                  onClick={() => {
                    const nextIdx = (levelIdxRef.current + 1) % LEVELS.length;
                    setSelectedLevelIdx(nextIdx);
                    levelIdxRef.current = nextIdx;
                    startLevelRun(false, 1, false);
                  }}
                  className="w-full py-3 rounded-lg bg-[#7dff00] border-2 border-[#04101d] text-lg font-bold text-[#04101d] gd-button-bevel cursor-pointer"
                >
                  다음 스테이지
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => startLevelRun(victoryStats.isCustom, 1, false)}
                  className="py-2.5 rounded-lg bg-[#1d4ed8] border-2 border-white/80 text-sm font-bold text-white gd-button-bevel cursor-pointer"
                >
                  다시 하기
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('title')}
                  className="py-2.5 rounded-lg bg-[#071026] border-2 border-white/40 text-sm font-bold text-white hover:border-white cursor-pointer"
                >
                  타이틀로
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === STAGE EDITOR OVERLAY === */}
      {screen === 'editor' && (
        <EditorToolbar
          selectedTool={selectedTool}
          onSelectTool={setSelectedTool}
          onScroll={(delta) => {
            const next = Math.max(
              0,
              Math.min(customLevelRef.current.length - 10, editorCamXRef.current + delta)
            );
            editorCamXRef.current = next;
            setEditorCamX(next);
          }}
          onClearAll={() => {
            customLevelRef.current.objects = [];
            persistCustomLevel(customLevelRef.current);
            setEditorObjCount(0);
          }}
          onPlayTest={() => startLevelRun(true, 1, false)}
          onExit={() => setScreen('title')}
          editorCamX={editorCamX}
          levelLength={customLevelRef.current.length}
          objectCount={editorObjCount}
        />
      )}

      {/* === ICON GARAGE MODAL === */}
      {garageOpen && (
        <IconGarageModal
          cosmetics={cosmetics}
          onChange={setCosmetics}
          onClose={() => setGarageOpen(false)}
        />
      )}
    </div>
  );
}
