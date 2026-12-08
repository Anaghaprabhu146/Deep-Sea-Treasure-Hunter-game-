import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import type { HeadPose } from '../types/game';
import { extractHeadPoseFromLandmarks, smoothHeadPose } from './poseMath';

const WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const FACE_LANDMARKER_MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export type TrackerStatus = 'idle' | 'loading' | 'ready' | 'error';

export class NeckPoseTracker {
  private landmarker: FaceLandmarker | null = null;
  private smoothedPose: HeadPose | null = null;
  private lastVideoTime = -1;
  private status: TrackerStatus = 'idle';
  private errorMessage: string | null = null;

  public getStatus(): TrackerStatus {
    return this.status;
  }

  public getError(): string | null {
    return this.errorMessage;
  }

  public async initialize(): Promise<boolean> {
    if (this.landmarker) {
      this.status = 'ready';
      return true;
    }

    this.status = 'loading';
    this.errorMessage = null;

    try {
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
      this.landmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: FACE_LANDMARKER_MODEL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numFaces: 1,
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      this.status = 'ready';
      return true;
    } catch (gpuErr) {
      // Fallback to CPU delegate if WebGL delegate fails on certain systems
      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
        this.landmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: FACE_LANDMARKER_MODEL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numFaces: 1,
        });
        this.status = 'ready';
        return true;
      } catch (err) {
        this.status = 'error';
        this.errorMessage =
          err instanceof Error
            ? err.message
            : gpuErr instanceof Error
              ? gpuErr.message
              : 'Unable to load MediaPipe FaceLandmarker.';
        return false;
      }
    }
  }

  public detectFrame(video: HTMLVideoElement, timestampMs: number): HeadPose {
    if (!this.landmarker || video.readyState < 2 || video.videoWidth === 0) {
      return (
        this.smoothedPose ?? {
          pitch: 0,
          yaw: 0,
          roll: 0,
          faceDetected: false,
          timestamp: timestampMs,
        }
      );
    }

    if (video.currentTime === this.lastVideoTime) {
      return (
        this.smoothedPose ?? {
          pitch: 0,
          yaw: 0,
          roll: 0,
          faceDetected: false,
          timestamp: timestampMs,
        }
      );
    }
    this.lastVideoTime = video.currentTime;

    const result = this.landmarker.detectForVideo(video, timestampMs);
    const landmarks = result.faceLandmarks?.[0];

    if (!landmarks) {
      this.smoothedPose = smoothHeadPose(this.smoothedPose, {
        pitch: 0,
        yaw: 0,
        roll: 0,
        faceDetected: false,
        timestamp: timestampMs,
      });
      return this.smoothedPose;
    }

    const raw = extractHeadPoseFromLandmarks(landmarks, timestampMs);
    this.smoothedPose = smoothHeadPose(this.smoothedPose, raw, 0.3);
    return this.smoothedPose;
  }

  public dispose() {
    this.landmarker?.close();
    this.landmarker = null;
    this.smoothedPose = null;
    this.status = 'idle';
  }
}
