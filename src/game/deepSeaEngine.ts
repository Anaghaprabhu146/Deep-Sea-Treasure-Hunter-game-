import { soundEngine } from '../audio/soundEngine';
import type { UiThemeConfig } from '../themes/uiThemes';
import type {
  CharacterMood,
  ControlSource,
  GameHudSnapshot,
  NeckActivityStats,
  NeckControlSignal,
  NeckIntent,
  RomPresetId,
  ScoreBreakdown,
} from '../types/game';

export const WORLD_WIDTH = 960;
export const WORLD_HEIGHT = 600;
export const MAX_DEPTH_METERS = 100;
export const SURFACE_ZONE_METERS = 2.5;
export const RECHARGE_HOLD_SECONDS = 2.5; // Within the 2-5 sec clinical spec

export type CreatureKind = 'jellyfish' | 'puffer' | 'ray';

export interface DiamondEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  collected: boolean;
  sparklePhase: number;
}

export interface WarningRippleEntity {
  id: number;
  x: number;
  y: number;
  fromSide: 'left' | 'right' | 'bottom';
  creatureKind: CreatureKind;
  elapsed: number;
  duration: number;
}

export interface CreatureEntity {
  id: number;
  kind: CreatureKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
}

export interface BubbleParticle {
  x: number;
  y: number;
  r: number;
  speed: number;
  alpha: number;
  isRechargeBubble?: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  elapsed: number;
  duration: number;
}

export interface DiverState {
  x: number;
  y: number;
  vx: number;
  facing: 1 | -1;
  tiltAngle: number; // visual pitch in radians
  swimPhase: number;
  invulnTimer: number;
}

export interface GameWorldState {
  diver: DiverState;
  depthMeters: number;
  airPercent: number;
  rechargeHoldTimer: number;
  isRechargingAir: boolean;
  diamondsCollected: number;
  score: number;
  combo: number;
  comboBonusPoints: number;
  elapsedSeconds: number;
  diamonds: DiamondEntity[];
  warnings: WarningRippleEntity[];
  creatures: CreatureEntity[];
  bubbles: BubbleParticle[];
  floatingTexts: FloatingText[];
  nextEntityId: number;
  diamondSpawnTimer: number;
  creatureSpawnTimer: number;
  buoyancyAssistActive: boolean;
  happyMoodTimer: number;
  lowAirCuePlayed: boolean;
  chestOpened: boolean;
  victoryTimer: number;
  completed: boolean;
  neckStats: NeckActivityStats;
  prevPitchZone: 'neutral' | 'down' | 'up';
  prevYawZone: 'neutral' | 'left' | 'right';
}

export function createInitialGameWorld(): GameWorldState {
  const bubbles: BubbleParticle[] = [];
  for (let i = 0; i < 24; i++) {
    bubbles.push({
      x: Math.random() * WORLD_WIDTH,
      y: Math.random() * WORLD_HEIGHT,
      r: 2 + Math.random() * 5,
      speed: 18 + Math.random() * 32,
      alpha: 0.2 + Math.random() * 0.4,
    });
  }

  return {
    diver: {
      x: WORLD_WIDTH * 0.5,
      y: WORLD_HEIGHT * 0.42,
      vx: 0,
      facing: 1,
      tiltAngle: 0,
      swimPhase: 0,
      invulnTimer: 0,
    },
    depthMeters: 4,
    airPercent: 100,
    rechargeHoldTimer: 0,
    isRechargingAir: false,
    diamondsCollected: 0,
    score: 0,
    combo: 0,
    comboBonusPoints: 0,
    elapsedSeconds: 0,
    diamonds: [],
    warnings: [],
    creatures: [],
    bubbles,
    floatingTexts: [],
    nextEntityId: 1,
    diamondSpawnTimer: 0.7,
    creatureSpawnTimer: 2.2,
    buoyancyAssistActive: false,
    happyMoodTimer: 1.5,
    lowAirCuePlayed: false,
    chestOpened: false,
    victoryTimer: 0,
    completed: false,
    neckStats: {
      downCount: 0,
      upCount: 0,
      leftCount: 0,
      rightCount: 0,
      activeDownSec: 0,
      activeUpSec: 0,
      activeLeftSec: 0,
      activeRightSec: 0,
      neutralSteadySec: 0,
      surfaceRechargesCompleted: 0,
      maxDownDeg: 0,
      maxUpDeg: 0,
      maxLeftDeg: 0,
      maxRightDeg: 0,
      controlSource: 'webcam',
    },
    prevPitchZone: 'neutral',
    prevYawZone: 'neutral',
  };
}

