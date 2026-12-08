import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type {
  CalibratedBaseline,
  HeadPose,
  NeckControlSignal,
  NeckIntent,
  RomPresetConfig,
} from '../types/game';

const RAD_TO_DEG = 180 / Math.PI;

/**
 * Extracts pitch, yaw, and roll in degrees from MediaPipe FaceLandmarker 3D landmarks.
 * Sign conventions (from the user's perspective in a mirrored selfie view):
 * - pitch > 0: looking/tilting DOWN (dive)
 * - pitch < 0: looking/tilting UP (ascend / recharge at surface)
 * - yaw > 0: turning RIGHT, yaw < 0: turning LEFT
 * - roll > 0: tilting RIGHT ear down, roll < 0: tilting LEFT ear down
 */
export function extractHeadPoseFromLandmarks(
  landmarks: NormalizedLandmark[],
  timestamp: number,
): HeadPose {
  if (landmarks.length < 455) {
    return { pitch: 0, yaw: 0, roll: 0, faceDetected: false, timestamp };
  }

  const forehead = landmarks[10];
  const chin = landmarks[152];
  const rightTemple = landmarks[234]; // User's right side (left side of raw frame)
  const leftTemple = landmarks[454]; // User's left side (right side of raw frame)

  const dyVert = Math.max(0.01, chin.y - forehead.y);
  const dzVert = chin.z - forehead.z;
  const pitch = Math.atan2(dzVert, dyVert) * RAD_TO_DEG;

  const dxHoriz = Math.max(0.01, leftTemple.x - rightTemple.x);
  const dzHoriz = leftTemple.z - rightTemple.z;
  const dyHoriz = leftTemple.y - rightTemple.y;

  const yaw = -Math.atan2(dzHoriz, dxHoriz) * RAD_TO_DEG;
  const roll = -Math.atan2(dyHoriz, dxHoriz) * RAD_TO_DEG;

  return {
    pitch,
    yaw,
    roll,
    faceDetected: true,
    timestamp,
  };
}

/**
 * Exponential Moving Average smoother for jitter-free rehabilitation tracking.
 */
export function smoothHeadPose(prev: HeadPose | null, next: HeadPose, alpha = 0.28): HeadPose {
  if (!prev || !prev.faceDetected) {
    return next;
  }
  if (!next.faceDetected) {
    return { ...prev, faceDetected: false, timestamp: next.timestamp };
  }
  return {
    pitch: prev.pitch + alpha * (next.pitch - prev.pitch),
    yaw: prev.yaw + alpha * (next.yaw - prev.yaw),
    roll: prev.roll + alpha * (next.roll - prev.roll),
    faceDetected: true,
    timestamp: next.timestamp,
  };
}

function applyDeadzoneAndScale(deltaDeg: number, deadzoneDeg: number, maxDeg: number): number {
  const absVal = Math.abs(deltaDeg);
  if (absVal <= deadzoneDeg) return 0;
  const effectiveSpan = Math.max(1, maxDeg - deadzoneDeg);
  const mag = Math.min(1, (absVal - deadzoneDeg) / effectiveSpan);
  return deltaDeg < 0 ? -mag : mag;
}

/**
 * Converts a smoothed HeadPose + calibrated baseline + ROM preset into safe normalized controls.
 * Supports both neck turn (yaw) and neck lateral tilt (roll) for left/right steering.
 */
export function computeNeckControlSignal(
  pose: HeadPose,
  baseline: CalibratedBaseline,
  rom: RomPresetConfig,
): NeckControlSignal {
  if (!pose.faceDetected) {
    return {
      horizontal: 0,
      vertical: 0,
      intent: 'neutral',
      isNeutral: true,
      deltaPitch: 0,
      deltaYaw: 0,
      faceDetected: false,
    };
  }

  const deltaPitch = pose.pitch - baseline.pitch;
  // Blend yaw (turn) and roll (lateral tilt) so both natural neck movements work seamlessly
  const combinedTurn = (pose.yaw - baseline.yaw) + 0.7 * (pose.roll - baseline.roll);

  const vertical = applyDeadzoneAndScale(deltaPitch, rom.deadzonePitchDeg, rom.maxPitchDeg);
  const horizontal = applyDeadzoneAndScale(combinedTurn, rom.deadzoneYawDeg, rom.maxYawDeg);

  const isNeutral = vertical === 0 && horizontal === 0;

  let intent: NeckIntent = 'neutral';
  if (!isNeutral) {
    if (Math.abs(horizontal) >= Math.abs(vertical) && Math.abs(horizontal) > 0.12) {
      intent = horizontal < 0 ? 'left' : 'right';
    } else if (vertical > 0.12) {
      intent = 'down';
    } else if (vertical < -0.12) {
      intent = 'up';
    }
  }

  return {
    horizontal,
    vertical,
    intent,
    isNeutral,
    deltaPitch,
    deltaYaw: combinedTurn,
    faceDetected: true,
  };
}
