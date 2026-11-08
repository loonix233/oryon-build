'use client';

import { useOffice3DStore } from '@/stores/office3d';
import { useRef, useEffect } from 'react';

export function Crosshair() {
  const { isPointerLocked, showUI } = useOffice3DStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const timeRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const size = 64;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.scale(dpr, dpr);

    const draw = () => {
      if (!ctx) return;

      timeRef.current += 0.016;
      ctx.clearRect(0, 0, size, size);

      const center = size / 2;
      const gap = 8;
      const length = 12;
      const thickness = 1.5;

      // Only draw when pointer locked
      if (!isPointerLocked) {
        animationRef.current = requestAnimationFrame(draw);
        return;
      }

      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = thickness;
      ctx.lineCap = 'round';
      ctx.shadowColor = '#22c55e';
      ctx.shadowBlur = 8;

      // Animated gap
      const animatedGap = gap + Math.sin(timeRef.current * 3) * 2;

      // Crosshair lines
      ctx.beginPath();
      ctx.moveTo(center - animatedGap - length, center);
      ctx.lineTo(center - animatedGap, center);
      ctx.moveTo(center + animatedGap, center);
      ctx.lineTo(center + animatedGap + length, center);
      ctx.moveTo(center, center - animatedGap - length);
      ctx.lineTo(center, center - animatedGap);
      ctx.moveTo(center, center + animatedGap);
      ctx.lineTo(center, center + animatedGap + length);
      ctx.stroke();

      // Center dot
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(center, center, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Outer circle
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(center, center, animatedGap + length + 4, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating brackets
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.5)';
      ctx.lineWidth = 1;
      const bracketRadius = animatedGap + length + 8;
      const bracketAngle = timeRef.current;
      for (let i = 0; i < 4; i++) {
        const angle = bracketAngle + (i * Math.PI / 2);
        const x = center + Math.cos(angle) * bracketRadius;
        const y = center + Math.sin(angle) * bracketRadius;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(-6, -6);
        ctx.lineTo(6, -6);
        ctx.lineTo(6, 6);
        ctx.stroke();
        ctx.restore();
      }

      animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isPointerLocked]);

  if (!showUI) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
        zIndex: 100,
        opacity: isPointerLocked ? 1 : 0,
        transition: 'opacity 0.2s ease',
      }}
    >
      <canvas ref={canvasRef} style={{ display: 'block' }} />
    </div>
  );
}