import { useEffect, useState, useRef } from "react";
export type Cue = "seat" | "snap" | "turn";
export function useAssemblyAudio() {
  const audio = useRef<AudioContext | null>(null);
  const [enabled, set] = useState(false);
  const [failed, fail] = useState(false);
  useEffect(
    () => () => {
      void audio.current?.close();
      audio.current = null;
    },
    [],
  );
  async function toggle() {
    try {
      const ctx = (audio.current ??= new AudioContext());
      if (enabled) await ctx.suspend();
      else await ctx.resume();
      set(ctx.state === "running");
    } catch {
      fail(true);
    }
  }
  function play(cue: Cue) {
    const ctx = audio.current;
    if (!enabled || !ctx || ctx.state !== "running") return;
    // Short filtered noise bursts model contact, latch clicks and ratchet teeth.
    const taps = cue === "turn" ? 4 : 2;
    for (let i = 0; i < taps; i++) {
      const duration = cue === "seat" ? 0.085 : 0.036;
      const buffer = ctx.createBuffer(
        1,
        Math.ceil(ctx.sampleRate * duration),
        ctx.sampleRate,
      );
      const samples = buffer.getChannelData(0);
      for (let j = 0; j < samples.length; j++) {
        const t = j / ctx.sampleRate;
        samples[j] =
          ((Math.random() * 2 - 1) * 0.7 +
            0.3 * Math.sin(t * 6.283 * (cue === "seat" ? 195 : 870))) *
          Math.exp((-7 * t) / duration);
      }
      const source = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        gain = ctx.createGain();
      source.buffer = buffer;
      filter.type = "lowpass";
      filter.frequency.value =
        cue === "seat" ? 920 : cue === "turn" ? 3400 : 5400;
      gain.gain.value = cue === "turn" ? 0.09 : 0.19;
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start(ctx.currentTime + i * (cue === "turn" ? 0.048 : 0.032));
    }
  }
  return { enabled, toggle, play, failed };
}
