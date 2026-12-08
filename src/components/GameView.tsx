import { Gem, Pause, Trophy, Volume2, VolumeX, Wind } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  buildScoreBreakdown,
  createInitialGameWorld,
  stepGameWorld,
  type GameWorldState,
} from '../game/deepSeaEngine';
import { renderGameWorld } from '../game/renderer';
import { ROM_PRESETS, UI_THEMES } from '../themes/uiThemes';
import type { NeckPoseTracker } from '../tracking/neckPoseTracker';
import { computeNeckControlSignal } from '../tracking/poseMath';
import type {
  CalibratedBaseline,
  ControlSource,
  GameHudSnapshot,
  NeckActivityStats,
  NeckControlSignal,
  RomPresetId,
  ScoreBreakdown,
  UiModeId,
} from '../types/game';

interface GameViewProps {
  uiMode: UiModeId;
  romPreset: RomPresetId;
  controlSource: ControlSource;
  baseline: CalibratedBaseline;
  tracker: NeckPoseTracker;
  videoStream: MediaStream | null;
  paused: boolean;
  resetToken: number;
  onPause: (snapshot: {
    depthMeters: number;
    diamondsCollected: number;
    neckActivity: NeckActivityStats;
  }) => void;
  onVictory: (breakdown: ScoreBreakdown) => void;
}

const INITIAL_HUD: GameHudSnapshot = {
  depthMeters: 4,
  maxDepthMeters: 100,
  airPercent: 100,
  isAirLow: false,
  isAtSurface: true,
  isRechargingAir: false,
  rechargeProgress: 0,
  characterMood: 'happy',
  diamondsCollected: 0,
  score: 0,
  combo: 0,
  statusHint: 'Neck straight to swim steadily at this depth',
  coachingPrompt: 'Look Down ↓ to dive • Stay Straight ● to swim steady',
  suggestedCue: 'down',
  activeIntent: 'neutral',
  activeWarningCount: 0,
};

