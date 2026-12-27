// Knocks made with WebAudio: no audio files. Call unlockAudio() from a user tap (iOS rule).
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let last = 0;

export function unlockAudio(): void {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') void ctx.resume();
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
  } catch {
    /* audio is optional */
  }
}

/** A die hitting something: a short filtered click with a woody body under it. Strength is 0 to 1. */
export function knock(strength: number): void {
  if (!ctx || !noise || ctx.state !== 'running' || ctx.currentTime - last < 0.018) return;
  const now = (last = ctx.currentTime);
  const volume = 0.05 + strength * 0.4;

  const click = ctx.createBufferSource();
  click.buffer = noise;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1700 + Math.random() * 1500;
  band.Q.value = 1.6;
  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(volume, now);
  clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
  click.connect(band).connect(clickGain).connect(ctx.destination);
  click.start(now);

  const body = ctx.createOscillator();
  const pitch = 170 + Math.random() * 90;
  body.frequency.setValueAtTime(pitch, now);
  body.frequency.exponentialRampToValueAtTime(pitch * 0.6, now + 0.07);
  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(volume * 0.7, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
  body.connect(bodyGain).connect(ctx.destination);
  body.start(now);
  body.stop(now + 0.09);
}

/** The arrow passing a line between two sectors. */
export function tick(): void {
  knock(0.08);
}
