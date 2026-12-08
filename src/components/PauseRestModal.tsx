import { Play, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { ROM_PRESETS, UI_THEMES } from '../themes/uiThemes';
import type { NeckActivityStats, RomPresetId, UiModeId } from '../types/game';

interface PauseRestModalProps {
  uiMode: UiModeId;
  onChangeUiMode: (mode: UiModeId) => void;
  romPreset: RomPresetId;
  onChangeRomPreset: (preset: RomPresetId) => void;
  depthMeters: number;
  diamondsCollected: number;
  neckActivity?: NeckActivityStats;
  onResume: () => void;
  onRecalibrate: () => void;
  onExitHome: () => void;
}

export function PauseRestModal({
  uiMode,
  onChangeUiMode,
  romPreset,
  onChangeRomPreset,
  depthMeters,
  diamondsCollected,
  neckActivity,
  onResume,
  onRecalibrate,
  onExitHome,
}: PauseRestModalProps) {
  const totalMovements = neckActivity
    ? neckActivity.downCount +
      neckActivity.upCount +
      neckActivity.leftCount +
      neckActivity.rightCount
    : 0;

  return (
    <div className="modal-backdrop">
      <div className="game-panel modal-card">
        <span className="game-kicker">
          <SlidersHorizontal size={13} />
          Paused & Resting
        </span>
        <h2 style={{ margin: '10px 0 6px', fontFamily: 'var(--font-display)', fontSize: 25 }}>
          Take a Comfortable Breather
        </h2>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.5 }}>
          Your dive is safely held at <strong>{depthMeters.toFixed(0)}m</strong> depth with{' '}
          <strong>{diamondsCollected}</strong> diamonds. Relax your neck before resuming.
        </p>

        {neckActivity && (
          <div className="pause-activity-strip">
            <span>
              Neck Moves So Far: <strong>{totalMovements}</strong>
            </span>
            <span>
              ↓ Down: <strong>{neckActivity.downCount}</strong> · ↑ Up:{' '}
              <strong>{neckActivity.upCount}</strong> · ← Left:{' '}
              <strong>{neckActivity.leftCount}</strong> · → Right:{' '}
              <strong>{neckActivity.rightCount}</strong>
            </span>
          </div>
        )}

        <div style={{ marginTop: 16 }}>
          <div className="rig-label" style={{ marginBottom: 8 }}>
            Switch UI Experience Live
          </div>
          <div className="seg-row">
            {(['calm', 'arcade', 'clarity'] as UiModeId[]).map((id) => (
              <button
                key={id}
                type="button"
                className={`seg-btn ${uiMode === id ? 'active' : ''}`}
                onClick={() => onChangeUiMode(id)}
              >
                <strong>{UI_THEMES[id].name.replace(' UI', '')}</strong>
                <span>{UI_THEMES[id].badge}</span>
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <div className="rig-label" style={{ marginBottom: 8 }}>
            Adjust Range-of-Motion (ROM)
          </div>
          <div className="seg-row">
            {(['gentle', 'medium', 'full'] as RomPresetId[]).map((id) => (
              <button
                key={id}
                type="button"
                className={`seg-btn ${romPreset === id ? 'active' : ''}`}
                onClick={() => onChangeRomPreset(id)}
              >
                <strong>{ROM_PRESETS[id].label}</strong>
                <span>{ROM_PRESETS[id].maxPitchDeg}° tilt</span>
              </button>
            ))}
          </div>
        </div>

        <div className="modal-actions">
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="secondary-btn" onClick={onRecalibrate}>
              <RotateCcw size={15} /> Reset Pose (3s)
            </button>
            <button type="button" className="secondary-btn" onClick={onExitHome}>
              Title Menu
            </button>
          </div>
          <button type="button" className="primary-btn" onClick={onResume}>
            <Play size={16} fill="currentColor" /> Resume Dive
          </button>
        </div>
      </div>
    </div>
  );
}
