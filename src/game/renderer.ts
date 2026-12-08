import type { UiThemeConfig } from '../themes/uiThemes';
import type { NeckControlSignal } from '../types/game';
import {
  MAX_DEPTH_METERS,
  RECHARGE_HOLD_SECONDS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type CreatureEntity,
  type DiamondEntity,
  type GameWorldState,
  type WarningRippleEntity,
} from './deepSeaEngine';

interface LoadedAssets {
  diverImg: HTMLImageElement;
  oceanBgImg: HTMLImageElement;
}

let cachedAssets: LoadedAssets | null = null;

function getAssets(): LoadedAssets {
  if (!cachedAssets && typeof Image !== 'undefined') {
    const diverImg = new Image();
    diverImg.src = '/assets/diver-hero.png';

    const oceanBgImg = new Image();
    oceanBgImg.src = '/assets/ocean-bg.jpg';

    cachedAssets = { diverImg, oceanBgImg };
  }
  return cachedAssets!;
}

/**
 * Renders a live underwater welcome backdrop with gently drifting sunlit water,
 * shimmering sunbeams, floating sparkles, and multi-sized rising bubbles.
 */
export function renderAmbientBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsed: number,
  theme: UiThemeConfig,
) {
  ctx.clearRect(0, 0, width, height);

  drawOceanPhotoBackground(ctx, width, height, 6, theme, true, elapsed);

  // Live animated sunlit light rays drifting gently across the water
  if (theme.id !== 'clarity') {
    ctx.save();
    const rayAlpha = theme.id === 'calm' ? 0.08 : 0.14;
    for (let i = 0; i < 5; i++) {
      const baseX = ((i + 0.35) / 5) * width + Math.sin(elapsed * 0.4 + i * 1.5) * 45;
      const grad = ctx.createLinearGradient(baseX, 0, baseX + 160, height * 0.85);
      grad.addColorStop(0, `rgba(224, 242, 254, ${rayAlpha})`);
      grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(baseX - 40, 0);
      ctx.lineTo(baseX + 55, 0);
      ctx.lineTo(baseX + 230, height * 0.85);
      ctx.lineTo(baseX + 35, height * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Live multi-sized glossy rising bubbles across the entire screen
  const bubbleCount = theme.id === 'calm' ? 28 : theme.id === 'clarity' ? 20 : 42;
  ctx.save();
  for (let i = 0; i < bubbleCount; i++) {
    const speed = 26 + (i % 6) * 11;
    const wobble = Math.sin(elapsed * (1.1 + (i % 3) * 0.35) + i * 1.7) * (14 + (i % 4) * 5);
    const bx = (((i * 97.4 + (i % 5) * 31) % width) + wobble + width) % width;
    const by = height + 24 - ((elapsed * speed + i * 67) % (height + 48));
    const r = 3 + (i % 5) * 2.4;

    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fillStyle =
      theme.id === 'clarity'
        ? 'rgba(0, 245, 212, 0.14)'
        : 'rgba(224, 242, 254, 0.22)';
    ctx.fill();
    ctx.strokeStyle =
      theme.id === 'clarity'
        ? 'rgba(0, 245, 212, 0.55)'
        : 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Glossy bubble highlight
    ctx.beginPath();
    ctx.arc(bx - r * 0.32, by - r * 0.32, Math.max(1.1, r * 0.28), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();
  }
  ctx.restore();

  // Gentle floating background diamonds drifting softly in the deep water
  if (theme.id !== 'clarity') {
    const gemPositions = [
      { x: width * 0.12, y: height * 0.32, phase: 0 },
      { x: width * 0.88, y: height * 0.38, phase: 2.1 },
    ];
    for (const g of gemPositions) {
      const gy = g.y + Math.sin(elapsed * 1.3 + g.phase) * 14;
      drawCartoonDiamond(
        ctx,
        {
          id: Math.round(g.phase * 10),
          x: g.x,
          y: gy,
          vx: 0,
          vy: 0,
          radius: 16,
          collected: false,
          sparklePhase: elapsed * 3 + g.phase,
        },
        elapsed,
        theme,
      );
    }
  }
}

export function renderGameWorld(
  ctx: CanvasRenderingContext2D,
  viewportW: number,
  viewportH: number,
  world: GameWorldState,
  signal: NeckControlSignal,
  theme: UiThemeConfig,
) {
  ctx.clearRect(0, 0, viewportW, viewportH);

  // 1. Edge-to-edge Ocean Background Image (adapted per UI mode & depth)
  drawOceanPhotoBackground(
    ctx,
    viewportW,
    viewportH,
    world.depthMeters,
    theme,
    false,
    world.elapsedSeconds,
  );

  // 2. Centered uniformly scaled 960x600 playfield (prevents distortion on any screen size)
  const scale = Math.min(viewportW / WORLD_WIDTH, viewportH / WORLD_HEIGHT);
  const offsetX = (viewportW - WORLD_WIDTH * scale) * 0.5;
  const offsetY = (viewportH - WORLD_HEIGHT * scale) * 0.5;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // Water Surface (real open sky + shimmering ocean waves) when near top (< 14m)
  if (world.depthMeters < 14) {
    drawRealisticSurface(ctx, world.depthMeters, world.elapsedSeconds, theme);
  }

  // Ambient & Recharge Bubbles (stay underwater below the realistic surface line)
  if (theme.showBubbles) {
    const surfaceCapY = world.depthMeters < 14 ? Math.max(-20, 188 - world.depthMeters * 15 + 8) : -20;
    ctx.save();
    for (const b of world.bubbles) {
      if (b.y < surfaceCapY) continue;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = b.isRechargeBubble
        ? `rgba(125, 249, 255, ${b.alpha})`
        : `rgba(224, 242, 254, ${b.alpha * 0.55})`;
      ctx.fill();
      ctx.strokeStyle = b.isRechargeBubble
        ? 'rgba(255, 255, 255, 0.85)'
        : 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, Math.max(1, b.r * 0.25), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.fill();
    }
    ctx.restore();
  }

  // Seabed & Sunken Treasure Chest near 100m
  if (world.depthMeters >= 84) {
    const progress = (world.depthMeters - 84) / 16;
    const floorY = WORLD_HEIGHT - progress * 115;
    drawSeabedAndTreasure(ctx, floorY, world.chestOpened, world.elapsedSeconds, theme);
  }

  // 1s+ Warning Ripples
  for (const w of world.warnings) {
    drawWarningRipple(ctx, w, theme);
  }

  // Diamonds
  for (const d of world.diamonds) {
    drawCartoonDiamond(ctx, d, world.elapsedSeconds, theme);
  }

  // Sea Creatures
  for (const c of world.creatures) {
    drawCartoonCreature(ctx, c, theme);
  }

  // Player Diver Character Sprite + Recharge Ring
  drawDiver(ctx, world, theme);

  // Clarity Focus Posture-Center Guide
  if (theme.showPostureGuide) {
    drawPostureCenterGuide(ctx, signal, theme);
  }

  // Floating Popups
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '800 20px "Fredoka", system-ui, sans-serif';
  for (const ft of world.floatingTexts) {
    const alpha = Math.max(0, 1 - ft.elapsed / ft.duration);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(2, 10, 24, 0.85)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();

  ctx.restore();
}

function drawOceanPhotoBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  depthMeters: number,
  theme: UiThemeConfig,
  isTitleScene: boolean,
  elapsed = 0,
) {
  const depthFactor = Math.min(1, depthMeters / MAX_DEPTH_METERS);

  // Base fallback gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, theme.colors.bgTop);
  bgGrad.addColorStop(0.55, theme.colors.bgMid);
  bgGrad.addColorStop(1, theme.colors.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const { oceanBgImg } = getAssets();
  if (oceanBgImg.complete && oceanBgImg.naturalWidth > 0) {
    // Cover-fit scaling + gentle live underwater sway & depth shift
    const scale = Math.max(width / oceanBgImg.naturalWidth, height / oceanBgImg.naturalHeight) * 1.1;
    const drawW = oceanBgImg.naturalWidth * scale;
    const drawH = oceanBgImg.naturalHeight * scale;
    const swayX = Math.sin(elapsed * 0.35) * 12;
    const swayY = Math.cos(elapsed * 0.45) * 6;
    const dx = (width - drawW) * 0.5 + swayX;
    const maxShift = Math.max(0, drawH - height);
    const dy = (isTitleScene ? -maxShift * 0.14 : -maxShift * depthFactor * 0.85) + swayY;

    ctx.save();
    if (theme.id === 'clarity') {
      ctx.globalAlpha = isTitleScene ? 0.24 : 0.16;
    } else if (theme.id === 'calm') {
      ctx.globalAlpha = 0.86;
    }
    ctx.drawImage(oceanBgImg, dx, dy, drawW, drawH);
    ctx.restore();
  }

  // Theme comfort overlays + depth darkening
  if (theme.id === 'calm') {
    ctx.fillStyle = 'rgba(18, 52, 62, 0.32)';
    ctx.fillRect(0, 0, width, height);
  } else if (theme.id === 'clarity') {
    ctx.fillStyle = 'rgba(4, 9, 22, 0.72)';
    ctx.fillRect(0, 0, width, height);
  }

  if (!isTitleScene && depthFactor > 0.08) {
    ctx.fillStyle = `rgba(2, 8, 22, ${depthFactor * 0.42})`;
    ctx.fillRect(0, 0, width, height);
  }
}

function drawRealisticSurface(
  ctx: CanvasRenderingContext2D,
  depthMeters: number,
  elapsed: number,
  theme: UiThemeConfig,
) {
  // At 0m the waterline sits around y=185; smoothly scrolls off top by 14m
  const baseSurfaceY = 188 - depthMeters * 15;
  if (baseSurfaceY <= -35) return;

  const leftEdge = -450;
  const rightEdge = WORLD_WIDTH + 450;
  const waveY = (x: number) =>
    baseSurfaceY +
    Math.sin(x * 0.022 + elapsed * 2.2) * 5.5 +
    Math.cos(x * 0.048 - elapsed * 1.6) * 2.5;

  ctx.save();

  // 1. Real Open Sky above the wavy waterline
  ctx.beginPath();
  ctx.moveTo(leftEdge, -300);
  ctx.lineTo(rightEdge, -300);
  for (let x = rightEdge; x >= leftEdge; x -= 20) {
    ctx.lineTo(x, waveY(x));
  }
  ctx.closePath();

  const skyGrad = ctx.createLinearGradient(0, -140, 0, Math.max(40, baseSurfaceY));
  if (theme.id === 'clarity') {
    skyGrad.addColorStop(0, '#0f172a');
    skyGrad.addColorStop(0.65, '#1e293b');
    skyGrad.addColorStop(1, '#334155');
  } else if (theme.id === 'calm') {
    skyGrad.addColorStop(0, '#6ba4b0');
    skyGrad.addColorStop(0.6, '#b7dfe2');
    skyGrad.addColorStop(1, '#e8f4f2');
  } else {
    skyGrad.addColorStop(0, '#38bdf8');
    skyGrad.addColorStop(0.55, '#bae6fd');
    skyGrad.addColorStop(1, '#fef9c3');
  }
  ctx.fillStyle = skyGrad;
  ctx.fill();

  // Clip sky elements cleanly above the waterline
  ctx.save();
  ctx.clip();

  // Warm sun orb & glow on the horizon
  if (theme.id !== 'clarity') {
    const sunX = WORLD_WIDTH * 0.56;
    const sunY = Math.max(-20, baseSurfaceY - 82);
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 150);
    sunGlow.addColorStop(
      0,
      theme.id === 'calm' ? 'rgba(255, 251, 235, 0.85)' : 'rgba(254, 249, 195, 0.95)',
    );
    sunGlow.addColorStop(0.35, 'rgba(254, 240, 138, 0.35)');
    sunGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
    ctx.fill();

    // Soft drifting clouds
    const cloudAlpha = theme.id === 'calm' ? 0.55 : 0.78;
    drawSoftCloud(ctx, 180 + Math.sin(elapsed * 0.08) * 28, baseSurfaceY - 95, 1.0, cloudAlpha);
    drawSoftCloud(ctx, 740 - Math.cos(elapsed * 0.06) * 24, baseSurfaceY - 78, 0.85, cloudAlpha);

    // Cruising propeller airplane across the open sky
    const planeX = ((elapsed * 46 + 220) % (WORLD_WIDTH + 320)) - 160;
    const planeY = baseSurfaceY - 88 + Math.sin(elapsed * 1.3) * 3;
    drawSkyAirplane(ctx, planeX, planeY, elapsed, theme.id === 'calm' ? 0.82 : 0.96);

    // Flock of animated flapping seabirds gliding across the sky
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    [
      { base: 310, yOff: 52, speed: 16, phase: 0 },
      { base: 336, yOff: 62, speed: 16, phase: 0.7 },
      { base: 360, yOff: 48, speed: 16, phase: 1.4 },
      { base: 620, yOff: 44, speed: -14, phase: 2.1 },
      { base: 648, yOff: 54, speed: -14, phase: 2.8 },
    ].forEach((b) => {
      const bx = ((b.base + elapsed * b.speed) % (WORLD_WIDTH + 80) + (WORLD_WIDTH + 80)) % (WORLD_WIDTH + 80) - 40;
      const by = baseSurfaceY - b.yOff + Math.sin(elapsed * 1.8 + b.phase) * 3;
      const flap = Math.sin(elapsed * 4.5 + b.phase) * 3.2;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by + flap);
      ctx.quadraticCurveTo(bx - 4.5, by - 4.5, bx, by);
      ctx.quadraticCurveTo(bx + 4.5, by - 4.5, bx + 9, by + flap);
      ctx.stroke();
    });
  }
  ctx.restore();

  // 2. Underside Shimmer Band (realistic water surface refraction edge)
  ctx.beginPath();
  for (let x = leftEdge; x <= rightEdge; x += 20) {
    const wy = waveY(x);
    if (x === leftEdge) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  for (let x = rightEdge; x >= leftEdge; x -= 20) {
    ctx.lineTo(x, waveY(x) + 18);
  }
  ctx.closePath();
  const meniscusGrad = ctx.createLinearGradient(0, baseSurfaceY - 6, 0, baseSurfaceY + 20);
  meniscusGrad.addColorStop(
    0,
    theme.id === 'clarity' ? 'rgba(255, 255, 255, 0.45)' : 'rgba(125, 211, 252, 0.72)',
  );
  meniscusGrad.addColorStop(1, 'rgba(14, 116, 144, 0)');
  ctx.fillStyle = meniscusGrad;
  ctx.fill();

  // 3. Crisp Bright Wave Crest & Sun-Glint Sparkles
  ctx.strokeStyle = theme.id === 'clarity' ? '#ffffff' : 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let x = leftEdge; x <= rightEdge; x += 18) {
    const wy = waveY(x);
    if (x === leftEdge) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  ctx.stroke();

  // Glinting wave highlights
  if (theme.id !== 'clarity') {
    for (let i = 0; i < 9; i++) {
      const gx = 120 + i * 95 + Math.sin(elapsed * 1.4 + i) * 18;
      const gy = waveY(gx) + 6;
      const alpha = 0.25 + 0.35 * Math.abs(Math.sin(elapsed * 2.5 + i * 1.1));
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.ellipse(gx, gy, 14, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Clean Surface Zone label tucked neatly in the left-side open sky away from center diver & top HUD
  if (baseSurfaceY > 95) {
    ctx.font = '700 12px "Fredoka", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.id === 'clarity' ? '#ffffff' : 'rgba(12, 42, 68, 0.78)';
    ctx.fillText('OCEAN SURFACE (0m–2.5m)', 24, baseSurfaceY - 14);
  }

  ctx.restore();
}

function drawSoftCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  alpha: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.arc(22, -6, 26, 0, Math.PI * 2);
  ctx.arc(48, 0, 20, 0, Math.PI * 2);
  ctx.arc(24, 8, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSkyAirplane(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  elapsed: number,
  alpha: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  // Soft white contrail puffs behind tail
  for (let i = 1; i <= 4; i++) {
    ctx.fillStyle = `rgba(255, 255, 255, ${0.42 - i * 0.08})`;
    ctx.beginPath();
    ctx.arc(-34 - i * 13, Math.sin(elapsed * 3 + i) * 1.2, 3.2 + i * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tail fin
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(-22, -2);
  ctx.lineTo(-30, -14);
  ctx.lineTo(-15, -4);
  ctx.closePath();
  ctx.fill();

  // Airplane fuselage
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Accent stripe & wing
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(-18, -1, 32, 2.5);

  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(-4, 2);
  ctx.lineTo(8, 2);
  ctx.lineTo(-10, 13);
  ctx.lineTo(-14, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Little cabin windows
  ctx.fillStyle = '#38bdf8';
  for (let w = -8; w <= 10; w += 6) {
    ctx.beginPath();
    ctx.arc(w, -2.5, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spinning nose propeller blur
  const propH = 5 + Math.abs(Math.sin(elapsed * 28)) * 7;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(27, -propH);
  ctx.lineTo(27, propH);
  ctx.stroke();

  ctx.restore();
}

function drawSeabedAndTreasure(
  ctx: CanvasRenderingContext2D,
  floorY: number,
  chestOpened: boolean,
  elapsed: number,
  theme: UiThemeConfig,
) {
  ctx.save();
  const sandGrad = ctx.createLinearGradient(0, floorY, 0, WORLD_HEIGHT + 120);
  sandGrad.addColorStop(0, theme.id === 'clarity' ? '#334155' : '#e6c37a');
  sandGrad.addColorStop(1, theme.id === 'clarity' ? '#0f172a' : '#a17c42');
  ctx.fillStyle = sandGrad;

  ctx.beginPath();
  ctx.moveTo(-300, WORLD_HEIGHT + 200);
  ctx.lineTo(-300, floorY + 18);
  for (let x = -300; x <= WORLD_WIDTH + 300; x += 60) {
    ctx.lineTo(x, floorY + Math.sin(x * 0.015) * 10);
  }
  ctx.lineTo(WORLD_WIDTH + 300, WORLD_HEIGHT + 200);
  ctx.closePath();
  ctx.fill();

  const cx = WORLD_WIDTH * 0.5;
  const cy = floorY + 8;

  const glowRadius = chestOpened ? 170 : 92 + Math.sin(elapsed * 3) * 12;
  const glow = ctx.createRadialGradient(cx, cy - 22, 8, cx, cy - 22, glowRadius);
  glow.addColorStop(0, chestOpened ? 'rgba(253, 224, 71, 0.88)' : 'rgba(250, 204, 21, 0.45)');
  glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy - 22, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  // Treasure Chest
  ctx.fillStyle = '#854d0e';
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(cx - 52, cy - 34, 104, 54, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(cx - 34, cy - 33, 9, 52);
  ctx.fillRect(cx + 25, cy - 33, 9, 52);

  if (chestOpened) {
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(cx + i * 11, cy - 36 - Math.abs(i % 2) * 5, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fde047';
      ctx.fill();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.translate(cx - 52, cy - 34);
  if (chestOpened) ctx.rotate(-0.55);
  ctx.fillStyle = '#a16207';
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(0, -28, 104, 30, [15, 15, 3, 3]);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(cx - 10, cy - 32, 20, 22, 5);
  ctx.fill();
  ctx.stroke();

  ctx.font = '800 14px "Fredoka", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  ctx.fillText('SUNKEN TREASURE CHEST', cx, cy + 40);
  ctx.restore();
}

function drawWarningRipple(
  ctx: CanvasRenderingContext2D,
  w: WarningRippleEntity,
  theme: UiThemeConfig,
) {
  const t = Math.min(1, w.elapsed / w.duration);
  const pulse = 18 + t * 38;
  const alpha = 0.9 * (1 - t * 0.3);

  ctx.save();
  ctx.strokeStyle = theme.colors.warningColor;
  ctx.lineWidth = theme.highContrastShapes ? 4 : 3;
  ctx.globalAlpha = alpha;

  ctx.beginPath();
  ctx.arc(w.x, w.y, pulse, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(w.x, w.y, pulse * 0.56, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = theme.colors.warningColor;
  ctx.beginPath();
  ctx.arc(w.x, w.y, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#04101d';
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const arrow = w.fromSide === 'left' ? '→' : w.fromSide === 'right' ? '←' : '↑';
  ctx.fillText(arrow, w.x, w.y + 1);
  ctx.restore();
}

function drawCartoonDiamond(
  ctx: CanvasRenderingContext2D,
  d: DiamondEntity,
  elapsed: number,
  theme: UiThemeConfig,
) {
  const pulse = 1 + Math.sin(d.sparklePhase) * 0.08;
  const r = d.radius * pulse;

  ctx.save();
  ctx.translate(d.x, d.y);

  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.9);
  glow.addColorStop(0, theme.colors.accentSoft);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-r * 0.55, -r * 0.78);
  ctx.lineTo(r * 0.55, -r * 0.78);
  ctx.lineTo(r * 0.96, -r * 0.16);
  ctx.lineTo(0, r * 0.98);
  ctx.lineTo(-r * 0.96, -r * 0.16);
  ctx.closePath();
  ctx.fillStyle = theme.colors.diamondFill;
  ctx.fill();
  ctx.strokeStyle = theme.highContrastShapes ? '#ffffff' : '#082f49';
  ctx.lineWidth = theme.highContrastShapes ? 3 : 2.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-r * 0.96, -r * 0.16);
  ctx.lineTo(r * 0.96, -r * 0.16);
  ctx.moveTo(-r * 0.35, -r * 0.78);
  ctx.lineTo(-r * 0.45, -r * 0.16);
  ctx.lineTo(0, r * 0.98);
  ctx.moveTo(r * 0.35, -r * 0.78);
  ctx.lineTo(r * 0.45, -r * 0.16);
  ctx.lineTo(0, r * 0.98);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const starScale = 0.6 + 0.4 * Math.sin(elapsed * 5 + d.id);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(r * 0.42, -r * 0.48, 2.8 * starScale, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawCartoonCreature(ctx: CanvasRenderingContext2D, c: CreatureEntity, theme: UiThemeConfig) {
  ctx.save();
  ctx.translate(c.x, c.y);

  const outline = theme.highContrastShapes ? '#ffffff' : '#0f172a';

  if (c.kind === 'jellyfish') {
    ctx.strokeStyle = theme.colors.creatureAccent;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6, 4);
      ctx.quadraticCurveTo(
        i * 8 + Math.sin(c.phase + i) * 7,
        19,
        i * 6 + Math.cos(c.phase + i) * 5,
        32,
      );
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 4, c.radius * 0.96, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = theme.colors.creatureFill;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-7, -6, 4.2, 0, Math.PI * 2);
    ctx.arc(7, -6, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-7, -6, 2.1, 0, Math.PI * 2);
    ctx.arc(7, -6, 2.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.kind === 'puffer') {
    const r = c.radius * (0.95 + Math.sin(c.phase) * 0.07);
    ctx.strokeStyle = theme.colors.creatureAccent;
    ctx.lineWidth = 3;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 5) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
      ctx.lineTo(Math.cos(a) * (r + 8), Math.sin(a) * (r + 8));
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = theme.colors.creatureFill;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-8, -4, 5, 0, Math.PI * 2);
    ctx.arc(8, -4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-7.5, -4, 2.4, 0, Math.PI * 2);
    ctx.arc(8.5, -4, 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 5, 4, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const dir = c.vx >= 0 ? 1 : -1;
    ctx.scale(dir, 1);
    const wing = Math.sin(c.phase) * 6;
    ctx.beginPath();
    ctx.moveTo(c.radius * 1.15, 0);
    ctx.quadraticCurveTo(0, -c.radius * 1.15 - wing, -c.radius, -4);
    ctx.lineTo(-c.radius * 1.55, 0);
    ctx.lineTo(-c.radius, 4);
    ctx.quadraticCurveTo(0, c.radius * 1.15 + wing, c.radius * 1.15, 0);
    ctx.closePath();
    ctx.fillStyle = theme.colors.creatureFill;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(14, -4, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(15, -4, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawDiver(ctx: CanvasRenderingContext2D, world: GameWorldState, theme: UiThemeConfig) {
  const { diver, isRechargingAir, airPercent, happyMoodTimer, chestOpened, elapsedSeconds } = world;
  const isAirLow = airPercent < 30 && !chestOpened;
  const isHappy = chestOpened || happyMoodTimer > 0 || airPercent >= 98;
  const happyBounce = chestOpened ? Math.abs(Math.sin(elapsedSeconds * 7)) * -10 : 0;
  const bobY = Math.sin(diver.swimPhase) * 4 + happyBounce;
  const swimTilt = diver.tiltAngle + Math.sin(diver.swimPhase * 0.7) * 0.04;

  // Low-air pulsing coral ring OR Happy celebration aura
  if (isAirLow) {
    const pulse = 0.45 + 0.35 * Math.sin(elapsedSeconds * 7);
    ctx.save();
    ctx.beginPath();
    ctx.arc(diver.x, diver.y + bobY, 58, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(251, 113, 133, ${pulse})`;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  } else if (isHappy && !isRechargingAir) {
    ctx.save();
    for (let s = 0; s < 4; s++) {
      const angle = elapsedSeconds * 2.4 + (s * Math.PI) / 2;
      const sx = diver.x + Math.cos(angle) * 56;
      const sy = diver.y + bobY + Math.sin(angle) * 44;
      ctx.fillStyle = chestOpened ? '#fde047' : theme.colors.airHealthy;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.save();
  if (diver.invulnTimer > 0 && Math.floor(diver.invulnTimer * 10) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  drawDiverSprite(ctx, diver.x, diver.y + bobY, 108, diver.facing, swimTilt, theme);
  ctx.restore();

  // Subtle vertical water streak lines when actively diving down or rising up
  if (diver.tiltAngle > 0.48 || diver.tiltAngle < 0.02) {
    const isDiving = diver.tiltAngle > 0.48;
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.48)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const sx = diver.x + i * 24;
      const offset = ((elapsedSeconds * 110 + i * 19) % 34);
      const sy = isDiving ? diver.y - 26 - offset : diver.y + 26 + offset;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy + (isDiving ? -14 : 14));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Cartoon sweat drop & "AIR LOW! Ow!" mood badge when air is low
  if (isAirLow && !isRechargingAir) {
    const dropOffset = (elapsedSeconds * 24) % 16;
    ctx.save();
    // Sweat drop near diver forehead
    ctx.fillStyle = '#7dd3fc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(diver.x + 26 * diver.facing, diver.y + bobY - 38 + dropOffset);
    ctx.quadraticCurveTo(
      diver.x + 32 * diver.facing,
      diver.y + bobY - 29 + dropOffset,
      diver.x + 26 * diver.facing,
      diver.y + bobY - 26 + dropOffset,
    );
    ctx.quadraticCurveTo(
      diver.x + 20 * diver.facing,
      diver.y + bobY - 29 + dropOffset,
      diver.x + 26 * diver.facing,
      diver.y + bobY - 38 + dropOffset,
    );
    ctx.fill();
    ctx.stroke();

    drawMoodSpeechPill(ctx, diver.x, diver.y + bobY - 64, '😮 Ow! AIR LOW!', '#fb7185', '#ffffff');
    ctx.restore();
  } else if (chestOpened) {
    drawMoodSpeechPill(ctx, diver.x, diver.y + bobY - 66, '😄 Happy! Treasure!', '#fde047', '#04101d');
  } else if (happyMoodTimer > 0 && airPercent >= 95 && elapsedSeconds > 2) {
    drawMoodSpeechPill(ctx, diver.x, diver.y + bobY - 64, '😊 Happy! Air Full!', theme.colors.airHealthy, '#04101d');
  }

  // Visual Game-World Air-Tank Recharge Ring at Surface
  if (isRechargingAir) {
    const progress = Math.min(1, world.rechargeHoldTimer / RECHARGE_HOLD_SECONDS);
    ctx.save();
    ctx.translate(diver.x, diver.y + bobY);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = theme.colors.airHealthy;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 62, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.stroke();

    ctx.font = '800 15px "Fredoka", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`RECHARGING ${Math.round(progress * 100)}%`, 0, -72);
    ctx.restore();
  }
}

function drawMoodSpeechPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bgColor: string,
  textColor: string,
) {
  ctx.save();
  ctx.font = '800 13px "Fredoka", system-ui, sans-serif';
  const paddingX = 12;
  const textW = ctx.measureText(text).width;
  const pillW = textW + paddingX * 2;
  const pillH = 26;

  ctx.fillStyle = bgColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - pillW * 0.5, y - pillH * 0.5, pillW, pillH, 13);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawDiverSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  facing: 1 | -1,
  tiltAngle: number,
  theme: UiThemeConfig,
) {
  const { diverImg } = getAssets();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  // Apply pitch tilt after horizontal mirror so positive tiltAngle always pitches head DOWN
  ctx.rotate(tiltAngle);

  if (theme.highContrastShapes) {
    // High-contrast crisp aura for Clarity Focus mode
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.54, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 245, 212, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  if (diverImg.complete && diverImg.naturalWidth > 0) {
    const aspect = diverImg.naturalWidth / diverImg.naturalHeight;
    const drawH = size;
    const drawW = drawH * aspect;
    ctx.drawImage(diverImg, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  } else {
    // Minimal loading fallback circle until image finishes decoding
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fillStyle = theme.colors.diverSuit;
    ctx.fill();
  }

  ctx.restore();
}

function drawPostureCenterGuide(
  ctx: CanvasRenderingContext2D,
  signal: NeckControlSignal,
  theme: UiThemeConfig,
) {
  const cx = WORLD_WIDTH * 0.5;
  const cy = WORLD_HEIGHT * 0.5;
  const boxHalf = 58;

  ctx.save();
  ctx.strokeStyle = signal.isNeutral ? '#00f5d4' : 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = signal.isNeutral ? 2.8 : 1.8;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(cx - boxHalf, cy - boxHalf, boxHalf * 2, boxHalf * 2);
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.moveTo(cx - 12, cy);
  ctx.lineTo(cx + 12, cy);
  ctx.moveTo(cx, cy - 12);
  ctx.lineTo(cx, cy + 12);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.stroke();

  const dotX = cx + signal.horizontal * boxHalf * 1.45;
  const dotY = cy + signal.vertical * boxHalf * 1.45;
  ctx.beginPath();
  ctx.arc(dotX, dotY, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = signal.isNeutral ? '#00f5d4' : theme.colors.accent;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = '800 14px "Fredoka", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  const labelMap: Record<NeckControlSignal['intent'], string> = {
    neutral: '● STEADY NEUTRAL',
    down: '↓ DIVING DEEPER',
    up: '↑ ASCENDING / RECHARGE',
    left: '← TURNING LEFT',
    right: 'TURNING RIGHT →',
  };
  ctx.fillText(labelMap[signal.intent], cx, cy + boxHalf + 26);
  ctx.restore();
}