export function stepGameWorld(
  world: GameWorldState,
  dtRaw: number,
  signal: NeckControlSignal,
  theme: UiThemeConfig,
  controlSource: ControlSource = 'webcam',
): { hud: GameHudSnapshot; justCompleted: boolean } {
  const dt = Math.min(dtRaw, 0.05);
  world.elapsedSeconds += dt;
  world.neckStats.controlSource = controlSource;

  // Track real-time neck activity counts, durations & peak comfort angles
  if (!world.chestOpened) {
    const pitchZone: 'neutral' | 'down' | 'up' =
      signal.vertical > 0.18 ? 'down' : signal.vertical < -0.18 ? 'up' : 'neutral';
    const yawZone: 'neutral' | 'left' | 'right' =
      signal.horizontal < -0.18 ? 'left' : signal.horizontal > 0.18 ? 'right' : 'neutral';

    if (pitchZone === 'down') {
      if (world.prevPitchZone !== 'down') world.neckStats.downCount += 1;
      world.neckStats.activeDownSec += dt;
      world.neckStats.maxDownDeg = Math.max(world.neckStats.maxDownDeg, Math.max(0, signal.deltaPitch));
    } else if (pitchZone === 'up') {
      if (world.prevPitchZone !== 'up') world.neckStats.upCount += 1;
      world.neckStats.activeUpSec += dt;
      world.neckStats.maxUpDeg = Math.max(world.neckStats.maxUpDeg, Math.max(0, -signal.deltaPitch));
    }

    if (yawZone === 'left') {
      if (world.prevYawZone !== 'left') world.neckStats.leftCount += 1;
      world.neckStats.activeLeftSec += dt;
      world.neckStats.maxLeftDeg = Math.max(world.neckStats.maxLeftDeg, Math.max(0, -signal.deltaYaw));
    } else if (yawZone === 'right') {
      if (world.prevYawZone !== 'right') world.neckStats.rightCount += 1;
      world.neckStats.activeRightSec += dt;
      world.neckStats.maxRightDeg = Math.max(world.neckStats.maxRightDeg, Math.max(0, signal.deltaYaw));
    }

    if (signal.isNeutral) {
      world.neckStats.neutralSteadySec += dt;
    }

    world.prevPitchZone = pitchZone;
    world.prevYawZone = yawZone;
  }

  // 1. Diver horizontal steering (Turn / Tilt Left & Right)
  const targetVx = signal.horizontal * 340 * theme.speedMultiplier;
  world.diver.vx += (targetVx - world.diver.vx) * Math.min(1, dt * 8);
  if (signal.horizontal < -0.15) world.diver.facing = -1;
  else if (signal.horizontal > 0.15) world.diver.facing = 1;
  world.diver.x = Math.max(70, Math.min(WORLD_WIDTH - 70, world.diver.x + world.diver.vx * dt));

  if (world.diver.invulnTimer > 0) {
    world.diver.invulnTimer = Math.max(0, world.diver.invulnTimer - dt);
  }
  if (world.happyMoodTimer > 0) {
    world.happyMoodTimer = Math.max(0, world.happyMoodTimer - dt);
  }
  world.diver.swimPhase += dt * (signal.isNeutral ? 4.5 : 6.2);

  // 2. Depth & Air Tank Mechanics
  // Buoyancy assist activates gently if air hits 0% so patient never loses progress
  if (world.airPercent <= 0) {
    world.buoyancyAssistActive = true;
  }

  const isAtSurface = world.depthMeters <= SURFACE_ZONE_METERS;
  const lookingUp = signal.vertical < -0.22;
  const lookingDown = signal.vertical > 0.15;

  let depthVelocity = 0;
  if (world.buoyancyAssistActive) {
    depthVelocity = -7.5;
    if (isAtSurface) {
      world.buoyancyAssistActive = false;
    }
  } else if (lookingDown) {
    // Look / Tilt Down: Dive deeper
    depthVelocity = signal.vertical * 6.8 * theme.speedMultiplier;
  } else if (lookingUp) {
    // Look / Tilt Up: Ascend smoothly toward surface
    depthVelocity = signal.vertical * 6.4 * theme.speedMultiplier;
  } else {
    // Neck Straight (Neutral): Swim steadily & comfortably at current depth
    depthVelocity = 0;
  }

  world.depthMeters = Math.max(0, Math.min(MAX_DEPTH_METERS, world.depthMeters + depthVelocity * dt));

  // Visual diver vertical position reflects near-surface (right at the realistic waterline),
  // cruising middle, seabed arrival, and active dive/ascend motion
  let targetDiverY = WORLD_HEIGHT * 0.44;
  if (world.depthMeters < 10) {
    targetDiverY = 178 + (world.depthMeters / 10) * (WORLD_HEIGHT * 0.44 - 178);
  } else if (world.depthMeters > 84) {
    const t = (world.depthMeters - 84) / 16;
    targetDiverY = WORLD_HEIGHT * 0.44 + t * (WORLD_HEIGHT * 0.72 - WORLD_HEIGHT * 0.44);
  } else {
    const verticalOffset = lookingDown ? 58 * signal.vertical : lookingUp ? 48 * signal.vertical : 0;
    targetDiverY += verticalOffset;
  }
  world.diver.y += (targetDiverY - world.diver.y) * Math.min(1, dt * 6);

  // Neutral baseline (+0.22 rad) levels the diagonal diver sprite horizontally;
  // Looking Down pitches nose/head clearly downward (+0.85 rad), Looking Up pitches upward (-0.28 rad)
  const targetTilt = lookingDown
    ? 0.22 + 0.68 * signal.vertical
    : lookingUp
      ? 0.22 + 0.52 * signal.vertical
      : 0.22;
  world.diver.tiltAngle += (targetTilt - world.diver.tiltAngle) * Math.min(1, dt * 8);

  // 3. Surface Air-Tank Recharge Animation (Look / Tilt Up & Hold 2-5s at Surface)
  if (world.depthMeters <= SURFACE_ZONE_METERS && lookingUp && world.airPercent < 100) {
    world.isRechargingAir = true;
    world.rechargeHoldTimer += dt;
    // Smoothly refill the visual tank gauge during the 2.5s surface hold
    const refillRate = 100 / RECHARGE_HOLD_SECONDS;
    world.airPercent = Math.min(100, world.airPercent + refillRate * dt);

    // Emit celebratory recharge bubbles on the diver's tank
    if (Math.random() < 0.45) {
      world.bubbles.push({
        x: world.diver.x - 16 + Math.random() * 32,
        y: world.diver.y - 10,
        r: 3 + Math.random() * 4,
        speed: 55 + Math.random() * 45,
        alpha: 0.75,
        isRechargeBubble: true,
      });
    }

    if (world.rechargeHoldTimer >= RECHARGE_HOLD_SECONDS || world.airPercent >= 100) {
      world.airPercent = 100;
      world.rechargeHoldTimer = 0;
      world.isRechargingAir = false;
      world.buoyancyAssistActive = false;
      world.lowAirCuePlayed = false;
      world.happyMoodTimer = 3.5;
      world.neckStats.surfaceRechargesCompleted += 1;
      soundEngine.playRechargeComplete(theme.id);
      world.floatingTexts.push({
        x: world.diver.x,
        y: world.diver.y - 96,
        text: '100% Tank Refilled!',
        color: theme.colors.airHealthy,
        elapsed: 0,
        duration: 1.6,
      });
    }
  } else {
    world.isRechargingAir = false;
    world.rechargeHoldTimer = Math.max(0, world.rechargeHoldTimer - dt * 1.5);
    // Steady game-world air meter consumption while underwater
    if (world.depthMeters > 2 && !world.chestOpened) {
      world.airPercent = Math.max(0, world.airPercent - theme.airDrainPerSec * dt);
    }
  }

  const isAirLow = world.airPercent < 30;
  if (isAirLow && !world.lowAirCuePlayed && !world.chestOpened) {
    world.lowAirCuePlayed = true;
    soundEngine.playLowAirCue(theme.id);
  } else if (world.airPercent >= 40) {
    world.lowAirCuePlayed = false;
  }

  // 4. Spawn Diamonds (reachable smoothly with left/right neck movement)
  world.diamondSpawnTimer -= dt;
  if (world.diamondSpawnTimer <= 0 && !world.chestOpened) {
    world.diamondSpawnTimer = (1.55 + Math.random() * 1.0) * theme.spawnIntervalMultiplier;
    const x = 110 + Math.random() * (WORLD_WIDTH - 220);
    world.diamonds.push({
      id: world.nextEntityId++,
      x,
      y: WORLD_HEIGHT + 30,
      vx: (Math.random() - 0.5) * 18,
      vy: -(95 + Math.random() * 35) * theme.speedMultiplier,
      radius: 19,
      collected: false,
      sparklePhase: Math.random() * Math.PI * 2,
    });
  }

  // 5. Spawn Sea Creatures via 1-Second+ Gentle Warning Ripples
  world.creatureSpawnTimer -= dt;
  if (world.creatureSpawnTimer <= 0 && world.depthMeters > 10 && world.depthMeters < 93 && !world.chestOpened) {
    world.creatureSpawnTimer = (2.8 + Math.random() * 1.5) * theme.spawnIntervalMultiplier;

    const kinds: CreatureKind[] = ['jellyfish', 'puffer', 'ray'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];

    let fromSide: 'left' | 'right' | 'bottom' = 'bottom';
    let wx = 120 + Math.random() * (WORLD_WIDTH - 240);
    let wy = WORLD_HEIGHT - 28;

    if (kind === 'ray' || kind === 'puffer') {
      fromSide = Math.random() < 0.5 ? 'left' : 'right';
      wx = fromSide === 'left' ? 32 : WORLD_WIDTH - 32;
      wy = Math.max(130, Math.min(WORLD_HEIGHT - 120, world.diver.y + (Math.random() - 0.5) * 120));
    }

    world.warnings.push({
      id: world.nextEntityId++,
      x: wx,
      y: wy,
      fromSide,
      creatureKind: kind,
      elapsed: 0,
      duration: theme.warningDurationSec,
    });
    soundEngine.playWarningRipple(theme.id);
  }

  // Update Warning Ripples -> spawn creature once warning finishes
  for (let i = world.warnings.length - 1; i >= 0; i--) {
    const w = world.warnings[i];
    w.elapsed += dt;
    if (w.elapsed >= w.duration) {
      const speedBase = 145 * theme.speedMultiplier;
      let vx = 0;
      let vy = -speedBase;
      let sx = w.x;
      let sy = w.y;

      if (w.fromSide === 'left') {
        sx = -40;
        vx = speedBase * 1.35;
        vy = (Math.random() - 0.5) * 24;
      } else if (w.fromSide === 'right') {
        sx = WORLD_WIDTH + 40;
        vx = -speedBase * 1.35;
        vy = (Math.random() - 0.5) * 24;
      } else {
        sy = WORLD_HEIGHT + 40;
        vx = (Math.random() - 0.5) * 35;
        vy = -speedBase * 0.95;
      }

      world.creatures.push({
        id: world.nextEntityId++,
        kind: w.creatureKind,
        x: sx,
        y: sy,
        vx,
        vy,
        radius: w.creatureKind === 'ray' ? 28 : 24,
        phase: Math.random() * Math.PI * 2,
      });
      world.warnings.splice(i, 1);
    }
  }

  // 6. Update Diamonds & Check Collection
  for (let i = world.diamonds.length - 1; i >= 0; i--) {
    const d = world.diamonds[i];
    d.x += d.vx * dt;
    d.y += d.vy * dt - depthVelocity * 8 * dt;
    d.sparklePhase += dt * 4;

    const dx = d.x - world.diver.x;
    const dy = d.y - world.diver.y;
    if (!d.collected && Math.hypot(dx, dy) < d.radius + 32) {
      d.collected = true;
      world.diamondsCollected += 1;
      world.combo = theme.enableCombos ? world.combo + 1 : 1;
      const comboExtra = theme.enableCombos && world.combo > 1 ? (world.combo - 1) * 25 : 0;
      world.comboBonusPoints += comboExtra;
      world.score += 100 + comboExtra;
      world.happyMoodTimer = Math.max(world.happyMoodTimer, 0.9);
      soundEngine.playDiamond(theme.id, world.combo);

      world.floatingTexts.push({
        x: d.x,
        y: d.y - 12,
        text: comboExtra > 0 ? `+${100 + comboExtra} (${world.combo}x!)` : '+100',
        color: theme.colors.diamondFill,
        elapsed: 0,
        duration: 1.0,
      });
      world.diamonds.splice(i, 1);
      continue;
    }

    const surfaceLimitY = world.depthMeters < 14 ? Math.max(-50, 188 - world.depthMeters * 15 + 18) : -50;
    if (d.y < surfaceLimitY || d.y > WORLD_HEIGHT + 90) {
      world.diamonds.splice(i, 1);
    }
  }

  // 7. Update Creatures & Soft Collision
  for (let i = world.creatures.length - 1; i >= 0; i--) {
    const c = world.creatures[i];
    c.phase += dt * 4.2;
    c.x += c.vx * dt;
    c.y += c.vy * dt + Math.sin(c.phase) * 18 * dt - depthVelocity * 6 * dt;

    const dx = c.x - world.diver.x;
    const dy = c.y - world.diver.y;
    if (world.diver.invulnTimer <= 0 && Math.hypot(dx, dy) < c.radius + 24) {
      world.diver.invulnTimer = 1.6;
      world.combo = 0;
      world.airPercent = Math.max(5, world.airPercent - 10);
      soundEngine.playCreatureBump(theme.id);

      world.floatingTexts.push({
        x: world.diver.x,
        y: world.diver.y - 34,
        text: 'Gentle Bump! -10% Air',
        color: theme.colors.warningColor,
        elapsed: 0,
        duration: 1.3,
      });
    }

    const surfaceLimitY = world.depthMeters < 14 ? Math.max(-90, 188 - world.depthMeters * 15 + 20) : -90;
    if (c.x < -90 || c.x > WORLD_WIDTH + 90 || c.y < surfaceLimitY || c.y > WORLD_HEIGHT + 110) {
      world.creatures.splice(i, 1);
    }
  }

  // 8. Ambient Bubbles & Floating Texts
  for (const b of world.bubbles) {
    b.y -= b.speed * dt;
    b.x += Math.sin(world.elapsedSeconds * 1.5 + b.y * 0.03) * 12 * dt;
    if (b.y < -15) {
      if (b.isRechargeBubble) {
        b.y = WORLD_HEIGHT + 20;
        b.isRechargeBubble = false;
      } else {
        b.y = WORLD_HEIGHT + 12;
        b.x = Math.random() * WORLD_WIDTH;
      }
    }
  }

  for (let i = world.floatingTexts.length - 1; i >= 0; i--) {
    const ft = world.floatingTexts[i];
    ft.elapsed += dt;
    ft.y -= 28 * dt;
    if (ft.elapsed >= ft.duration) {
      world.floatingTexts.splice(i, 1);
    }
  }

  // 9. Sunken Treasure Chest Completion at Ocean Floor (100m)
  let justCompleted = false;
  if (world.depthMeters >= 99.2 && !world.chestOpened) {
    world.chestOpened = true;
    world.happyMoodTimer = 4.0;
    soundEngine.playCelebrationSong(theme.id);
    world.floatingTexts.push({
      x: WORLD_WIDTH * 0.5,
      y: WORLD_HEIGHT * 0.62,
      text: 'Treasure Found! +1000',
      color: '#fde047',
      elapsed: 0,
      duration: 2.2,
    });
  }

  if (world.chestOpened && !world.completed) {
    world.victoryTimer += dt;
    if (world.victoryTimer >= 1.5) {
      world.completed = true;
      justCompleted = true;
    }
  }

  const characterMood: CharacterMood = world.chestOpened
    ? 'celebrating'
    : isAirLow
      ? 'lowAir'
      : world.happyMoodTimer > 0 || world.airPercent >= 98
        ? 'happy'
        : 'normal';

  // 10. Helpful Patient Guidance Status Hint & Smart Live Coaching Instruction
  let statusHint = 'Neck straight to swim steadily at this depth';
  if (world.chestOpened) {
    statusHint = 'Treasure Chest unlocked! Calculating dive score...';
  } else if (world.buoyancyAssistActive) {
    statusHint = 'In-game air empty — floating gently to surface to recharge';
  } else if (world.isRechargingAir) {
    const pct = Math.min(100, Math.round((world.rechargeHoldTimer / RECHARGE_HOLD_SECONDS) * 100));
    statusHint = `Recharging in-game air tank... Hold Look Up (${pct}%)`;
  } else if (isAtSurface && world.airPercent < 85) {
    statusHint = 'At Surface: Look / Tilt Up & hold (2.5s) to recharge air tank';
  } else if (world.airPercent < 30) {
    statusHint = 'In-game air getting low — Look Up to swim to surface';
  } else if (world.depthMeters >= 88) {
    statusHint = 'Ocean floor ahead! Look Down to reach the Treasure Chest';
  } else if (signal.intent === 'down') {
    statusHint = 'Looking Down — Diving deeper';
  } else if (signal.intent === 'up') {
    statusHint = 'Looking Up — Ascending toward surface';
  } else if (signal.intent === 'left' || signal.intent === 'right') {
    statusHint = signal.intent === 'left' ? 'Moving Left' : 'Moving Right';
  }

  let coachingPrompt = 'Look Down ↓ to dive • Stay Straight ● to swim steady';
  let suggestedCue: NeckIntent = 'down';

  if (world.chestOpened) {
    coachingPrompt = 'Treasure Found! Great neck control!';
    suggestedCue = 'neutral';
  } else if (world.isRechargingAir) {
    coachingPrompt = 'Keep Looking Up ↑ to fill your air tank';
    suggestedCue = 'up';
  } else if (world.buoyancyAssistActive || world.airPercent < 32) {
    if (isAtSurface) {
      coachingPrompt = 'At Surface! Hold Look Up ↑ to fill air tank!';
    } else if (world.depthMeters <= 10) {
      coachingPrompt = 'Almost there! Keep Looking Up ↑ to reach Surface';
    } else {
      coachingPrompt = 'Air Low! Look Up ↑ to rise to the surface';
    }
    suggestedCue = 'up';
  } else if (world.warnings.length > 0) {
    const w = world.warnings[0];
    if (w.fromSide === 'left' || w.x < world.diver.x) {
      coachingPrompt = 'Warning Ripple! Move to Right → gently';
      suggestedCue = 'right';
    } else {
      coachingPrompt = 'Warning Ripple! Move to Left ← gently';
      suggestedCue = 'left';
    }
  } else {
    const nearbyGem = world.diamonds.find(
      (d) => d.y > world.diver.y - 60 && d.y < WORLD_HEIGHT - 20 && Math.abs(d.x - world.diver.x) > 55,
    );
    if (nearbyGem) {
      if (nearbyGem.x < world.diver.x) {
        coachingPrompt = 'Diamond ahead! Move to Left ← to collect';
        suggestedCue = 'left';
      } else {
        coachingPrompt = 'Diamond ahead! Move to Right → to collect';
        suggestedCue = 'right';
      }
    } else if (world.depthMeters >= 85) {
      coachingPrompt = 'Treasure Chest below! Look Down ↓ to 100m';
      suggestedCue = 'down';
    } else if (signal.intent === 'down') {
      coachingPrompt = 'Diving deeper ↓ • Return Straight ● to rest anytime';
      suggestedCue = 'down';
    }
  }

  return {
    hud: {
      depthMeters: world.depthMeters,
      maxDepthMeters: MAX_DEPTH_METERS,
      airPercent: world.airPercent,
      isAirLow,
      isAtSurface,
      isRechargingAir: world.isRechargingAir,
      rechargeProgress: Math.min(1, world.rechargeHoldTimer / RECHARGE_HOLD_SECONDS),
      characterMood,
      diamondsCollected: world.diamondsCollected,
      score: world.score,
      combo: world.combo,
      statusHint,
      coachingPrompt,
      suggestedCue,
      activeIntent: signal.intent,
      activeWarningCount: world.warnings.length,
    },
    justCompleted,
  };
}

export function buildScoreBreakdown(
  world: GameWorldState,
  uiMode: UiThemeConfig['id'],
  romPreset: RomPresetId,
): ScoreBreakdown {
  const diamondPoints = world.diamondsCollected * 100;
  const treasureChestBonus = 1000;
  const remainingAirPercent = Math.round(world.airPercent);
  const remainingAirBonus = remainingAirPercent * 10;
  const totalScore =
    diamondPoints + world.comboBonusPoints + treasureChestBonus + remainingAirBonus;

  return {
    diamondsCollected: world.diamondsCollected,
    diamondPoints,
    comboBonusPoints: world.comboBonusPoints,
    treasureChestBonus,
    remainingAirPercent,
    remainingAirBonus,
    totalScore,
    elapsedSeconds: Math.round(world.elapsedSeconds),
    uiMode,
    romPreset,
    neckActivity: { ...world.neckStats },
  };
}
