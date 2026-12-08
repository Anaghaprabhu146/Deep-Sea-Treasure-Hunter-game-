import {
  Camera,
  Eye,
  HeartHandshake,
  HelpCircle,
  Keyboard,
  Play,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { ROM_PRESETS, UI_THEMES } from '../themes/uiThemes';
import type { ControlSource, RomPresetId, UiModeId } from '../types/game';

interface StartScreenProps {
  uiMode: UiModeId;
  onSelectUiMode: (mode: UiModeId) => void;
  romPreset: RomPresetId;
  onSelectRomPreset: (preset: RomPresetId) => void;
  controlSource: ControlSource;
  onSelectControlSource: (source: ControlSource) => void;
  bestScore: number;
  onStartCalibration: () => void;
}

const MODE_ORDER: UiModeId[] = ['calm', 'arcade', 'clarity'];
const ROM_ORDER: RomPresetId[] = ['gentle', 'medium', 'full'];

const SIMPLE_MODE_SUBTITLES: Record<UiModeId, string> = {
  calm: 'Soft colors & gentle pace',
  arcade: 'Vibrant reef & combos',
  clarity: 'High contrast & guide',
};

export function StartScreen({
  uiMode,
  onSelectUiMode,
  romPreset,
  onSelectRomPreset,
  controlSource,
  onSelectControlSource,
  bestScore,
  onStartCalibration,
}: StartScreenProps) {
  const [showGuide, setShowGuide] = useState(false);

  const modeIcons: Record<UiModeId, typeof HeartHandshake> = {
    calm: HeartHandshake,
    arcade: Sparkles,
    clarity: Eye,
  };

  return (
    <div className="welcome-stage">
      {/* Live Floating Character + Clean Playful Hero */}
      <div className="welcome-hero-row">
        <div className="welcome-character-wrap" aria-hidden="true">
          <img
            src="/assets/diver-hero.png"
            alt="Cartoon scuba diver"
            className="welcome-character-img"
          />
          <span className="welcome-bubble b1" />
          <span className="welcome-bubble b2" />
          <span className="welcome-bubble b3" />
        </div>

        <div className="welcome-hero">
          {bestScore > 0 && (
            <div className="game-kicker">
              <Trophy size={13} />
              Best Dive Score: {bestScore.toLocaleString()}
            </div>
          )}
          <h1 className="welcome-title">Deep Sea Treasure Hunter</h1>
          <p className="welcome-sub">
            Swim gently with comfortable neck movements to find the sunken treasure chest.
          </p>
        </div>
      </div>

      {/* Big Patient-Friendly Play Button + How to Play */}
      <div className="welcome-cta-row">
        <button type="button" className="play-big-btn" onClick={onStartCalibration}>
          <Play size={24} fill="currentColor" />
          {controlSource === 'webcam' ? 'PLAY • 3s Setup' : 'PLAY NOW'}
        </button>

        <button
          type="button"
          className="help-pill-btn"
          onClick={() => setShowGuide(true)}
        >
          <HelpCircle size={19} color="var(--accent)" />
          How to Play
        </button>
      </div>

      {/* Simple 3-Mode & Comfort Selector */}
      <div className="welcome-card">
        <div className="simple-mode-row">
          {MODE_ORDER.map((id) => {
            const theme = UI_THEMES[id];
            const Icon = modeIcons[id];
            const active = uiMode === id;
            return (
              <button
                key={id}
                type="button"
                className={`simple-mode-btn ${active ? 'active' : ''}`}
                onClick={() => onSelectUiMode(id)}
              >
                <span className="simple-mode-title">
                  <Icon size={18} color={active ? 'var(--accent)' : undefined} />
                  {theme.name.replace(' UI', '')}
                </span>
                <span className="simple-mode-sub">{SIMPLE_MODE_SUBTITLES[id]}</span>
              </button>
            );
          })}
        </div>

        <div className="simple-comfort-row">
          <div className="comfort-box">
            <span className="rig-label">Neck Comfort Range</span>
            <div className="seg-row">
              {ROM_ORDER.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`seg-btn ${romPreset === id ? 'active' : ''}`}
                  onClick={() => onSelectRomPreset(id)}
                >
                  <strong>{ROM_PRESETS[id].label}</strong>
                </button>
              ))}
            </div>
          </div>

          <div className="comfort-box">
            <span className="rig-label">Play With</span>
            <div className="seg-row">
              <button
                type="button"
                className={`seg-btn ${controlSource === 'webcam' ? 'active' : ''}`}
                onClick={() => onSelectControlSource('webcam')}
              >
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Camera size={13} /> Camera
                </strong>
              </button>
              <button
                type="button"
                className={`seg-btn ${controlSource === 'keyboard' ? 'active' : ''}`}
                onClick={() => onSelectControlSource('keyboard')}
              >
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Keyboard size={13} /> Keys
                </strong>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Patient-Friendly How to Play Modal */}
      {showGuide && (
        <div className="modal-backdrop" onClick={() => setShowGuide(false)}>
          <div className="game-panel modal-card" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <span className="game-kicker">Safe Neck Controls</span>
              <button
                type="button"
                className="secondary-btn"
                style={{ padding: '6px 10px' }}
                onClick={() => setShowGuide(false)}
              >
                <X size={16} />
              </button>
            </div>

            <h2 style={{ margin: '10px 0 4px', fontFamily: 'var(--font-display)', fontSize: 24 }}>
              How to Play
            </h2>

            <div className="guide-grid">
              <div className="guide-tile">
                <strong>↓ Look / Tilt Down</strong>
                <span>Dive deeper toward the 100m sunken treasure chest.</span>
              </div>
              <div className="guide-tile">
                <strong>● Neck Straight</strong>
                <span>Swim steadily & comfortably at your current depth.</span>
              </div>
              <div className="guide-tile">
                <strong>← / → Turn or Tilt</strong>
                <span>Collect diamonds and dodge sea creatures (1s+ warning ripple).</span>
              </div>
              <div className="guide-tile">
                <strong>↑ Look Up at Surface</strong>
                <span>Hold 2–5s near the top to recharge the in-game air tank.</span>
              </div>
            </div>

            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              The in-game air tank is purely a diving game animation and mechanic—not a real
              biometric or medical measurement. Press <strong>Pause & Rest</strong> (or Spacebar)
              anytime.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
