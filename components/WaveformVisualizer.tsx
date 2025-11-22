import React, { useEffect, useRef } from 'react';

interface WaveformVisualizerProps {
  isConnected: boolean;
  inputVolume: number;  // 0.0 to 1.0
  outputVolume: number; // 0.0 to 1.0
}

const WaveformVisualizer: React.FC<WaveformVisualizerProps> = ({ isConnected, inputVolume, outputVolume }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    let offset = 0;

    const draw = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      if (!isConnected) {
        // Draw a flat line or idle state
        ctx.beginPath();
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)'; // Slate-400
        ctx.lineWidth = 2;
        ctx.stroke();
        return;
      }

      // Determine which volume is dominant to drive the wave
      const activeVolume = Math.max(inputVolume, outputVolume);
      const isOutput = outputVolume > inputVolume;
      
      // Color based on who is talking (Blue for AI, Green/Teal for User)
      const color = isOutput ? '#3b82f6' : '#10b981'; // Blue-500 : Emerald-500
      const baseAmplitude = height * 0.25;
      const amplitude = baseAmplitude * Math.min(activeVolume * 2, 1.2) + 5; // Minimum movement
      
      ctx.beginPath();
      ctx.moveTo(0, height / 2);

      // Draw multiple sine waves combined
      for (let x = 0; x < width; x++) {
        const y = height / 2 + 
          Math.sin((x + offset) * 0.05) * amplitude +
          Math.sin((x + offset * 2) * 0.03) * (amplitude * 0.5);
        ctx.lineTo(x, y);
      }

      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.shadowBlur = 10;
      ctx.shadowColor = color;
      ctx.stroke();

      offset += 2; // Speed of wave
      animationId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [isConnected, inputVolume, outputVolume]);

  return (
    <canvas 
      ref={canvasRef} 
      width={300} 
      height={100} 
      className="w-full h-32 rounded-lg"
    />
  );
};

export default WaveformVisualizer;