export function GameView({
  uiMode,
  romPreset,
  controlSource,
  baseline,
  tracker,
  videoStream,
  paused,
  resetToken,
  onPause,
  onVictory,
}: GameViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const worldRef = useRef<GameWorldState>(createInitialGameWorld());
  const keysRef = useRef<Set<string>>(new Set());
  const lastHudUpdateRef = useRef<number>(0);

  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState<boolean>(soundEngine.isMuted());

  const theme = UI_THEMES[uiMode];
  const rom = ROM_PRESETS[romPreset];

  useEffect(() => {
    worldRef.current = createInitialGameWorld();
    setHud(INITIAL_HUD);
  }, [resetToken]);

  // Underwater Background Music lifecycle
  useEffect(() => {
    if (paused) {
      soundEngine.stopMusic();
    } else {
      soundEngine.startMusic(uiMode);
    }
    return () => {
      soundEngine.stopMusic();
    };
  }, [paused, uiMode]);

  useEffect(() => {
    soundEngine.setMusicMode(uiMode);
  }, [uiMode]);

  useEffect(() => {
    if (controlSource !== 'webcam' || !videoRef.current || !videoStream) return;
    videoRef.current.srcObject = videoStream;
    void videoRef.current.play().catch(() => {});
  }, [controlSource, videoStream]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Escape') {
        e.preventDefault();
        if (!paused) {
          onPause({
            depthMeters: worldRef.current.depthMeters,
            diamondsCollected: worldRef.current.diamondsCollected,
            neckActivity: { ...worldRef.current.neckStats },
          });
        }
        return;
      }
      keysRef.current.add(e.code);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [paused, onPause]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const readKeyboardSignal = (): NeckControlSignal | null => {
      const keys = keysRef.current;
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      const down = keys.has('ArrowDown') || keys.has('KeyS');
      const up = keys.has('ArrowUp') || keys.has('KeyW');

      if (!left && !right && !down && !up) return null;

      const horizontal = (right ? 1 : 0) - (left ? 1 : 0);
      const vertical = (down ? 1 : 0) - (up ? 1 : 0);
      let intent: NeckControlSignal['intent'] = 'neutral';
      if (horizontal < 0) intent = 'left';
      else if (horizontal > 0) intent = 'right';
      else if (vertical > 0) intent = 'down';
      else if (vertical < 0) intent = 'up';

      return {
        horizontal,
        vertical,
        intent,
        isNeutral: false,
        deltaPitch: vertical * rom.maxPitchDeg,
        deltaYaw: horizontal * rom.maxYawDeg,
        faceDetected: true,
      };
    };

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      let signal: NeckControlSignal = {
        horizontal: 0,
        vertical: 0,
        intent: 'neutral',
        isNeutral: true,
        deltaPitch: 0,
        deltaYaw: 0,
        faceDetected: controlSource === 'keyboard',
      };

      const kbSignal = readKeyboardSignal();
      if (kbSignal) {
        signal = kbSignal;
      } else if (controlSource === 'webcam' && videoRef.current) {
        const pose = tracker.detectFrame(videoRef.current, now);
        signal = computeNeckControlSignal(pose, baseline, rom);
      }

      if (!paused) {
        const result = stepGameWorld(worldRef.current, dt, signal, theme, controlSource);
        if (now - lastHudUpdateRef.current > 70 || result.justCompleted) {
          lastHudUpdateRef.current = now;
          setHud(result.hud);
        }
        if (result.justCompleted) {
          onVictory(buildScoreBreakdown(worldRef.current, uiMode, romPreset));
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const cssW = Math.max(320, Math.floor(rect.width));
        const cssH = Math.max(240, Math.floor(rect.height));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.floor(cssW * dpr);
        const targetH = Math.floor(cssH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderGameWorld(ctx, cssW, cssH, worldRef.current, signal, theme);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [baseline, controlSource, onVictory, paused, rom, romPreset, theme, tracker, uiMode]);

  const toggleMute = () => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
    if (!next && !paused) {
      soundEngine.startMusic(uiMode);
    }
  };

  const airColor = hud.airPercent < 30 ? theme.colors.airLow : theme.colors.airHealthy;
  const depthPct = Math.max(0, Math.min(100, (hud.depthMeters / hud.maxDepthMeters) * 100));

  const moodBadgeMap = {
    normal: { emoji: '🙂', label: 'Steady' },
    lowAir: { emoji: '😮', label: 'Ow! Air Low' },
    happy: { emoji: '😊', label: 'Happy! Air Full' },
    celebrating: { emoji: '🎉', label: 'Happy!' },
  } as const;
  const currentMood = moodBadgeMap[hud.characterMood];

  return (
    <div className="play-viewport">
      <canvas ref={canvasRef} className="play-canvas" />

      {/* Top Floating Game HUD */}
      <div className="hud-overlay-top">
        <div className="hud-cluster">
          {/* In-Game Air Tank Capsule */}
          <div className={`hud-capsule ${theme.minimalHud ? 'minimal' : ''} ${hud.isAirLow ? 'air-low-alert' : ''}`}>
            <Wind size={20} color={airColor} />
            <div>
              <div className="hud-label" style={{ color: hud.isAirLow ? theme.colors.airLow : undefined }}>
                {hud.isAirLow
                  ? 'AIR LOW!'
                  : `In-Game Air ${hud.isRechargingAir ? '• Recharging' : ''}`}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginTop: 3 }}>
                <div className="tank-gauge-outer">
                  <div
                    className="tank-gauge-fill"
                    style={{
                      width: `${Math.max(0, Math.min(100, hud.airPercent))}%`,
                      backgroundColor: airColor,
                    }}
                  />
                </div>
                <span className="hud-num" style={{ fontSize: theme.minimalHud ? 21 : 17 }}>
                  {Math.round(hud.airPercent)}%
                </span>
              </div>
            </div>
          </div>

          {/* Character Mood Pill */}
          <div className={`hud-capsule ${hud.isAirLow ? 'air-low-alert' : ''}`}>
            <span style={{ fontSize: 22, lineHeight: 1 }}>{currentMood.emoji}</span>
            <div>
              <div className="hud-label">Diver Mood</div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 15,
                  fontWeight: 700,
                  color: hud.isAirLow ? theme.colors.airLow : theme.colors.airHealthy,
                }}
              >
                {currentMood.label}
              </div>
            </div>
          </div>

          {/* Diamonds Gem Counter */}
          <div className={`hud-capsule ${theme.minimalHud ? 'minimal' : ''}`}>
            <Gem size={20} color={theme.colors.diamondFill} />
            <div>
              <div className="hud-label">Diamonds</div>
              <div className="hud-num" style={{ color: theme.colors.diamondFill }}>
                {hud.diamondsCollected}
              </div>
            </div>
          </div>

          {/* Score & Combo Capsule (hidden in Calm Lagoon minimal HUD) */}
          {!theme.minimalHud && (
            <div className="hud-capsule">
              <Trophy size={19} color="var(--accent)" />
              <div>
                <div className="hud-label">
                  Score {theme.enableCombos && hud.combo > 1 ? `• ${hud.combo}x` : ''}
                </div>
                <div className="hud-num" style={{ color: 'var(--accent)' }}>
                  {hud.score.toLocaleString()}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Top-Right Actions */}
        <div className="hud-cluster">
          <button
            type="button"
            className="hud-icon-btn"
            onClick={toggleMute}
            title={muted ? 'Unmute music & audio' : 'Mute music & audio'}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <button
            type="button"
            className="hud-icon-btn hud-pause-btn"
            onClick={() =>
              onPause({
                depthMeters: worldRef.current.depthMeters,
                diamondsCollected: worldRef.current.diamondsCollected,
                neckActivity: { ...worldRef.current.neckStats },
              })
            }
          >
            <Pause size={17} /> Pause & Rest
          </button>
        </div>
      </div>

      {/* Right-Edge Vertical Depth Altimeter Ruler */}
      <div className="depth-ruler">
        <div style={{ textAlign: 'center' }}>
          <div className="hud-label" style={{ fontSize: 9.5 }}>
            Depth
          </div>
          <div className="hud-num" style={{ fontSize: 16 }}>
            {hud.depthMeters.toFixed(0)}m
          </div>
        </div>

        <div className="depth-track">
          <div className="depth-track-fill" style={{ height: `${depthPct}%` }} />
          <div className="depth-marker" style={{ top: `${depthPct}%` }} />
        </div>

        <div style={{ textAlign: 'center' }}>
          <div className="hud-label" style={{ fontSize: 9.5, color: '#fde047' }}>
            100m
          </div>
          <div style={{ fontSize: 10, fontWeight: 700, opacity: 0.85 }}>Chest</div>
        </div>
      </div>

      {/* Bottom-Right Mirrored Webcam PIP */}
      {controlSource === 'webcam' && (
        <div className="hud-webcam-pip">
          <video ref={videoRef} muted playsInline />
          <div className="hud-webcam-label">{UI_THEMES[uiMode].badge}</div>
        </div>
      )}

      {/* Bottom-Center Smart Live Instruction & Directional Cue Bar */}
      <div className="hud-coach-dock">
        <div className="hud-coach-prompt">{hud.coachingPrompt}</div>
        <div className="hud-cue-row" aria-label="Active neck movement cues">
          {(
            [
              { id: 'left', label: '← Left' },
              { id: 'down', label: '↓ Down' },
              { id: 'neutral', label: '● Steady' },
              { id: 'up', label: '↑ Up' },
              { id: 'right', label: 'Right →' },
            ] as const
          ).map((cue) => {
            const isActive = hud.activeIntent === cue.id;
            const isSuggested = !isActive && hud.suggestedCue === cue.id;
            return (
              <span
                key={cue.id}
                className={`hud-cue-pill ${isActive ? 'active' : ''} ${isSuggested ? 'suggested' : ''}`}
              >
                {cue.label}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
