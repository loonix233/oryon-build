'use client';

import { Html } from '@react-three/drei';
import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ROOMS, RoomId } from '@/stores/office3d';

interface PortalDoorProps {
  roomId: RoomId;
  position: [number, number, number];
  rotation: [number, number, number];
  isVertical?: boolean;
}

/**
 * Puerta-portal entre salas. El brillo se anima sobre un `meshBasicMaterial`
 * estándar para evitar clases de material personalizadas en JSX.
 */
export function PortalDoor({ roomId, position, rotation, isVertical = false }: PortalDoorProps) {
  const roomInfo = ROOMS[roomId];
  const scale = isVertical ? ([3, 5, 0.1] as [number, number, number]) : ([4, 4, 0.1] as [number, number, number]);
  const framePosition = isVertical ? ([0, 2.5, 0] as [number, number, number]) : ([0, 2, 0] as [number, number, number]);
  const frameScale = isVertical ? ([3.2, 5.2, 0.3] as [number, number, number]) : ([4.2, 4.2, 0.3] as [number, number, number]);
  const portalPosition = isVertical ? ([0, 2.5, 0] as [number, number, number]) : ([0, 2, 0] as [number, number, number]);
  const labelPosition = isVertical ? ([0, 5.5, 0.5] as [number, number, number]) : ([0, 5, 0.5] as [number, number, number]);

  const portalRef = useRef<THREE.Mesh>(null);
  const timeRef = useRef(0);

  useFrame((_, delta) => {
    timeRef.current += delta;
    const material = portalRef.current?.material as THREE.MeshBasicMaterial | undefined;
    if (material) {
      material.opacity = 0.22 + (Math.sin(timeRef.current * 1.8) * 0.5 + 0.5) * 0.18;
    }
  });

  return (
    <group position={position} rotation={rotation}>
      {/* Door frame */}
      <mesh castShadow receiveShadow position={framePosition} scale={frameScale}>
        <boxGeometry />
        <meshStandardMaterial
          color="#0f172a"
          roughness={0.4}
          metalness={0.6}
          emissive={roomInfo.color}
          emissiveIntensity={0.2}
        />
      </mesh>

      {/* Portal surface */}
      <mesh ref={portalRef} position={portalPosition} scale={scale}>
        <planeGeometry />
        <meshBasicMaterial
          color={roomInfo.color}
          transparent
          opacity={0.3}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Room label */}
      {!isVertical && (
        <Html
          transform
          occlude
          position={labelPosition}
          rotation={[0, Math.atan2(-position[0], -position[2]), 0]}
          style={{
            pointerEvents: 'none',
            textAlign: 'center',
            transform: 'translateX(-50%)',
          }}
        >
          <div
            style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: '0.7rem',
              fontWeight: '600',
              color: roomInfo.color,
              background: 'rgba(15, 23, 42, 0.9)',
              padding: '0.2rem 0.5rem',
              borderRadius: '4px',
              border: `1px solid ${roomInfo.color}`,
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              textShadow: `0 0 10px ${roomInfo.color}`,
              whiteSpace: 'nowrap',
            }}
          >
            {roomInfo.name}
          </div>
        </Html>
      )}
    </group>
  );
}

interface RoomPortalsProps {
  currentRoom: RoomId;
  portals: Array<{
    roomId: RoomId;
    position: [number, number, number];
    rotation: [number, number, number];
    isVertical?: boolean;
  }>;
}

export function RoomPortals({ currentRoom, portals }: RoomPortalsProps) {
  return (
    <group>
      {portals.map((portal) => {
        if (portal.roomId === currentRoom) return null;
        return (
          <PortalDoor
            key={portal.roomId}
            roomId={portal.roomId}
            position={portal.position}
            rotation={portal.rotation}
            isVertical={portal.isVertical}
          />
        );
      })}
    </group>
  );
}

// Default portal configurations for each room
export const ROOM_PORTALS: Record<RoomId, RoomPortalsProps['portals']> = {
  lobby: [
    { roomId: 'trading-floor', position: [-20, 0, 0], rotation: [0, Math.PI / 2, 0] },
    { roomId: 'strategy-lab', position: [20, 0, 0], rotation: [0, -Math.PI / 2, 0] },
    { roomId: 'builder-studio', position: [10, 0, -13.8], rotation: [0, Math.PI, 0] },
    { roomId: 'meeting-room', position: [0, 0, 20], rotation: [0, 0, 0] },
    { roomId: 'ai-assistant', position: [-14, 0, -14], rotation: [0, Math.PI / 4, 0] },
    { roomId: 'rooftop', position: [16, 0, 16], rotation: [0, -3 * Math.PI / 4, 0], isVertical: true },
  ],
  'trading-floor': [
    { roomId: 'lobby', position: [0, 0, 15], rotation: [0, 0, 0] },
    { roomId: 'strategy-lab', position: [20, 0, 0], rotation: [0, -Math.PI / 2, 0] },
    { roomId: 'builder-studio', position: [0, 0, -15], rotation: [0, Math.PI, 0] },
    { roomId: 'ai-assistant', position: [-20, 0, -15], rotation: [0, Math.PI / 4, 0] },
  ],
  'strategy-lab': [
    { roomId: 'lobby', position: [0, 0, 15], rotation: [0, 0, 0] },
    { roomId: 'trading-floor', position: [-20, 0, 0], rotation: [0, Math.PI / 2, 0] },
    { roomId: 'builder-studio', position: [0, 0, -15], rotation: [0, Math.PI, 0] },
    { roomId: 'ai-assistant', position: [20, 0, -15], rotation: [0, -3 * Math.PI / 4, 0] },
  ],
  'builder-studio': [
    { roomId: 'lobby', position: [0, 0, 15], rotation: [0, 0, 0] },
    { roomId: 'trading-floor', position: [-20, 0, 0], rotation: [0, Math.PI / 2, 0] },
    { roomId: 'strategy-lab', position: [20, 0, 0], rotation: [0, -Math.PI / 2, 0] },
    { roomId: 'ai-assistant', position: [0, 0, -15], rotation: [0, 0, 0] },
  ],
  'meeting-room': [
    { roomId: 'lobby', position: [0, 0, -15], rotation: [0, 0, 0] },
    { roomId: 'trading-floor', position: [-20, 0, 0], rotation: [0, Math.PI / 2, 0] },
    { roomId: 'strategy-lab', position: [20, 0, 0], rotation: [0, -Math.PI / 2, 0] },
    { roomId: 'builder-studio', position: [0, 0, 15], rotation: [0, 0, 0] },
  ],
  'ai-assistant': [
    { roomId: 'lobby', position: [14, 0, 14], rotation: [0, -3 * Math.PI / 4, 0] },
    { roomId: 'trading-floor', position: [20, 0, 15], rotation: [0, -Math.PI / 4, 0] },
    { roomId: 'strategy-lab', position: [-20, 0, 15], rotation: [0, 3 * Math.PI / 4, 0] },
    { roomId: 'builder-studio', position: [0, 0, 15], rotation: [0, 0, 0] },
  ],
  rooftop: [{ roomId: 'lobby', position: [0, 0, 0], rotation: [0, 0, 0], isVertical: true }],
};
