'use client';

import { useOffice3DStore, ROOMS, RoomId } from '@/stores/office3d';
import { useRef, useEffect } from 'react';

interface MinimapProps {
  currentRoom: RoomId;
  playerPosition: [number, number, number];
}

export function Minimap({ currentRoom, playerPosition }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const { showMinimap } = useOffice3DStore();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size for high DPI
    const dpr = window.devicePixelRatio || 1;
    const size = 200;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.scale(dpr, dpr);

    const draw = () => {
      if (!ctx) return;

      // Clear
      ctx.clearRect(0, 0, size, size);

      // Background
      ctx.fillStyle = 'rgba(10, 15, 26, 0.85)';
      ctx.fillRect(0, 0, size, size);

      // Border
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, size - 2, size - 2);

      // Scale factor: world units to minimap pixels
      const scale = 2.5; // 1 world unit = 2.5 pixels
      const centerX = size / 2;
      const centerY = size / 2;

      // Draw rooms
      Object.entries(ROOMS).forEach(([roomId, roomInfo]) => {
        const x = centerX + roomInfo.position[0] * scale;
        const y = centerY - roomInfo.position[2] * scale; // Z is inverted for 2D map

        // Room bounds (approximate)
        const roomSize = 30 * scale;

        // Room background
        const isCurrent = roomId === currentRoom;
        ctx.fillStyle = isCurrent
          ? `${roomInfo.color}40`
          : 'rgba(255, 255, 255, 0.03)';
        ctx.fillRect(
          x - roomSize / 2,
          y - roomSize / 2,
          roomSize,
          roomSize
        );

        // Room border
        ctx.strokeStyle = isCurrent ? roomInfo.color : 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = isCurrent ? 2 : 1;
        ctx.strokeRect(
          x - roomSize / 2,
          y - roomSize / 2,
          roomSize,
          roomSize
        );

        // Room label
        if (isCurrent) {
          ctx.fillStyle = roomInfo.color;
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(roomInfo.name.toUpperCase(), x, y - roomSize / 2 - 5);
        }

        // Portal connections
        if (roomId === 'lobby') {
          // Draw lines to connected rooms
          const connected = ['trading-floor', 'strategy-lab', 'builder-studio', 'meeting-room', 'ai-assistant'];
          connected.forEach(connId => {
            const connRoom = ROOMS[connId as RoomId];
            const connX = centerX + connRoom.position[0] * scale;
            const connY = centerY - connRoom.position[2] * scale;
            ctx.strokeStyle = `${roomInfo.color}60`;
            ctx.lineWidth = 1;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(connX, connY);
            ctx.stroke();
            ctx.setLineDash([]);
          });
        }
      });

      // Draw player position
      const playerX = centerX + playerPosition[0] * scale;
      const playerY = centerY - playerPosition[2] * scale;

      // Player marker
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(playerX, playerY, 4, 0, Math.PI * 2);
      ctx.fill();

      // Player direction indicator (based on rotation)
      // We'd need player rotation from store - for now just a dot
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(playerX, playerY, 8, 0, Math.PI * 2);
      ctx.stroke();

      // Player label
      ctx.fillStyle = '#22c55e';
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('YOU', playerX, playerY - 14);

      // Legend
      ctx.fillStyle = '#64748b';
      ctx.font = '8px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('L - Lobby', 8, size - 30);
      ctx.fillText('T - Trading', 8, size - 20);
      ctx.fillText('S - Strategy', 8, size - 10);

      animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [currentRoom, playerPosition[0], playerPosition[2]]);

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 100,
        right: 20,
        zIndex: 100,
        pointerEvents: 'none',
        borderRadius: '8px',
        overflow: 'hidden',
        boxShadow: '0 4 20px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(34, 197, 94, 0.3)',
        transition: 'opacity 0.3s, transform 0.3s',
        opacity: showMinimap ? 1 : 0,
        transform: showMinimap ? 'scale(1)' : 'scale(0.9)',
      }}
    >
      <canvas ref={canvasRef} style={{ display: 'block' }} />
      <div style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: '4px 8px',
        background: 'linear-gradient(180deg, transparent, rgba(10, 15, 26, 0.9))',
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: '8px',
        color: '#22c55e',
        textAlign: 'center',
        textTransform: 'uppercase',
        letterSpacing: '0.1em',
      }}>
        MINIMAP
      </div>
    </div>
  );
}