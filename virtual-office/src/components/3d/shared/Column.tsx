'use client';

interface ColumnProps {
  position: [number, number, number];
  height?: number;
  bottomRadius?: number;
  topRadius?: number;
  color?: string;
  roughness?: number;
  metalness?: number;
}

export function Column({
  position,
  height = 4,
  bottomRadius = 0.5,
  topRadius = 0.4,
  color = '#0f172a',
  roughness = 0.6,
  metalness = 0.3,
}: ColumnProps) {
  return (
    <group position={position}>
      <mesh castShadow receiveShadow position={[0, height / 2, 0]}>
        <cylinderGeometry args={[bottomRadius, topRadius, height, 8]} />
        <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
      </mesh>
      <mesh position={[0, height + 0.2, 0]} scale={[0.8, 0.2, 0.8]}>
        <boxGeometry />
        <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
      </mesh>
      <mesh position={[0, -0.2, 0]} scale={[0.8, 0.2, 0.8]}>
        <boxGeometry />
        <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
      </mesh>
    </group>
  );
}

// Predefined column layouts for rooms
export const ROOM_COLUMNS: Record<string, [number, number, number][]> = {
  lobby: [
    [-18, 0, -18], [18, 0, -18], [-18, 0, 18], [18, 0, 18],
    [-18, 0, 0], [18, 0, 0], [0, 0, -18], [0, 0, 18],
  ],
  'trading-floor': [
    [-18, 0, -12], [18, 0, -12], [-18, 0, 12], [18, 0, 12],
    [-18, 0, 0], [18, 0, 0], [0, 0, -12], [0, 0, 12],
  ],
  'strategy-lab': [
    [-18, 0, -12], [18, 0, -12], [-18, 0, 12], [18, 0, 12],
    [-18, 0, 0], [18, 0, 0], [0, 0, -12], [0, 0, 12],
  ],
  'builder-studio': [
    [-18, 0, -12], [18, 0, -12], [-18, 0, 12], [18, 0, 12],
    [-18, 0, 0], [18, 0, 0], [0, 0, -12], [0, 0, 12],
  ],
  'meeting-room': [
    [-18, 0, -12], [18, 0, -12], [-18, 0, 12], [18, 0, 12],
    [-18, 0, 0], [18, 0, 0], [0, 0, -12], [0, 0, 12],
  ],
  'ai-assistant': [
    [-18, 0, -12], [18, 0, -12], [-18, 0, 12], [18, 0, 12],
    [-18, 0, 0], [18, 0, 0], [0, 0, -12], [0, 0, 12],
  ],
  rooftop: [
    [-15, 0, -15], [15, 0, -15], [-15, 0, 15], [15, 0, 15],
    [-10, 0, 0], [10, 0, 0], [0, 0, -10], [0, 0, 10],
  ],
};

export function DecorativeColumns({ roomId }: { roomId: keyof typeof ROOM_COLUMNS }) {
  const positions = ROOM_COLUMNS[roomId] || [];
  return (
    <group>
      {positions.map((pos, i) => (
        <Column key={i} position={pos} />
      ))}
    </group>
  );
}