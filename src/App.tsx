import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { CalibrationModal } from './components/CalibrationModal';
import { GameView } from './components/GameView';
import { PauseRestModal } from './components/PauseRestModal';
import { StartScreen } from './components/StartScreen';
import { VictoryScreen } from './components/VictoryScreen';
import { renderAmbientBackdrop } from './game/renderer';
import { UI_THEMES } from './themes/uiThemes';
import { NeckPoseTracker } from './tracking/neckPoseTracker';
import type {
  CalibratedBaseline,
  ControlSource,
  NeckActivityStats,
  RomPresetId,
  ScoreBreakdown,
  ScreenState,
  UiModeId,
} from './types/game';

const STORAGE_KEY = 'deep-sea-treasure-hunter-prefs-v1';

interface StoredPrefs {
  uiMode: UiModeId;
  romPreset: RomPresetId;
  bestScore: number;
}

function loadPrefs(): StoredPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { uiMode: 'calm', romPreset: 'gentle', bestScore: 0 };
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
    return {
      uiMode: parsed.uiMode && parsed.uiMode in UI_THEMES ? parsed.uiMode : 'calm',
      romPreset:
        parsed.romPreset === 'gentle' || parsed.romPreset === 'medium' || parsed.romPreset === 'full'
          ? parsed.romPreset
          : 'gentle',
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
    };
  } catch {
    return { uiMode: 'calm', romPreset: 'gentle', bestScore: 0 };
  }
}

