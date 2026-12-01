/**
 * Native Web Audio API Quiz Show Synthesizer
 * Produces rhythmic, tense television game-show BGM and crisp SFX
 * without relying on external MP3 files.
 */

class QuizAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private isMuted = false;
  private isBgmEnabled = true;
  private bgmTimer: number | null = null;
  private stepIndex = 0;

  // Native Indonesian studio TTS audio cache (/api/tts?cue=correct|wrong)
  private voiceRawBuffers: Partial<Record<'correct' | 'wrong', ArrayBuffer>> = {};
  private voiceDecodedBuffers: Partial<Record<'correct' | 'wrong', AudioBuffer>> = {};
  private voiceFetchStarted = false;
  private activeVoiceSource: AudioBufferSourceNode | null = null;

  // Web Speech API fallback state for "Jawaban Benar" / "Jawaban Salah"
  private cachedIndonesianVoice: SpeechSynthesisVoice | null = null;
  private voicesListenerBound = false;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private duckRestoreTimer: number | null = null;

  constructor() {
    this.preloadVoices();
    this.preloadIndonesianVoiceClips();
  }

  private preloadIndonesianVoiceClips(): void {
    if (typeof window === 'undefined' || this.voiceFetchStarted) return;
    this.voiceFetchStarted = true;
    void this.fetchVoiceClip('correct');
    void this.fetchVoiceClip('wrong');
  }

  private async fetchVoiceClip(cue: 'correct' | 'wrong'): Promise<ArrayBuffer | null> {
    if (this.voiceRawBuffers[cue]) {
      return this.voiceRawBuffers[cue]!;
    }

    const staticUrl =
      cue === 'correct'
        ? '/assets/audio/jawaban-benar.wav'
        : '/assets/audio/jawaban-salah.wav';
    const apiUrl = `/api/tts?cue=${cue}`;
    const cacheName = 'arena-juara-id-tts-v2';

    const tryLoadUrl = async (url: string): Promise<ArrayBuffer | null> => {
      try {
        let response: Response | undefined;
        if ('caches' in window) {
          try {
            const cache = await window.caches.open(cacheName);
            const cached = await cache.match(url);
            if (cached && cached.ok) {
              response = cached;
            } else {
              const fetched = await fetch(url);
              const contentType = fetched.headers.get('content-type') || '';
              if (fetched.ok && (contentType.startsWith('audio/') || url.endsWith('.wav'))) {
                await cache.put(url, fetched.clone());
                response = fetched;
              }
            }
          } catch {
            // Cache Storage may be unavailable in restricted contexts; fall back to plain fetch
          }
        }

        if (!response) {
          const fetched = await fetch(url);
          const contentType = fetched.headers.get('content-type') || '';
          if (!fetched.ok || (!contentType.startsWith('audio/') && !url.endsWith('.wav'))) {
            return null;
          }
          response = fetched;
        }

        const raw = await response.arrayBuffer();
        if (raw.byteLength < 128) return null;
        // Verify RIFF WAV header so HTML fallback responses are never accepted as audio
        const header = new Uint8Array(raw, 0, 4);
        const isRiff =
          header[0] === 0x52 &&
          header[1] === 0x49 &&
          header[2] === 0x46 &&
          header[3] === 0x46;
        if (!isRiff) return null;

        return raw;
      } catch {
        return null;
      }
    };

    const raw = (await tryLoadUrl(staticUrl)) ?? (await tryLoadUrl(apiUrl));
    if (!raw) return null;

    this.voiceRawBuffers[cue] = raw;

    // Pre-decode immediately if AudioContext already exists
    if (this.ctx) {
      void this.decodeVoiceClip(cue, this.ctx);
    }

    return raw;
  }

  private async decodeVoiceClip(
    cue: 'correct' | 'wrong',
    ctx: AudioContext
  ): Promise<AudioBuffer | null> {
    if (this.voiceDecodedBuffers[cue]) {
      return this.voiceDecodedBuffers[cue]!;
    }
    const raw = this.voiceRawBuffers[cue];
    if (!raw) return null;

    try {
      // Slice creates a fresh copy because decodeAudioData detaches the passed ArrayBuffer
      const decoded = await ctx.decodeAudioData(raw.slice(0));
      this.voiceDecodedBuffers[cue] = decoded;
      return decoded;
    } catch {
      return null;
    }
  }

  private preloadVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const pickBestVoice = () => {
      const voices = synth.getVoices();
      if (!voices || voices.length === 0) return;

      const indonesianVoices = voices.filter((v) => {
        const lang = (v.lang || '').toLowerCase().replace('_', '-');
        const name = (v.name || '').toLowerCase();
        return lang === 'id-id' || lang === 'id' || lang.startsWith('id-') || name.includes('indonesia');
      });

      if (indonesianVoices.length > 0) {
        // Prioritize Google Bahasa Indonesia or Microsoft Gadis/Andika/Ardi, then any id-ID voice
        const preferred =
          indonesianVoices.find((v) => /google.*indonesia/i.test(v.name)) ||
          indonesianVoices.find((v) => /google/i.test(v.name)) ||
          indonesianVoices.find((v) => /microsoft.*(gadis|andika|ardi)/i.test(v.name)) ||
          indonesianVoices.find((v) => /gadis|andika|ardi|damayanti/i.test(v.name)) ||
          indonesianVoices.find((v) => (v.lang || '').toLowerCase().replace('_', '-') === 'id-id') ||
          indonesianVoices[0];
        this.cachedIndonesianVoice = preferred ?? null;
        return;
      }

      // Secondary phonetic fallback: Malay voices share near-identical pronunciation to Indonesian
      // and avoid heavy English accents when a device lacks an Indonesian voice pack.
      const malayVoice = voices.find((v) => {
        const lang = (v.lang || '').toLowerCase().replace('_', '-');
        return lang === 'ms-my' || lang === 'ms' || lang.startsWith('ms-');
      });
      if (malayVoice) {
        this.cachedIndonesianVoice = malayVoice;
      }
    };

    pickBestVoice();
    if (!this.voicesListenerBound && typeof synth.addEventListener === 'function') {
      this.voicesListenerBound = true;
      synth.addEventListener('voiceschanged', pickBestVoice);
    }
  }

  private duckBgm(ducked: boolean): void {
    if (this.duckRestoreTimer !== null) {
      window.clearTimeout(this.duckRestoreTimer);
      this.duckRestoreTimer = null;
    }
    if (!this.ctx || !this.bgmGain || !this.isBgmEnabled) return;
    const target = ducked ? 0.06 : 0.24;
    this.bgmGain.gain.setTargetAtTime(target, this.ctx.currentTime, ducked ? 0.04 : 0.14);
  }

  private stopVoice(): void {
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
        this.activeVoiceSource.disconnect();
      } catch {
        // Ignore if already stopped
      }
      this.activeVoiceSource = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis errors on restricted platforms
      }
    }
    this.activeUtterance = null;
    this.duckBgm(false);
  }

  private playDecodedVoiceBuffer(
    ctx: AudioContext,
    buffer: AudioBuffer,
    delaySec = 0.2
  ): void {
    if (this.isMuted || !this.sfxGain) return;

    this.stopVoice();
    this.duckBgm(true);

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const voiceGain = ctx.createGain();
    voiceGain.gain.value = 1.35;

    source.connect(voiceGain);
    voiceGain.connect(this.sfxGain);

    source.onended = () => {
      if (this.activeVoiceSource === source) {
        this.activeVoiceSource = null;
      }
      this.duckBgm(false);
    };

    this.activeVoiceSource = source;
    source.start(ctx.currentTime + delaySec);

    const totalMs = Math.ceil((delaySec + buffer.duration) * 1000) + 250;
    this.duckRestoreTimer = window.setTimeout(() => {
      if (this.activeVoiceSource === source) {
        this.activeVoiceSource = null;
      }
      this.duckBgm(false);
    }, totalMs);
  }

  private speakIndonesian(
    cue: 'correct' | 'wrong',
    text: string,
    options: { rate?: number; pitch?: number } = {}
  ): void {
    if (this.isMuted) return;

    const ctx = this.ensureContext();
    const decoded = this.voiceDecodedBuffers[cue];

    // Primary path: play authentic native Indonesian Gemini TTS studio clip
    if (ctx && decoded) {
      this.playDecodedVoiceBuffer(ctx, decoded, 0.2);
      return;
    }

    // If raw WAV bytes are already cached, decode and play right away
    if (ctx && this.voiceRawBuffers[cue]) {
      this.stopVoice();
      void this.decodeVoiceClip(cue, ctx).then((buf) => {
        if (buf && !this.isMuted) {
          this.playDecodedVoiceBuffer(ctx, buf, 0.05);
        } else {
          this.speakViaWebSpeech(text, options);
        }
      });
      return;
    }

    // Fallback path (e.g., static hosting without /api/tts or before preload finishes)
    this.speakViaWebSpeech(text, options);
  }

  private speakViaWebSpeech(text: string, options: { rate?: number; pitch?: number } = {}): void {
    if (this.isMuted) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (typeof SpeechSynthesisUtterance === 'undefined') return;

    this.preloadVoices();
    const synth = window.speechSynthesis;

    try {
      // Cancel any ongoing/queued speech so rapid clicks never overlap
      this.stopVoice();
      synth.cancel();
      if (synth.paused) {
        synth.resume();
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'id-ID';
      utterance.rate = options.rate ?? 1.0;
      utterance.pitch = options.pitch ?? 1.0;
      utterance.volume = 1.0;

      if (this.cachedIndonesianVoice) {
        utterance.voice = this.cachedIndonesianVoice;
        if (this.cachedIndonesianVoice.lang) {
          utterance.lang = this.cachedIndonesianVoice.lang;
        }
      }

      // Duck BGM briefly so the spoken announcement is crystal clear
      this.duckBgm(true);

      const restore = () => {
        if (this.activeUtterance === utterance) {
          this.activeUtterance = null;
        }
        this.duckBgm(false);
      };

      utterance.onend = restore;
      utterance.onerror = restore;

      // Safety fallback in case a browser does not fire onend
      this.duckRestoreTimer = window.setTimeout(() => {
        restore();
      }, 2600);

      // Retain strong reference to prevent Chrome GC bug mid-utterance
      this.activeUtterance = utterance;
      synth.speak(utterance);
    } catch {
      this.duckBgm(false);
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.isBgmEnabled ? 0.24 : 0;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.7;
      this.sfxGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    // Decode any pre-fetched Indonesian TTS WAV clips once AudioContext is ready
    if (this.voiceRawBuffers.correct && !this.voiceDecodedBuffers.correct) {
      void this.decodeVoiceClip('correct', this.ctx);
    }
    if (this.voiceRawBuffers.wrong && !this.voiceDecodedBuffers.wrong) {
      void this.decodeVoiceClip('wrong', this.ctx);
    }

    return this.ctx;
  }

  public unlockAndStartBgm(): void {
    this.preloadVoices();
    this.preloadIndonesianVoiceClips();
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.isBgmEnabled && this.bgmTimer === null) {
      this.startBgmLoop();
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted) {
      this.stopVoice();
    }
    const ctx = this.ensureContext();
    if (ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.04);
    }
    if (!muted && this.isBgmEnabled && this.bgmTimer === null) {
      this.startBgmLoop();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  public setBgmEnabled(enabled: boolean): void {
    this.isBgmEnabled = enabled;
    const ctx = this.ensureContext();
    if (ctx && this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(enabled ? 0.24 : 0, ctx.currentTime, 0.08);
    }
    if (enabled && this.bgmTimer === null) {
      this.startBgmLoop();
    } else if (!enabled && this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public getBgmEnabled(): boolean {
    return this.isBgmEnabled;
  }

  private startBgmLoop(): void {
    if (this.bgmTimer !== null) return;
    // 120 BPM sixteenth/eighth-note quiz show tension pulse (250ms per 8th note)
    this.bgmTimer = window.setInterval(() => {
      if (this.isMuted || !this.isBgmEnabled) return;
      if (!this.ctx || this.ctx.state !== 'running' || !this.bgmGain) return;
      this.scheduleBgmStep(this.ctx, this.bgmGain, this.stepIndex);
      this.stepIndex = (this.stepIndex + 1) % 32;
    }, 240);
  }

  private scheduleBgmStep(ctx: AudioContext, dest: GainNode, step: number): void {
    const now = ctx.currentTime;

    // 1. Deep Quiz Heartbeat Bass (D minor tension progression: D2 -> C2 -> Bb1 -> A1)
    const bar = Math.floor(step / 8);
    const beatInBar = step % 8;
    const rootNotes = [73.42, 65.41, 58.27, 55.0]; // D2, C2, Bb1, A1
    const bassFreq = rootNotes[bar];

    if (beatInBar === 0 || beatInBar === 3 || beatInBar === 6) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(bassFreq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(95, now + 0.22);

      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(beatInBar === 0 ? 0.55 : 0.34, now + 0.015);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.connect(filter);
      filter.connect(env);
      env.connect(dest);

      osc.start(now);
      osc.stop(now + 0.26);
    }

    // 2. Rhythmic Studio Clock Tick (every 8th note, accented on off-beats)
    const tickOsc = ctx.createOscillator();
    const tickGain = ctx.createGain();
    tickOsc.type = 'sine';
    const isAccent = step % 2 === 0;
    tickOsc.frequency.setValueAtTime(isAccent ? 1480 : 1020, now);
    tickOsc.frequency.exponentialRampToValueAtTime(420, now + 0.03);

    tickGain.gain.setValueAtTime(0.001, now);
    tickGain.gain.linearRampToValueAtTime(isAccent ? 0.09 : 0.045, now + 0.003);
    tickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    tickOsc.connect(tickGain);
    tickGain.connect(dest);
    tickOsc.start(now);
    tickOsc.stop(now + 0.04);

    // 3. Tense Suspended Arpeggio Pulse (D4 - A4 - F4 - E4 motif)
    const arpPattern = [
      293.66, 0, 440.0, 0, 349.23, 0, 329.63, 440.0,
      261.63, 0, 392.0, 0, 329.63, 0, 293.66, 392.0,
      233.08, 0, 349.23, 0, 293.66, 0, 261.63, 349.23,
      220.0, 0, 329.63, 0, 277.18, 0, 329.63, 440.0,
    ];
    const arpNote = arpPattern[step];
    if (arpNote > 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(arpNote, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(300, now + 0.18);

      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.09, now + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

      osc.connect(filter);
      filter.connect(env);
      env.connect(dest);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  }

  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.isMuted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.22, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playTeamSelect(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.isMuted) return;
    const now = ctx.currentTime;

    const notes = [523.25, 783.99]; // C5 -> G5 crisp buzzer lock-in
    notes.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.24, t + 0.008);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playCorrect(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.isMuted) return;
    const now = ctx.currentTime;

    // Bright TV Quiz "Ding!" + Golden Major Fanfare (C5 - E5 - G5 - C6)
    const notes = [
      { freq: 523.25, start: 0.0, dur: 0.25, gain: 0.3 },
      { freq: 659.25, start: 0.07, dur: 0.25, gain: 0.3 },
      { freq: 783.99, start: 0.14, dur: 0.32, gain: 0.32 },
      { freq: 1046.5, start: 0.22, dur: 0.65, gain: 0.38 },
      { freq: 2093.0, start: 0.22, dur: 0.45, gain: 0.14 }, // High shimmer overtone
    ];

    notes.forEach(({ freq, start, dur, gain }) => {
      const t = now + start;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(gain, t + 0.012);
      env.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
  }

  public playWrong(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.isMuted) return;
    const now = ctx.currentTime;

    // Classic TV Game-Show "BUZZ!" (dissonant low sawtooth + square pair)
    const freqs = [146.83, 138.59]; // D3 + C#3 harsh buzzer dissonance
    freqs.forEach((freq) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.86, now + 0.45);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(720, now);

      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.26, now + 0.015);
      env.gain.setValueAtTime(0.24, now + 0.32);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain!);

      osc.start(now);
      osc.stop(now + 0.55);
    });
  }

  /**
   * Plays the TV Quiz "Ding!" fanfare AND speaks "Jawaban Benar" with native Indonesian accent.
   */
  public playAnswerCorrect(): void {
    if (this.isMuted) return;
    this.playCorrect();
    this.speakIndonesian('correct', 'Jawaban Benar', { rate: 1.0, pitch: 1.1 });
  }

  /**
   * Plays the TV Quiz "Buzz!" SFX AND speaks "Jawaban Salah" with native Indonesian accent.
   */
  public playAnswerWrong(): void {
    if (this.isMuted) return;
    this.playWrong();
    this.speakIndonesian('wrong', 'Jawaban Salah', { rate: 1.0, pitch: 0.9 });
  }

  public playReveal(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.isMuted) return;
    const now = ctx.currentTime;

    const notes = [440, 554.37, 659.25];
    notes.forEach((freq, i) => {
      const t = now + i * 0.06;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.18, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

      osc.connect(env);
      env.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  public playCountdownTick(urgent = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.isMuted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 1320 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(urgent ? 990 : 660, now + 0.06);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(urgent ? 0.3 : 0.18, now + 0.005);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playTimeUp(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.isMuted) return;
    const now = ctx.currentTime;

    // Dramatic 2-stage TV Quiz Show Time-Up Horn / Buzzer
    const pulses = [
      { start: 0.0, dur: 0.24, f1: 220, f2: 207.65 },
      { start: 0.28, dur: 0.72, f1: 164.81, f2: 155.56 },
    ];

    pulses.forEach(({ start, dur, f1, f2 }) => {
      [f1, f2].forEach((freq) => {
        const t = now + start;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const env = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.linearRampToValueAtTime(freq * 0.9, t + dur);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(860, t);

        env.gain.setValueAtTime(0.001, t);
        env.gain.linearRampToValueAtTime(0.28, t + 0.015);
        env.gain.setValueAtTime(0.24, t + dur * 0.65);
        env.gain.exponentialRampToValueAtTime(0.001, t + dur);

        osc.connect(filter);
        filter.connect(env);
        env.connect(this.sfxGain!);

        osc.start(t);
        osc.stop(t + dur + 0.03);
      });
    });
  }
}

export const quizAudio = new QuizAudioEngine();
