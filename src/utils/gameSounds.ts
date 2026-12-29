const SOUND_PREF_KEY = 'skuffle_sound_enabled';

let audioCtx: AudioContext | null = null;
let audioUnlocked = false;

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SOUND_PREF_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

export function unlockGameAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  audioUnlocked = true;
}

function playTone(params: {
  freq: number;
  endFreq?: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
}): void {
  if (!isSoundEnabled() || !audioUnlocked) return;
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return;

  try {
    const start = ctx.currentTime + (params.delay ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = params.type ?? 'sine';
    osc.frequency.setValueAtTime(params.freq, start);
    if (params.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, params.endFreq),
        start + params.duration
      );
    }

    const peak = params.gain ?? 0.08;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + params.duration);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + params.duration + 0.015);
  } catch {
    // ignore Web Audio edge errors
  }
}

export function playRpsTick(): void {
  playTone({ freq: 340, endFreq: 240, duration: 0.07, type: 'triangle', gain: 0.07 });
}

export function playRpsWin(): void {
  playTone({ freq: 523.25, duration: 0.1, type: 'triangle', gain: 0.08, delay: 0 });
  playTone({ freq: 659.25, duration: 0.12, type: 'triangle', gain: 0.08, delay: 0.08 });
  playTone({ freq: 783.99, duration: 0.18, type: 'triangle', gain: 0.09, delay: 0.16 });
}

export function playRpsLose(): void {
  playTone({ freq: 320, endFreq: 220, duration: 0.14, type: 'sawtooth', gain: 0.05, delay: 0 });
  playTone({ freq: 240, endFreq: 170, duration: 0.18, type: 'sawtooth', gain: 0.05, delay: 0.12 });
}

export function playRpsTie(): void {
  playTone({ freq: 420, duration: 0.09, type: 'sine', gain: 0.06, delay: 0 });
  playTone({ freq: 420, duration: 0.11, type: 'sine', gain: 0.06, delay: 0.11 });
}

export function playTurnYourTurn(): void {
  playTone({ freq: 440, duration: 0.08, type: 'sine', gain: 0.07, delay: 0 });
  playTone({ freq: 587.33, duration: 0.14, type: 'sine', gain: 0.08, delay: 0.07 });
}

export function playTurnOtherTurn(): void {
  playTone({ freq: 392, endFreq: 330, duration: 0.11, type: 'sine', gain: 0.05, delay: 0 });
}

export function playRollTick(): void {
  playTone({ freq: 680, endFreq: 520, duration: 0.025, type: 'sine', gain: 0.032 });
}

export function playHit(): void {
  playTone({ freq: 523.25, duration: 0.09, type: 'triangle', gain: 0.09, delay: 0 });
  playTone({ freq: 659.25, duration: 0.11, type: 'triangle', gain: 0.09, delay: 0.07 });
  playTone({ freq: 1046.5, duration: 0.2, type: 'triangle', gain: 0.08, delay: 0.14 });
}

export function playMiss(): void {
  playTone({ freq: 260, endFreq: 150, duration: 0.18, type: 'triangle', gain: 0.08, delay: 0 });
}

export function playLetterReceived(): void {
  playTone({ freq: 220, endFreq: 130, duration: 0.16, type: 'sawtooth', gain: 0.06, delay: 0 });
  playTone({ freq: 175, endFreq: 110, duration: 0.24, type: 'sawtooth', gain: 0.06, delay: 0.11 });
}

export function playMatchWin(): void {
  playTone({ freq: 523.25, duration: 0.1, type: 'triangle', gain: 0.09, delay: 0 });
  playTone({ freq: 659.25, duration: 0.1, type: 'triangle', gain: 0.09, delay: 0.09 });
  playTone({ freq: 783.99, duration: 0.12, type: 'triangle', gain: 0.09, delay: 0.18 });
  playTone({ freq: 1046.5, duration: 0.28, type: 'triangle', gain: 0.1, delay: 0.28 });
}

export function playMatchLose(): void {
  playTone({ freq: 330, duration: 0.14, type: 'sine', gain: 0.07, delay: 0 });
  playTone({ freq: 293.66, duration: 0.14, type: 'sine', gain: 0.07, delay: 0.13 });
  playTone({ freq: 220, duration: 0.28, type: 'sine', gain: 0.07, delay: 0.26 });
}

export function playMatchDraw(): void {
  playTone({ freq: 440, duration: 0.12, type: 'sine', gain: 0.06, delay: 0 });
  playTone({ freq: 440, duration: 0.18, type: 'sine', gain: 0.06, delay: 0.14 });
}

export function playChatMessage(): void {
  playTone({ freq: 740, endFreq: 880, duration: 0.07, type: 'sine', gain: 0.05 });
}

export function playDrawTick(): void {
  playTone({ freq: 520, endFreq: 420, duration: 0.028, type: 'triangle', gain: 0.038 });
}

export function playDrawReveal(): void {
  playTone({ freq: 587.33, duration: 0.09, type: 'triangle', gain: 0.08, delay: 0 });
  playTone({ freq: 880, duration: 0.18, type: 'triangle', gain: 0.09, delay: 0.07 });
}

export function playMiracleDefenseLow(): void {
  playTone({ freq: 587.33, duration: 0.09, type: 'triangle', gain: 0.08, delay: 0 });
  playTone({ freq: 783.99, duration: 0.16, type: 'triangle', gain: 0.09, delay: 0.08 });
}

export function playMiracleDefenseMid(): void {
  playTone({ freq: 523.25, duration: 0.09, type: 'triangle', gain: 0.09, delay: 0 });
  playTone({ freq: 659.25, duration: 0.09, type: 'triangle', gain: 0.09, delay: 0.08 });
  playTone({ freq: 987.77, duration: 0.22, type: 'triangle', gain: 0.1, delay: 0.16 });
}

export function playMiracleDefenseEpic(): void {
  playTone({ freq: 523.25, duration: 0.1, type: 'triangle', gain: 0.1, delay: 0 });
  playTone({ freq: 659.25, duration: 0.1, type: 'triangle', gain: 0.1, delay: 0.08 });
  playTone({ freq: 783.99, duration: 0.12, type: 'triangle', gain: 0.1, delay: 0.16 });
  playTone({ freq: 1046.5, duration: 0.16, type: 'triangle', gain: 0.11, delay: 0.24 });
  playTone({ freq: 1318.51, duration: 0.3, type: 'triangle', gain: 0.11, delay: 0.34 });
}
