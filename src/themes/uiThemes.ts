import type { RomPresetConfig, RomPresetId, UiModeId } from '../types/game';

export interface UiThemeConfig {
  id: UiModeId;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  // Gameplay comfort tuning
  speedMultiplier: number;
  spawnIntervalMultiplier: number;
  warningDurationSec: number; // >= 1.0s per clinical design
  airDrainPerSec: number;
  enableCombos: boolean;
  // Canvas rendering flags
  showSunbeams: boolean;
  showCorals: boolean;
  showBubbles: boolean;
  showPostureGuide: boolean;
  showDirectionalArrows: boolean;
  highContrastShapes: boolean;
  minimalHud: boolean;
  // Palette
  colors: {
    bgTop: string;
    bgMid: string;
    bgBottom: string;
    surfaceBg: string;
    cardBg: string;
    cardBorder: string;
    textPrimary: string;
    textSecondary: string;
    accent: string;
    accentSoft: string;
    diverSuit: string;
    diverTrim: string;
    diverVisor: string;
    diamondFill: string;
    diamondStroke: string;
    creatureFill: string;
    creatureAccent: string;
    warningColor: string;
    airHealthy: string;
    airLow: string;
    coralColors: string[];
  };
}

export const UI_THEMES: Record<UiModeId, UiThemeConfig> = {
  calm: {
    id: 'calm',
    name: 'Calm Lagoon UI',
    badge: 'Gentle Mode',
    tagline: 'Soft low-glare visuals, extra-large minimal HUD & slower pacing',
    description:
      'Designed for patients experiencing neck pain, stiffness, or dizziness. Soft muted tones, generous 1.3s warning ripples, and calm audio.',
    speedMultiplier: 0.7,
    spawnIntervalMultiplier: 1.3,
    warningDurationSec: 1.3,
    airDrainPerSec: 1.6,
    enableCombos: false,
    showSunbeams: false,
    showCorals: true,
    showBubbles: true,
    showPostureGuide: false,
    showDirectionalArrows: false,
    highContrastShapes: false,
    minimalHud: true,
    colors: {
      bgTop: '#244f5c',
      bgMid: '#1a3b47',
      bgBottom: '#102630',
      surfaceBg: '#0f232c',
      cardBg: 'rgba(20, 46, 56, 0.88)',
      cardBorder: 'rgba(148, 210, 189, 0.28)',
      textPrimary: '#eef6f7',
      textSecondary: '#b4d2d6',
      accent: '#7ec8be',
      accentSoft: 'rgba(126, 200, 190, 0.18)',
      diverSuit: '#6bb9b0',
      diverTrim: '#cbe9e5',
      diverVisor: '#dff6f4',
      diamondFill: '#9be7e0',
      diamondStroke: '#e2fbf9',
      creatureFill: '#c98a9b',
      creatureAccent: '#f0cad4',
      warningColor: '#f2cc8f',
      airHealthy: '#81c7be',
      airLow: '#e8a87c',
      coralColors: ['#366973', '#497d80', '#5e8c87'],
    },
  },
  arcade: {
    id: 'arcade',
    name: 'Arcade Reef UI',
    badge: 'Adventure Mode',
    tagline: 'Vibrant sunbeams, rising bubbles, glowing corals & diamond combos',
    description:
      'Classic underwater adventure feel with animated sunbeams, glowing reef flora, combo multipliers, and energetic sound effects.',
    speedMultiplier: 1.0,
    spawnIntervalMultiplier: 1.0,
    warningDurationSec: 1.0,
    airDrainPerSec: 2.1,
    enableCombos: true,
    showSunbeams: true,
    showCorals: true,
    showBubbles: true,
    showPostureGuide: false,
    showDirectionalArrows: false,
    highContrastShapes: false,
    minimalHud: false,
    colors: {
      bgTop: '#0284c7',
      bgMid: '#035388',
      bgBottom: '#0a1f44',
      surfaceBg: '#071b3a',
      cardBg: 'rgba(9, 30, 66, 0.86)',
      cardBorder: 'rgba(56, 189, 248, 0.42)',
      textPrimary: '#f0f9ff',
      textSecondary: '#bae6fd',
      accent: '#38bdf8',
      accentSoft: 'rgba(56, 189, 248, 0.2)',
      diverSuit: '#fb923c',
      diverTrim: '#fde047',
      diverVisor: '#7dd3fc',
      diamondFill: '#22d3ee',
      diamondStroke: '#ffffff',
      creatureFill: '#f43f5e',
      creatureAccent: '#fda4af',
      warningColor: '#fbbf24',
      airHealthy: '#34d399',
      airLow: '#fb7185',
      coralColors: ['#ec4899', '#a855f7', '#14b8a6', '#f97316'],
    },
  },
  clarity: {
    id: 'clarity',
    name: 'Clarity Focus UI',
    badge: 'High-Contrast Mode',
    tagline: 'Color-blind-safe high contrast, pose-center guide & clear cues',
    description:
      'Distraction-free visuals with bold distinct shapes, live pose-center crosshair guide, and clear directional arrows to minimize eye strain.',
    speedMultiplier: 0.85,
    spawnIntervalMultiplier: 1.15,
    warningDurationSec: 1.15,
    airDrainPerSec: 1.85,
    enableCombos: false,
    showSunbeams: false,
    showCorals: false,
    showBubbles: false,
    showPostureGuide: true,
    showDirectionalArrows: true,
    highContrastShapes: true,
    minimalHud: false,
    colors: {
      bgTop: '#081226',
      bgMid: '#050b18',
      bgBottom: '#02050c',
      surfaceBg: '#030712',
      cardBg: 'rgba(5, 11, 24, 0.95)',
      cardBorder: '#ffffff',
      textPrimary: '#ffffff',
      textSecondary: '#e2e8f0',
      accent: '#ffd400',
      accentSoft: 'rgba(255, 212, 0, 0.2)',
      diverSuit: '#00f5d4',
      diverTrim: '#ffffff',
      diverVisor: '#ffd400',
      diamondFill: '#ffd400',
      diamondStroke: '#ffffff',
      creatureFill: '#ff5900',
      creatureAccent: '#ffffff',
      warningColor: '#ffd400',
      airHealthy: '#00f5d4',
      airLow: '#ff5900',
      coralColors: ['#1e293b'],
    },
  },
};

export const ROM_PRESETS: Record<RomPresetId, RomPresetConfig> = {
  gentle: {
    id: 'gentle',
    label: 'Gentle',
    subtitle: 'Small comfortable tilts (~9°)',
    maxPitchDeg: 9,
    maxYawDeg: 11,
    deadzonePitchDeg: 3.0,
    deadzoneYawDeg: 3.5,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    subtitle: 'Balanced mobility (~14°)',
    maxPitchDeg: 14,
    maxYawDeg: 16,
    deadzonePitchDeg: 3.5,
    deadzoneYawDeg: 4.0,
  },
  full: {
    id: 'full',
    label: 'Full',
    subtitle: 'Wider range of motion (~20°)',
    maxPitchDeg: 20,
    maxYawDeg: 22,
    deadzonePitchDeg: 4.0,
    deadzoneYawDeg: 4.5,
  },
};
