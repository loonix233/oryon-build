'use client';

interface AmbientLightsProps {
  color: string;
  positions: [number, number, number][];
  intensity?: number;
  distance?: number;
  decay?: number;
}

export function AmbientLights({
  color,
  positions,
  intensity = 2,
  distance = 15,
  decay = 2,
}: AmbientLightsProps) {
  return (
    <group>
      {positions.map((pos, i) => (
        <pointLight
          key={i}
          position={pos}
          color={color}
          intensity={intensity}
          distance={distance}
          decay={decay}
        />
      ))}
    </group>
  );
}

// Predefined ambient light positions for each room
export const ROOM_AMBIENT_LIGHTS: Record<string, [number, number, number][]> = {
  lobby: [
    [15, 4, 15],
    [-15, 4, 15],
    [15, 4, -15],
    [-15, 4, -15],
  ],
  'trading-floor': [
    [15, 4, 10],
    [-15, 4, 10],
    [15, 4, -10],
    [-15, 4, -10],
  ],
  'strategy-lab': [
    [15, 4, 10],
    [-15, 4, 10],
    [15, 4, -10],
    [-15, 4, -10],
  ],
  'builder-studio': [
    [15, 4, 10],
    [-15, 4, 10],
    [15, 4, -10],
    [-15, 4, -10],
  ],
  'meeting-room': [
    [15, 4, 10],
    [-15, 4, 10],
    [15, 4, -10],
    [-15, 4, -10],
  ],
  'ai-assistant': [
    [15, 4, 10],
    [-15, 4, 10],
    [15, 4, -10],
    [-15, 4, -10],
  ],
  rooftop: [
    [15, 4, 15],
    [-15, 4, 15],
    [15, 4, -15],
    [-15, 4, -15],
  ],
};