'use client';

import { useOffice3DStore, ROOMS, RoomId } from '@/stores/office3d';
import { useRef, useEffect, useState } from 'react';

interface RoomTransitionIndicatorProps {
  currentRoom: RoomId;
  playerPosition: [number, number, number];
}

export function RoomTransitionIndicator({ currentRoom, playerPosition }: RoomTransitionIndicatorProps) {
  const [nearbyRooms, setNearbyRooms] = useState<Array<{ roomId: RoomId; distance: number; roomInfo: typeof ROOMS[keyof typeof ROOMS] }>>([]);

  useEffect(() => {
    // Check nearby rooms every frame
    const checkInterval = setInterval(() => {
      const rooms: Array<{ roomId: RoomId; distance: number; roomInfo: typeof ROOMS[keyof typeof ROOMS] }> = [];

      Object.entries(ROOMS).forEach(([roomId, roomInfo]) => {
        if (roomId === currentRoom) return;

        const dx = playerPosition[0] - roomInfo.position[0];
        const dz = playerPosition[2] - roomInfo.position[2];
        const distance = Math.sqrt(dx * dx + dz * dz);

        // Show indicator within 10 units
        if (distance < 10) {
          rooms.push({ roomId: roomId as RoomId, distance, roomInfo });
        }
      });

      // Sort by distance
      rooms.sort((a, b) => a.distance - b.distance);
      setNearbyRooms(rooms);
    }, 100);

    return () => clearInterval(checkInterval);
  }, [currentRoom, playerPosition[0], playerPosition[2]]);

  if (nearbyRooms.length === 0) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 100,
        left: 20,
        zIndex: 100,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        pointerEvents: 'none',
      }}
    >
      {nearbyRooms.slice(0, 3).map(({ roomId, distance, roomInfo }) => (
        <RoomTransitionCard
          key={roomId}
          roomInfo={roomInfo}
          distance={distance}
          isCurrent={roomId === currentRoom}
        />
      ))}
    </div>
  );
}

function RoomTransitionCard({
  roomInfo,
  distance,
  isCurrent,
}: {
  roomInfo: typeof ROOMS[keyof typeof ROOMS];
  distance: number;
  isCurrent: boolean;
}) {
  const progress = Math.max(0, 1 - distance / 10);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 14px',
        background: `linear-gradient(90deg, ${roomInfo.color}20, transparent)`,
        border: `1px solid ${roomInfo.color}60`,
        borderRadius: '8px',
        borderLeft: `3px solid ${roomInfo.color}`,
        boxShadow: `0 4 16px ${roomInfo.color}20`,
        backdropFilter: 'blur(10px)',
        transform: `translateX(${isCurrent ? 0 : -20}px)`,
        opacity: isCurrent ? 1 : 0.8,
        transition: 'all 0.3s ease',
        minWidth: 220,
      }}
    >
      <div style={{
        width: 10,
        height: 10,
        borderRadius: '50%',
        background: roomInfo.color,
        boxShadow: `0 0 12px ${roomInfo.color}`,
        flexShrink: 0,
      }}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '11px',
          fontWeight: '600',
          color: roomInfo.color,
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}>
          {roomInfo.name}
        </div>
        <div style={{
          fontFamily: 'system-ui, sans-serif',
          fontSize: '9px',
          color: '#64748b',
          marginTop: 2,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}>
          {roomInfo.description}
        </div>
        <div style={{
          marginTop: 6,
          height: 4,
          background: 'rgba(15, 23, 42, 0.8)',
          borderRadius: 2,
          overflow: 'hidden',
        }}>
          <div
            style={{
              width: `${progress * 100}%`,
              height: '100%',
              background: `linear-gradient(90deg, ${roomInfo.color}, ${roomInfo.color}80)`,
              borderRadius: 2,
              transition: 'width 0.1s linear',
              boxShadow: `0 0 8px ${roomInfo.color}`,
            }}
          />
        </div>
      </div>
      <div style={{
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: '10px',
        fontWeight: '600',
        color: roomInfo.color,
        background: `rgba(15, 23, 42, 0.9)`,
        padding: '2px 8px',
        borderRadius: '4px',
        border: `1px solid ${roomInfo.color}60`,
      }}>
        {distance.toFixed(1)}m
      </div>
    </div>
  );
}

// Alternative: 3D world-space indicators
export function WorldSpaceRoomIndicators() {
  const { currentRoom, playerPosition } = useOffice3DStore();
  const [indicators, setIndicators] = useState<Array<{ roomId: RoomId; position: [number, number, number]; distance: number }>>([]);

  useEffect(() => {
    const checkInterval = setInterval(() => {
      const inds: Array<{ roomId: RoomId; position: [number, number, number]; distance: number }> = [];

      Object.entries(ROOMS).forEach(([roomId, roomInfo]) => {
        if (roomId === currentRoom) return;

        const dx = playerPosition[0] - roomInfo.position[0];
        const dz = playerPosition[2] - roomInfo.position[2];
        const distance = Math.sqrt(dx * dx + dz * dz);

        if (distance < 15 && distance > 3) {
          inds.push({ roomId: roomId as RoomId, position: roomInfo.position, distance });
        }
      });

      setIndicators(inds);
    }, 200);

    return () => clearInterval(checkInterval);
  }, [currentRoom, playerPosition[0], playerPosition[2]]);

  // This would be rendered in the 3D scene using Html from @react-three/drei
  // For now returning null - would need to be integrated into the Canvas
  return null;
}