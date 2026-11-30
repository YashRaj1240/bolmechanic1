'use client';

import { useEffect, useRef } from 'react';

export default function AudioVisualizer({ isListening, isSpeaking, mediaStream }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const isListeningRef = useRef(isListening);
  const isSpeakingRef = useRef(isSpeaking);

  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let audioCtx = null;
    let analyser = null;
    let dataArray = null;

    if (mediaStream) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const source = audioCtx.createMediaStreamSource(mediaStream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        dataArray = new Uint8Array(analyser.frequencyBinCount);
      } catch {
        analyser = null;
      }
    }

    let phase = 0;
    const barCount = 28;

    const render = () => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);

      const activeListening = isListeningRef.current;
      const activeSpeaking = isSpeakingRef.current;

      if (activeListening && analyser && dataArray) {
        analyser.getByteFrequencyData(dataArray);
      }

      const barWidth = 3.5;
      const gap = (width - barCount * barWidth) / (barCount - 1);
      phase += activeListening ? 0.14 : activeSpeaking ? 0.11 : 0.04;

      for (let i = 0; i < barCount; i++) {
        let ratio = 0.08;
        const centerWeight = 1 - Math.abs(i - barCount / 2) / (barCount / 2);

        if (activeListening && analyser && dataArray) {
          const idx = Math.min(dataArray.length - 1, Math.floor((i / barCount) * dataArray.length));
          const freq = dataArray[idx] / 255;
          ratio = Math.max(0.14, freq * 0.95);
        } else if (activeListening) {
          const wave = Math.sin(phase + i * 0.45) * 0.5 + 0.5;
          ratio = 0.18 + wave * 0.72 * (0.4 + 0.6 * centerWeight);
        } else if (activeSpeaking) {
          const wave = Math.sin(phase * 1.2 + i * 0.55) * 0.5 + 0.5;
          ratio = 0.14 + wave * 0.55 * (0.4 + 0.6 * centerWeight);
        } else {
          const subtle = Math.sin(phase + i * 0.35) * 0.5 + 0.5;
          ratio = 0.08 + subtle * 0.08;
        }

        const barHeight = Math.max(4, ratio * (height - 6));
        const x = i * (barWidth + gap);
        const y = (height - barHeight) / 2;

        if (activeListening) {
          ctx.fillStyle = `rgba(249, 115, 22, ${0.45 + ratio * 0.55})`;
        } else if (activeSpeaking) {
          ctx.fillStyle = `rgba(6, 182, 212, ${0.4 + ratio * 0.55})`;
        } else {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
        }

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 2);
        ctx.fill();
      }

      animRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    };
  }, [mediaStream]);

  return (
    <canvas
      ref={canvasRef}
      width={220}
      height={38}
      className="w-[180px] sm:w-[220px] h-[38px] pointer-events-none"
      aria-hidden="true"
    />
  );
}
