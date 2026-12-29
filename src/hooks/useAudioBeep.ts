export function useAudioBeep() {
  const playBeep = (freq = 880, durationMs = 150, type: OscillatorType = 'sine') => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + durationMs / 1000);
      setTimeout(() => ctx.close(), durationMs + 200);
    } catch {
      // AudioContext may be locked until user interaction
    }
  };

  const playFinishFanfare = () => {
    playBeep(523.25, 120); // C5
    setTimeout(() => playBeep(659.25, 120), 140); // E5
    setTimeout(() => playBeep(783.99, 250), 280); // G5
  };

  const playCountdownTick = () => {
    playBeep(440, 70, 'triangle');
  };

  const playSetCompleteSound = () => {
    playBeep(880, 90, 'sine');
  };

  return { playBeep, playFinishFanfare, playCountdownTick, playSetCompleteSound };
}
