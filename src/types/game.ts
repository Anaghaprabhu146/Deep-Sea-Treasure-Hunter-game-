export type UiModeId = 'calm' | 'arcade' | 'clarity';

export type RomPresetId = 'gentle' | 'medium' | 'full';

export type ControlSource = 'webcam' | 'keyboard';

export type ScreenState = 'home' | 'calibrating' | 'playing' | 'paused' | 'victory';

export type NeckIntent = 'neutral' | 'down' | 'up' | 'left' | 'right';

export type CharacterMood = 'normal' | 'lowAir' | 'happy' | 'celebrating';

export interface HeadPose {
  /** Degrees: positive = looking down, negative = looking up */
  pitch: number;
  /** Degrees: positive = turning/tilting right, negative = left */
  yaw: number;
  /** Degrees: head tilt roll */
  roll: number;
  /** Whether a face is currently detected */
  faceDetected: boolean;
  /** Timestamp in ms */
  timestamp: number;
}

export interface CalibratedBaseline {
  pitch: number;
  yaw: number;
  roll: number;
}

export interface NeckControlSignal {
  /** Normalized horizontal input in [-1, 1] (-1 = left, +1 = right) */
  horizontal: number;
  /** Normalized vertical input in [-1, 1] (+1 = down/dive, -1 = up/ascend) */
  vertical: number;
  /** Primary discrete posture label for clear patient feedback */
  intent: NeckIntent;
  /** Whether currently inside the comfortable neutral deadzone */
  isNeutral: boolean;
  /** Relative pitch delta from calibrated neutral (deg) */
  deltaPitch: number;
  /** Relative yaw delta from calibrated neutral (deg) */
  deltaYaw: number;
  faceDetected: boolean;
}

export interface RomPresetConfig {
  id: RomPresetId;
  label: string;
  subtitle: string;
  maxPitchDeg: number;
  maxYawDeg: number;
  deadzonePitchDeg: number;
  deadzoneYawDeg: number;
}

export interface NeckActivityStats {
  downCount: number;
  upCount: number;
  leftCount: number;
  rightCount: number;
  activeDownSec: number;
  activeUpSec: number;
  activeLeftSec: number;
  activeRightSec: number;
  neutralSteadySec: number;
  surfaceRechargesCompleted: number;
  maxDownDeg: number;
  maxUpDeg: number;
  maxLeftDeg: number;
  maxRightDeg: number;
  controlSource: ControlSource;
}

export interface ScoreBreakdown {
  diamondsCollected: number;
  diamondPoints: number;
  comboBonusPoints: number;
  treasureChestBonus: number;
  remainingAirPercent: number;
  remainingAirBonus: number;
  totalScore: number;
  elapsedSeconds: number;
  uiMode: UiModeId;
  romPreset: RomPresetId;
  neckActivity: NeckActivityStats;
}

export interface GameHudSnapshot {
  depthMeters: number;
  maxDepthMeters: number;
  airPercent: number;
  isAirLow: boolean;
  isAtSurface: boolean;
  isRechargingAir: boolean;
  rechargeProgress: number; // 0 to 1 over ~2.5s hold
  characterMood: CharacterMood;
  diamondsCollected: number;
  score: number;
  combo: number;
  statusHint: string;
  coachingPrompt: string;
  suggestedCue: NeckIntent;
  activeIntent: NeckIntent;
  activeWarningCount: number;
}
