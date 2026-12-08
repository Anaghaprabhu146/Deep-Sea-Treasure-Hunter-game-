import type { UiModeId } from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private musicIntervalId: number | null = null;
  private musicStep = 0;
  private currentMode: UiModeId = 'calm';
  private isMusicPlaying = false;

  private ensureContext(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master compressor + gain keeps sound loud, warm, and free of clipping
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.15, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(1.35, this.ctx.currentTime);

      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return { ctx: this.ctx, out: this.masterGain ?? this.ctx.destination };
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopMusic();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Starts clear, pleasant looping underwater background music tailored to the active UI mode.
   */
  public startMusic(mode: UiModeId) {
    this.currentMode = mode;
    if (this.muted) return;
    if (!this.ensureContext()) return;

    if (this.isMusicPlaying && this.musicIntervalId !== null) {
      return;
    }

    this.isMusicPlaying = true;
    this.musicStep = 0;

    const melodyHz = [
      261.63, 329.63, 392.0, 523.25,
      440.0, 392.0, 329.63, 293.66,
      261.63, 329.63, 392.0, 440.0,
      392.0, 329.63, 293.66, 261.63,
    ];
    const bassHz = [130.81, 130.81, 174.61, 174.61, 110.0, 110.0, 146.83, 196.0];

    const stepMs = mode === 'calm' ? 600 : mode === 'clarity' ? 540 : 440;

    const tick = () => {
      if (this.muted || !this.isMusicPlaying) return;
      const audio = this.ensureContext();
      if (!audio) return;

      const { ctx, out } = audio;
      const now = ctx.currentTime;
      const note = melodyHz[this.musicStep % melodyHz.length];
      const bass = bassHz[Math.floor(this.musicStep / 2) % bassHz.length];
      const vol = this.currentMode === 'calm' ? 0.14 : this.currentMode === 'clarity' ? 0.16 : 0.19;

      // Clear melodic voice
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = this.currentMode === 'arcade' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(note, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (stepMs / 1000) * 1.15);

      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + (stepMs / 1000) * 1.2);

      // Warm bass accompaniment every 2 steps
      if (this.musicStep % 2 === 0) {
        const bassOsc = ctx.createOscillator();
        const bassGain = ctx.createGain();
        bassOsc.type = 'triangle';
        bassOsc.frequency.setValueAtTime(bass, now);
        bassGain.gain.setValueAtTime(0.0001, now);
        bassGain.gain.linearRampToValueAtTime(vol * 0.55, now + 0.06);
        bassGain.gain.exponentialRampToValueAtTime(0.0001, now + (stepMs / 1000) * 1.85);

        bassOsc.connect(bassGain);
        bassGain.connect(out);
        bassOsc.start(now);
        bassOsc.stop(now + (stepMs / 1000) * 1.9);
      }

      this.musicStep += 1;
    };

    tick();
    this.musicIntervalId = window.setInterval(tick, stepMs);
  }

  public setMusicMode(mode: UiModeId) {
    if (this.currentMode === mode) return;
    const wasPlaying = this.isMusicPlaying;
    this.stopMusic();
    this.currentMode = mode;
    if (wasPlaying && !this.muted) {
      this.startMusic(mode);
    }
  }

  public stopMusic() {
    this.isMusicPlaying = false;
    if (this.musicIntervalId !== null) {
      window.clearInterval(this.musicIntervalId);
      this.musicIntervalId = null;
    }
  }

  public playDiamond(mode: UiModeId, combo = 1) {
    const audio = this.ensureContext();
    if (!audio) return;

    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const baseFreq = mode === 'calm' ? 480 : 554.37 + Math.min(combo, 6) * 55;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, now + 0.14);

    const vol = mode === 'calm' ? 0.22 : 0.3;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playWarningRipple(mode: UiModeId) {
    const audio = this.ensureContext();
    if (!audio) return;

    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(mode === 'clarity' ? 420 : 350, now);
    osc.frequency.exponentialRampToValueAtTime(mode === 'clarity' ? 520 : 310, now + 0.16);

    const vol = mode === 'calm' ? 0.14 : 0.2;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playLowAirCue(mode: UiModeId) {
    const audio = this.ensureContext();
    if (!audio) return;

    const { ctx, out } = audio;
    const now = ctx.currentTime;
    [392.0, 311.13].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.15;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(mode === 'calm' ? 0.2 : 0.28, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playCreatureBump(mode: UiModeId) {
    const audio = this.ensureContext();
    if (!audio) return;

    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = mode === 'calm' ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.22);

    const vol = mode === 'calm' ? 0.18 : 0.25;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playRechargeComplete(mode: UiModeId) {
    const audio = this.ensureContext();
    if (!audio) return;

    const { ctx, out } = audio;
    const notes = mode === 'calm' ? [392, 493.88, 587.33, 783.99] : [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.085;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(mode === 'calm' ? 0.22 : 0.28, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  /**
   * Loud, joyful celebratory song played when reaching the Sunken Treasure Chest.
   */
  public playCelebrationSong(mode: UiModeId) {
    this.stopMusic();
    const audio = this.ensureContext();
    if (!audio) return;

    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const songNotes: Array<{ freq: number; time: number; dur: number }> = [
      { freq: 523.25, time: 0.0, dur: 0.18 },
      { freq: 659.25, time: 0.16, dur: 0.18 },
      { freq: 783.99, time: 0.32, dur: 0.18 },
      { freq: 1046.5, time: 0.48, dur: 0.3 },
      { freq: 880.0, time: 0.78, dur: 0.18 },
      { freq: 987.77, time: 0.94, dur: 0.18 },
      { freq: 1046.5, time: 1.1, dur: 0.45 },
      { freq: 783.99, time: 1.56, dur: 0.18 },
      { freq: 880.0, time: 1.74, dur: 0.18 },
      { freq: 1046.5, time: 1.92, dur: 0.6 },
    ];

    const vol = mode === 'calm' ? 0.26 : 0.34;
    songNotes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + n.time;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + n.dur + 0.04);
    });

    [261.63, 329.63, 392.0].forEach((chordFreq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + 1.92;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(chordFreq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol * 0.5, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.85);
    });
  }
}

export const soundEngine = new SoundEngine();
