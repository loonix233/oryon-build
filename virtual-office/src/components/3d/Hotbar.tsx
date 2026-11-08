'use client';

import { useOffice3DStore, ROOMS, RoomId } from '@/stores/office3d';

const HOTBAR_ROOMS: RoomId[] = [
  'lobby',
  'trading-floor',
  'strategy-lab',
  'builder-studio',
  'meeting-room',
  'ai-assistant',
  'rooftop',
];

const KEY_BINDINGS: Record<RoomId, string> = {
  'lobby': 'L',
  'trading-floor': 'T',
  'strategy-lab': 'S',
  'builder-studio': 'B',
  'meeting-room': 'M',
  'ai-assistant': 'A',
  'rooftop': 'R',
};

const SHORT_NAMES: Record<RoomId, string> = {
  'lobby': 'Lobby',
  'trading-floor': 'Trading',
  'strategy-lab': 'Strategy',
  'builder-studio': 'Builder',
  'meeting-room': 'Meeting',
  'ai-assistant': 'IA',
  'rooftop': 'Rooftop',
};

export function Hotbar({ currentRoom }: { currentRoom: RoomId }) {
  const { moveToRoom, avatar } = useOffice3DStore();

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 20,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 100,
        display: 'flex',
        gap: 8,
        padding: '8px 12px',
        background: 'rgba(10, 15, 26, 0.9)',
        border: '1px solid rgba(34, 197, 94, 0.3)',
        borderRadius: '12px',
        boxShadow: '0 4 20px rgba(0, 0, 0, 0.5), inset 0 1 0 rgba(34, 197, 94, 0.1)',
        backdropFilter: 'blur(10px)',
      }}
    >
      {HOTBAR_ROOMS.map((roomId) => {
        const roomInfo = ROOMS[roomId];
        const isActive = roomId === currentRoom;
        const key = KEY_BINDINGS[roomId];

        return (
          <button
            key={roomId}
            onClick={() => moveToRoom(roomId)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 2,
              padding: '8px 12px',
              background: isActive
                ? `linear-gradient(135deg, ${roomInfo.color}30, ${roomInfo.color}10)`
                : 'transparent',
              border: isActive
                ? `1px solid ${roomInfo.color}`
                : '1px solid transparent',
              borderRadius: '8px',
              color: isActive ? roomInfo.color : '#64748b',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              fontFamily: '"JetBrains Mono", monospace',
              minWidth: 60,
            }}
            onMouseEnter={(e) => {
              const target = e.currentTarget as HTMLElement;
              if (!isActive) {
                target.style.background = `${roomInfo.color}20`;
                target.style.borderColor = `${roomInfo.color}60`;
                target.style.color = roomInfo.color;
              }
            }}
            onMouseLeave={(e) => {
              const target = e.currentTarget as HTMLElement;
              if (!isActive) {
                target.style.background = 'transparent';
                target.style.borderColor = 'transparent';
                target.style.color = '#64748b';
              }
            }}
          >
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}>
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: isActive ? roomInfo.color : '#334155',
                  boxShadow: isActive ? `0 0 8px ${roomInfo.color}` : 'none',
                  transition: 'all 0.2s ease',
                }}
              />
              <span style={{
                fontSize: '10px',
                fontWeight: isActive ? '700' : '500',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}>
                {SHORT_NAMES[roomId]}
              </span>
            </div>
            <span style={{
              fontSize: '7px',
              color: '#475569',
              background: 'rgba(15, 23, 42, 0.8)',
              padding: '1px 4px',
              borderRadius: '3px',
              fontWeight: '600',
            }}>
              {key}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Alternative: Radial menu for gamepad/VR support
export function RadialMenu() {
  const { currentRoom, moveToRoom } = useOffice3DStore();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 100,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 100,
      }}
    >
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: 'rgba(10, 15, 26, 0.9)',
          border: '1px solid rgba(34, 197, 94, 0.3)',
          color: '#22c55e',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '20px',
          transition: 'all 0.2s ease',
        }}
      >
        ⬢
      </button>

      {isOpen && (
        <div
          style={{
            position: 'absolute',
            bottom: 70,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            gap: 8,
            flexWrap: 'wrap',
            justifyContent: 'center',
            maxWidth: 300,
          }}
        >
          {HOTBAR_ROOMS.map((roomId) => {
            const roomInfo = ROOMS[roomId];
            const isActive = roomId === currentRoom;

            return (
              <button
                key={roomId}
                onClick={() => { moveToRoom(roomId); setIsOpen(false); }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  padding: '10px 16px',
                  background: isActive
                    ? `linear-gradient(135deg, ${roomInfo.color}30, ${roomInfo.color}10)`
                    : 'rgba(10, 15, 26, 0.95)',
                  border: isActive
                    ? `1px solid ${roomInfo.color}`
                    : '1px solid rgba(34, 197, 94, 0.2)',
                  borderRadius: '10px',
                  color: isActive ? roomInfo.color : '#94a3b8',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  fontFamily: '"JetBrains Mono", monospace',
                }}
              >
                <div style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: isActive ? roomInfo.color : '#334155',
                  boxShadow: isActive ? `0 0 10px ${roomInfo.color}` : 'none',
                }}
                />
                <span style={{
                  fontSize: '11px',
                  fontWeight: '600',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}>
                  {roomInfo.name}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';