export function App() {
  const initialPrefs = loadPrefs();
  const [uiMode, setUiMode] = useState<UiModeId>(initialPrefs.uiMode);
  const [romPreset, setRomPreset] = useState<RomPresetId>(initialPrefs.romPreset);
  const [bestScore, setBestScore] = useState<number>(initialPrefs.bestScore);
  const [controlSource, setControlSource] = useState<ControlSource>('webcam');
  const [screen, setScreen] = useState<ScreenState>('home');
  const [baseline, setBaseline] = useState<CalibratedBaseline>({ pitch: 0, yaw: 0, roll: 0 });
  const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
  const [pauseInfo, setPauseInfo] = useState<{
    depthMeters: number;
    diamondsCollected: number;
    neckActivity?: NeckActivityStats;
  }>({ depthMeters: 0, diamondsCollected: 0 });
  const [victoryData, setVictoryData] = useState<ScoreBreakdown | null>(null);
  const [resetToken, setResetToken] = useState(0);
  const [returnScreenAfterCalib, setReturnScreenAfterCalib] = useState<'new' | 'resume'>('new');

  const trackerRef = useRef<NeckPoseTracker>(new NeckPoseTracker());
  const backdropCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ uiMode, romPreset, bestScore }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [uiMode, romPreset, bestScore]);

  const stopCamera = useCallback(() => {
    setVideoStream((prev) => {
      prev?.getTracks().forEach((t) => t.stop());
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      trackerRef.current.dispose();
    };
  }, [stopCamera]);

  const theme = UI_THEMES[uiMode];
  const showGameLayer =
    screen === 'playing' ||
    screen === 'paused' ||
    (screen === 'calibrating' && returnScreenAfterCalib === 'resume');

  // Animated underwater backdrop for Title & Victory screens
  useEffect(() => {
    if (showGameLayer) return;
    let rafId = 0;
    const start = performance.now();

    const loop = (now: number) => {
      const canvas = backdropCanvasRef.current;
      if (canvas) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.floor(w * dpr);
        const targetH = Math.floor(h * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderAmbientBackdrop(ctx, w, h, (now - start) / 1000, theme);
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [showGameLayer, theme]);

  const requestCameraAndOpenCalibration = async (modeAfter: 'new' | 'resume') => {
    setReturnScreenAfterCalib(modeAfter);
    if (controlSource === 'webcam') {
      try {
        if (!videoStream && navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480, facingMode: 'user' },
            audio: false,
          });
          setVideoStream(stream);
        }
      } catch {
        // Fallback smoothly: CalibrationModal lets user switch to Keyboard Practice
      }
    }
    setScreen('calibrating');
  };

  const handleCalibrationComplete = useCallback(
    (newBaseline: CalibratedBaseline) => {
      setBaseline(newBaseline);
      if (returnScreenAfterCalib === 'new') {
        setResetToken((n) => n + 1);
      }
      setScreen('playing');
    },
    [returnScreenAfterCalib],
  );

  const handlePause = useCallback(
    (snapshot: {
      depthMeters: number;
      diamondsCollected: number;
      neckActivity: NeckActivityStats;
    }) => {
      setPauseInfo(snapshot);
      setScreen('paused');
    },
    [],
  );

  const handleVictory = useCallback((breakdown: ScoreBreakdown) => {
    setVictoryData(breakdown);
    setBestScore((prev) => Math.max(prev, breakdown.totalScore));
    setScreen('victory');
  }, []);

  const shellVars = {
    '--bg-top': theme.colors.bgTop,
    '--bg-bottom': theme.colors.bgBottom,
    '--surface-bg': theme.colors.surfaceBg,
    '--card-bg': theme.colors.cardBg,
    '--card-border': theme.colors.cardBorder,
    '--text-primary': theme.colors.textPrimary,
    '--text-secondary': theme.colors.textSecondary,
    '--accent': theme.colors.accent,
    '--accent-soft': theme.colors.accentSoft,
  } as CSSProperties;

  return (
    <main className="game-shell" style={shellVars}>
      {!showGameLayer && (
        <canvas ref={backdropCanvasRef} className="ambient-backdrop-canvas" />
      )}

      {screen === 'home' && (
        <StartScreen
          uiMode={uiMode}
          onSelectUiMode={setUiMode}
          romPreset={romPreset}
          onSelectRomPreset={setRomPreset}
          controlSource={controlSource}
          onSelectControlSource={(src) => {
            if (src === 'keyboard') stopCamera();
            setControlSource(src);
          }}
          bestScore={bestScore}
          onStartCalibration={() => void requestCameraAndOpenCalibration('new')}
        />
      )}

      {showGameLayer && (
        <GameView
          uiMode={uiMode}
          romPreset={romPreset}
          controlSource={controlSource}
          baseline={baseline}
          tracker={trackerRef.current}
          videoStream={videoStream}
          paused={screen !== 'playing'}
          resetToken={resetToken}
          onPause={handlePause}
          onVictory={handleVictory}
        />
      )}

      {screen === 'calibrating' && (
        <CalibrationModal
          controlSource={controlSource}
          tracker={trackerRef.current}
          videoStream={videoStream}
          onComplete={handleCalibrationComplete}
          onSwitchToKeyboard={() => {
            stopCamera();
            setControlSource('keyboard');
          }}
          onCancel={() => {
            if (returnScreenAfterCalib === 'resume') {
              setScreen('paused');
            } else {
              stopCamera();
              setScreen('home');
            }
          }}
        />
      )}

      {screen === 'paused' && (
        <PauseRestModal
          uiMode={uiMode}
          onChangeUiMode={setUiMode}
          romPreset={romPreset}
          onChangeRomPreset={setRomPreset}
          depthMeters={pauseInfo.depthMeters}
          diamondsCollected={pauseInfo.diamondsCollected}
          neckActivity={pauseInfo.neckActivity}
          onResume={() => setScreen('playing')}
          onRecalibrate={() => void requestCameraAndOpenCalibration('resume')}
          onExitHome={() => {
            stopCamera();
            setScreen('home');
          }}
        />
      )}

      {screen === 'victory' && victoryData && (
        <VictoryScreen
          breakdown={victoryData}
          onPlayAgain={() => {
            setResetToken((n) => n + 1);
            setScreen('playing');
          }}
          onReturnHome={() => {
            stopCamera();
            setScreen('home');
          }}
        />
      )}
    </main>
  );
}

export default App;
