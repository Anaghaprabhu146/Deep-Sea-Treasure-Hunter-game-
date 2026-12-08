import { Activity, Award, Home, Music, RotateCcw } from 'lucide-react';
import { ROM_PRESETS, UI_THEMES } from '../themes/uiThemes';
import type { ScoreBreakdown } from '../types/game';

interface VictoryScreenProps {
  breakdown: ScoreBreakdown;
  onPlayAgain: () => void;
  onReturnHome: () => void;
}

export function VictoryScreen({
  breakdown,
  onPlayAgain,
  onReturnHome,
}: VictoryScreenProps) {
  const theme = UI_THEMES[breakdown.uiMode];
  const rom = ROM_PRESETS[breakdown.romPreset];
  const neck = breakdown.neckActivity;
  const totalMovements =
    neck.downCount + neck.upCount + neck.leftCount + neck.rightCount;

  const formatSec = (s: number) => `${s.toFixed(1)}s`;

  return (
    <div className="title-screen" style={{ maxWidth: 740 }}>
      <div className="game-panel">
        <div className="victory-hero-row">
          <div className="victory-happy-diver" aria-hidden="true">
            <img
              src="/assets/diver-hero.png"
              alt="Happy celebrating scuba diver"
              className="welcome-character-img"
            />
            <span className="celebration-sparkle s1">✨</span>
            <span className="celebration-sparkle s2">🎉</span>
            <span className="celebration-sparkle s3">⭐</span>
          </div>

          <div style={{ flex: '1 1 320px' }}>
            <span className="game-kicker">
              <Award size={14} />
              Sunken Treasure Chest Unlocked!
            </span>
            <h1 className="game-title" style={{ marginTop: 8, fontSize: '2rem' }}>
              Dive Complete! 😄
            </h1>
            <p className="game-subtitle" style={{ marginTop: 4 }}>
              Reached 100m in <strong>{breakdown.elapsedSeconds}s</strong> using{' '}
              <strong>{theme.name}</strong> ({rom.label} ROM).
            </p>
            <div className="celebration-song-pill">
              <Music size={14} /> Celebration Song Playing
            </div>
          </div>
        </div>

        {/* Neck Activity Output Section */}
        <div className="neck-summary-box">
          <div className="neck-summary-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <Activity size={17} color="var(--accent)" />
              <strong>Neck Activity Summary ({totalMovements} Total Movements)</strong>
            </span>
            <span className="mode-chip">
              {neck.controlSource === 'webcam' ? 'Camera Tracked' : 'Keyboard Practice'}
            </span>
          </div>

          <div className="neck-stats-grid">
            <div className="neck-stat-card">
              <span className="neck-stat-dir">↓ Look / Tilt Down</span>
              <strong>{neck.downCount}×</strong>
              <small>
                {formatSec(neck.activeDownSec)} active
                {neck.controlSource === 'webcam' && neck.maxDownDeg > 0
                  ? ` · peak ${neck.maxDownDeg.toFixed(0)}°`
                  : ''}
              </small>
            </div>

            <div className="neck-stat-card">
              <span className="neck-stat-dir">↑ Look / Tilt Up</span>
              <strong>{neck.upCount}×</strong>
              <small>
                {formatSec(neck.activeUpSec)} active
                {neck.surfaceRechargesCompleted > 0
                  ? ` · ${neck.surfaceRechargesCompleted} recharge`
                  : ''}
              </small>
            </div>

            <div className="neck-stat-card">
              <span className="neck-stat-dir">← Turn / Tilt Left</span>
              <strong>{neck.leftCount}×</strong>
              <small>
                {formatSec(neck.activeLeftSec)} active
                {neck.controlSource === 'webcam' && neck.maxLeftDeg > 0
                  ? ` · peak ${neck.maxLeftDeg.toFixed(0)}°`
                  : ''}
              </small>
            </div>

            <div className="neck-stat-card">
              <span className="neck-stat-dir">→ Turn / Tilt Right</span>
              <strong>{neck.rightCount}×</strong>
              <small>
                {formatSec(neck.activeRightSec)} active
                {neck.controlSource === 'webcam' && neck.maxRightDeg > 0
                  ? ` · peak ${neck.maxRightDeg.toFixed(0)}°`
                  : ''}
              </small>
            </div>
          </div>

          <div className="neck-neutral-row">
            <span>
              ● Comfortable Neutral Steady Swimming:{' '}
              <strong>{formatSec(neck.neutralSteadySec)}</strong>
            </span>
            <span>
              ROM Preset: <strong>{rom.label}</strong>
            </span>
          </div>
        </div>

        {/* Score Breakdown */}
        <div className="score-list">
          <div className="score-item">
            <span>Diamonds Collected ({breakdown.diamondsCollected} × 100)</span>
            <strong>+{breakdown.diamondPoints.toLocaleString()}</strong>
          </div>
          {breakdown.comboBonusPoints > 0 && (
            <div className="score-item">
              <span>Arcade Reef Combo Bonus</span>
              <strong>+{breakdown.comboBonusPoints.toLocaleString()}</strong>
            </div>
          )}
          <div className="score-item">
            <span>Sunken Treasure Chest Bonus</span>
            <strong>+{breakdown.treasureChestBonus.toLocaleString()}</strong>
          </div>
          <div className="score-item">
            <span>Remaining In-Game Air-Tank Bonus ({breakdown.remainingAirPercent}% × 10)</span>
            <strong>+{breakdown.remainingAirBonus.toLocaleString()}</strong>
          </div>
          <div className="score-item grand">
            <span>Total Dive Score</span>
            <span style={{ color: 'var(--accent)' }}>
              {breakdown.totalScore.toLocaleString()}
            </span>
          </div>
        </div>

        <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)' }}>
          Note: The in-game air tank and neck activity counts are session feedback for the game
          exercise—not a clinical or medical diagnosis.
        </p>

        <div className="modal-actions">
          <button type="button" className="secondary-btn" onClick={onReturnHome}>
            <Home size={16} /> Title Menu
          </button>
          <button type="button" className="primary-btn" onClick={onPlayAgain}>
            <RotateCcw size={16} /> Dive Again
          </button>
        </div>
      </div>
    </div>
  );
}
