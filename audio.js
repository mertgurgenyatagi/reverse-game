// Recording, reversing and playing sound in the browser.

export const BARS = 48;
export const MAX_MS = 5000;

export function createAudio() {
  let context;
  const audioContext = () => {
    context ??= new AudioContext();
    if (context.state === 'suspended') context.resume();
    return context;
  };

  return {
    // Starts the microphone. onLevel gets (bar index, loudness 0 to 1) as the
    // voice comes in. `done` resolves with the recording, after stop() or after
    // five seconds.
    async record(onLevel) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = audioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 64000 });
      const chunks = [];
      const samples = new Float32Array(analyser.fftSize);
      const started = performance.now();
      let frame;
      let bar = 0;
      let peak = 0;

      const meter = () => {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += sample * sample;
        const elapsed = performance.now() - started;
        const next = Math.min(BARS - 1, Math.floor((elapsed / MAX_MS) * BARS));
        if (next !== bar) peak = 0;
        bar = next;
        peak = Math.max(peak, Math.min(1, Math.sqrt(sum / samples.length) * 4));
        onLevel(bar, peak);
        frame = requestAnimationFrame(meter);
      };

      const stop = () => {
        if (recorder.state !== 'inactive') recorder.stop();
      };
      const timer = setTimeout(stop, MAX_MS);

      const done = new Promise((resolve, reject) => {
        recorder.ondataavailable = (event) => chunks.push(event.data);
        recorder.onstop = async () => {
          clearTimeout(timer);
          cancelAnimationFrame(frame);
          source.disconnect();
          stream.getTracks().forEach((track) => track.stop());
          try {
            resolve(new Uint8Array(await new Blob(chunks).arrayBuffer()));
          } catch (error) {
            reject(error);
          }
        };
      });

      recorder.start();
      meter();
      return { stop, done };
    },

    // decodeAudioData takes ownership of its input, hence the copy.
    decode: (bytes) => audioContext().decodeAudioData(bytes.slice().buffer),

    reverse(buffer) {
      const reversed = audioContext().createBuffer(
        buffer.numberOfChannels,
        buffer.length,
        buffer.sampleRate,
      );
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        reversed.copyToChannel(buffer.getChannelData(channel).slice().reverse(), channel);
      }
      return reversed;
    },

    // Plays a buffer. onProgress gets 0 to 1; onEnd fires once, also on stop.
    play(buffer, onProgress, onEnd) {
      const ctx = audioContext();
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      const started = ctx.currentTime;
      let frame;
      let ended = false;

      const finish = () => {
        if (ended) return;
        ended = true;
        cancelAnimationFrame(frame);
        onEnd();
      };
      const tick = () => {
        onProgress(Math.min(1, (ctx.currentTime - started) / buffer.duration));
        frame = requestAnimationFrame(tick);
      };

      source.onended = finish;
      source.start();
      tick();
      return () => {
        source.stop();
        finish();
      };
    },
  };
}

// Loudness of each slice of a recording, scaled so the loudest is 1.
export function peaks(buffer) {
  const data = buffer.getChannelData(0);
  const size = Math.max(1, Math.floor(data.length / BARS));
  const levels = Array.from({ length: BARS }, (_, bar) => {
    let max = 0;
    const end = Math.min(data.length, (bar + 1) * size);
    for (let i = bar * size; i < end; i++) max = Math.max(max, Math.abs(data[i]));
    return max;
  });
  const top = Math.max(...levels) || 1;
  return levels.map((level) => level / top);
}
