import { Camera, CheckCircle2, Keyboard, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { NeckPoseTracker } from '../tracking/neckPoseTracker';
import type { CalibratedBaseline, ControlSource, HeadPose } from '../types/game';

interface CalibrationModalProps {
  controlSource: ControlSource;
  tracker: NeckPoseTracker;
  videoStream: MediaStream | null;
  onComplete: (baseline: CalibratedBaseline) => void;
  onSwitchToKeyboard: () => void;
  onCancel: () => void;
}

const CALIBRATION_DURATION_SEC = 3;

export function CalibrationModal({
  controlSource,
  tracker,
  videoStream,
  onComplete,
  onSwitchToKeyboard,
  onCancel,
}: CalibrationModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const samplesRef = useRef<HeadPose[]>([]);
  const [countdown, setCountdown] = useState<number>(CALIBRATION_DURATION_SEC);
  const [isCounting, setIsCounting] = useState(false);
  const [faceReady, setFaceReady] = useState(controlSource === 'keyboard');
  const [trackerError, setTrackerError] = useState<string | null>(null);

  useEffect(() => {
    if (controlSource !== 'webcam') return;
    let active = true;
    let rafId = 0;

    async function setup() {
      const ok = await tracker.initialize();
      if (!active) return;
      if (!ok) {
        setTrackerError(tracker.getError() ?? 'Unable to initialize face tracker.');
        return;
      }

      if (videoRef.current && videoStream) {
        videoRef.current.srcObject = videoStream;
        await videoRef.current.play().catch(() => {});
      }

      const poll = () => {
        if (!active) return;
        if (videoRef.current) {
          const pose = tracker.detectFrame(videoRef.current, performance.now());
          setFaceReady(pose.faceDetected);
          if (isCounting && pose.faceDetected) {
            samplesRef.current.push(pose);
          }
        }
        rafId = requestAnimationFrame(poll);
      };
      rafId = requestAnimationFrame(poll);
    }

    void setup();
    return () => {
      active = false;
      cancelAnimationFrame(rafId);
    };
  }, [controlSource, tracker, videoStream, isCounting]);

  useEffect(() => {
    if (!isCounting) return;

    const start = performance.now();
    const interval = window.setInterval(() => {
      const elapsed = (performance.now() - start) / 1000;
      const remaining = Math.max(0, CALIBRATION_DURATION_SEC - elapsed);
      setCountdown(remaining);

      if (remaining <= 0) {
        window.clearInterval(interval);
        const samples = samplesRef.current;
        if (controlSource === 'keyboard' || samples.length === 0) {
          onComplete({ pitch: 0, yaw: 0, roll: 0 });
        } else {
          const avg = samples.reduce(
            (acc, s) => ({
              pitch: acc.pitch + s.pitch,
              yaw: acc.yaw + s.yaw,
              roll: acc.roll + s.roll,
            }),
            { pitch: 0, yaw: 0, roll: 0 },
          );
          onComplete({
            pitch: avg.pitch / samples.length,
            yaw: avg.yaw / samples.length,
            roll: avg.roll / samples.length,
          });
        }
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [isCounting, controlSource, onComplete]);

  const handleBeginCountdown = () => {
    samplesRef.current = [];
    setCountdown(CALIBRATION_DURATION_SEC);
    setIsCounting(true);
  };

  return (
    <div className="modal-backdrop">
      <div className="game-panel modal-card">
        <span className="game-kicker">
          {controlSource === 'webcam' ? <Camera size={13} /> : <Keyboard size={13} />}
          3-Second Pose Setup
        </span>
        <h2 style={{ margin: '10px 0 6px', fontFamily: 'var(--font-display)', fontSize: 24 }}>
          Look Straight &amp; Relax
        </h2>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.5 }}>
          {controlSource === 'webcam'
            ? 'Sit comfortably looking straight ahead, then press Start 3s Pose Check.'
            : 'Keyboard Practice Mode active: Use Arrow Keys or WASD to dive, ascend, and steer. Release keys to swim steadily.'}
        </p>

        {controlSource === 'webcam' && (
          <div className="video-preview-box">
            <video ref={videoRef} muted playsInline />
            <div className="calibration-ring">
              {trackerError ? (
                <div style={{ maxWidth: 360 }}>
                  <p style={{ color: '#fda4af', fontWeight: 700, marginBottom: 10 }}>
                    {trackerError}
                  </p>
                  <button type="button" className="secondary-btn" onClick={onSwitchToKeyboard}>
                    <Keyboard size={16} /> Switch to Keyboard Practice
                  </button>
                </div>
              ) : isCounting ? (
                <div>
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 48,
                      color: 'var(--accent)',
                    }}
                  >
                    {Math.ceil(countdown)}s
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>
                    Hold your comfortable resting pose...
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 14px',
                    borderRadius: 999,
                    background: 'rgba(0,0,0,0.68)',
                    fontSize: 13.5,
                    fontWeight: 700,
                  }}
                >
                  <CheckCircle2 size={16} color={faceReady ? '#34d399' : '#fbbf24'} />
                  {faceReady ? 'Face centered & ready' : 'Align face in camera view...'}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="secondary-btn" onClick={onCancel}>
            <RotateCcw size={15} /> Back
          </button>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {controlSource === 'webcam' && (
              <button type="button" className="secondary-btn" onClick={onSwitchToKeyboard}>
                <Keyboard size={15} /> Use Keyboard
              </button>
            )}
            <button
              type="button"
              className="primary-btn"
              disabled={isCounting || (controlSource === 'webcam' && !faceReady)}
              onClick={handleBeginCountdown}
            >
              {isCounting
                ? 'Checking Pose...'
                : controlSource === 'webcam'
                  ? 'Start 3s Pose Check'
                  : 'Start Dive Now'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
