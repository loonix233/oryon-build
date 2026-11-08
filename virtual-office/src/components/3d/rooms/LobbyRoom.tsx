'use client';

import { Html } from '@react-three/drei';
import { useOffice3DStore, ROOMS } from '@/stores/office3d';
import { InteractiveScreen } from '../InteractiveScreen';
import { FloatingParticles, DecorativeColumns, AmbientLights, RoomPortals, ROOM_PORTALS, ROOM_AMBIENT_LIGHTS } from '../shared';
import { EmployeeNPCs } from '../npcs/EmployeeNPC';
import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface LobbyRoomProps {
  isActive?: boolean;
}

export function LobbyRoom({ isActive = true }: LobbyRoomProps) {
  const roomInfo = ROOMS.lobby;
  const { currentRoom } = useOffice3DStore();
  const isCurrentRoom = currentRoom === 'lobby';

  return (
    <group position={roomInfo.position} rotation={roomInfo.rotation}>
      {/* Floor */}
      <mesh
        receiveShadow
        position={[0, -0.01, 0]}
        scale={[40, 1, 40]}
      >
        <boxGeometry />
        <meshStandardMaterial
          color="#101d30"
          roughness={0.75}
          metalness={0.25}
          emissive="#081422"
          emissiveIntensity={0.5}
        />
      </mesh>

      {/* Floor pattern/grid */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.01, 0]}
        scale={[40, 40, 1]}
      >
        <planeGeometry args={[40, 40, 40, 40]} />
        <meshBasicMaterial
          color="#10b981"
          transparent
          opacity={0.14}
          wireframe
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Central Welcome Area */}
      <group position={[0, 0, 0]}>
        {/* Central platform */}
        <mesh
          receiveShadow
          castShadow
          position={[0, 0.15, 0]}
          scale={[12, 0.3, 12]}
        >
          <boxGeometry />
          <meshStandardMaterial
            color="#182740"
            roughness={0.55}
            metalness={0.35}
            emissive="#0a1f1a"
            emissiveIntensity={0.45}
          />
        </mesh>

        {/* Platform edge glow */}
        <mesh
          position={[0, 0.3, 0]}
          scale={[12.2, 0.02, 12.2]}
        >
          <boxGeometry />
          <meshBasicMaterial
            color="#10b981"
            transparent
            opacity={0.4}
          />
        </mesh>

        {/* Recepción visual: la marca está en la pared del fondo. */}
      </group>

      {/* Empleados-IA del edificio */}
      <EmployeeNPCs roomId="lobby" />

      {/* Mobiliario y señalética */}
      <LobbyDetails />

      {/* Portal doors to other rooms */}
      <RoomPortals currentRoom="lobby" portals={ROOM_PORTALS.lobby} />

      {/* Decorative elements */}
      <DecorativeColumns roomId="lobby" />
      <FloatingParticles color="#10b981" count={50} radius={18} height={8} />
      <AmbientLights color="#10b981" positions={ROOM_AMBIENT_LIGHTS.lobby} />
    </group>
  );
}

function LobbyDetails() {
  return (
    <group>
      {/* Pared de fondo con la marca */}
      <mesh position={[0, 3.4, -15]} receiveShadow>
        <boxGeometry args={[30, 7.2, 0.4]} />
        <meshStandardMaterial
          color="#0b1524"
          roughness={0.7}
          metalness={0.25}
          emissive="#07131f"
          emissiveIntensity={0.65}
        />
      </mesh>

      <mesh position={[0, 3.4, -14.78]}>
        <planeGeometry args={[29.2, 6.8]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.06} />
      </mesh>

      <mesh position={[0, 4.1, -14.72]}>
        <boxGeometry args={[9, 2.4, 0.08]} />
        <meshStandardMaterial color="#04110d" emissive="#10b981" emissiveIntensity={0.1} />
      </mesh>

      <Html
        transform
        position={[0, 4.1, -14.6]}
        rotation={[0, 0, 0]}
        style={{ pointerEvents: 'none', textAlign: 'center', transform: 'translateX(-50%)' }}
      >
        <div
          style={{
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: '1.5rem',
            fontWeight: 700,
            color: '#34d399',
            letterSpacing: '0.18em',
            textShadow: '0 0 18px rgba(16,185,129,.8)',
          }}
        >
          ORYON
        </div>
        <div
          style={{
            fontFamily: 'system-ui, sans-serif',
            fontSize: '0.52rem',
            color: '#8b9bb4',
            letterSpacing: '0.32em',
            textTransform: 'uppercase',
            marginTop: 2,
          }}
        >
          Software Company
        </div>
      </Html>

      {/* Alfombra luminosa */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[5.1, 5.32, 72]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.34} side={THREE.DoubleSide} />
      </mesh>

      {/* Recepción a la izquierda */}
      <group position={[-10, 0, -3]}>
        <mesh castShadow receiveShadow position={[0, 0.55, 0]}>
          <boxGeometry args={[4.4, 1.1, 1.1]} />
          <meshStandardMaterial
            color="#16243a"
            roughness={0.45}
            metalness={0.5}
            emissive="#0a241c"
            emissiveIntensity={0.35}
          />
        </mesh>
        <mesh position={[0, 1.12, 0]}>
          <boxGeometry args={[4.5, 0.06, 1.2]} />
          <meshBasicMaterial color="#34d399" transparent opacity={0.55} />
        </mesh>
        <mesh position={[0, 1.9, -0.1]}>
          <boxGeometry args={[2.6, 1.1, 0.06]} />
          <meshStandardMaterial color="#04110d" emissive="#10b981" emissiveIntensity={0.35} />
        </mesh>
      </group>

      {/* Sofás */}
      {([
        [-11, 5.5],
        [11, 5.5],
      ] as Array<[number, number]>).map(([x, z], index) => (
        <group key={index} position={[x, 0, z]}>
          <mesh castShadow receiveShadow position={[0, 0.4, 0]}>
            <boxGeometry args={[3.2, 0.7, 1.2]} />
            <meshStandardMaterial color="#152238" roughness={0.8} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.85, -0.48]}>
            <boxGeometry args={[3.2, 0.9, 0.25]} />
            <meshStandardMaterial color="#1b2c47" roughness={0.8} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.79, 0]}>
            <boxGeometry args={[3, 0.08, 1.1]} />
            <meshBasicMaterial color="#10b981" transparent opacity={0.22} />
          </mesh>
        </group>
      ))}

      {/* Plantas */}
      {([
        [-14, -11],
        [14, -11],
        [14, 2],
        [-14, 2],
      ] as Array<[number, number]>).map(([x, z], index) => (
        <group key={index} position={[x, 0, z]}>
          <mesh castShadow position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.42, 0.52, 0.7, 10]} />
            <meshStandardMaterial color="#152238" roughness={0.8} metalness={0.2} />
          </mesh>
          <mesh castShadow position={[0, 1.15, 0]}>
            <sphereGeometry args={[0.75, 12, 10]} />
            <meshStandardMaterial
              color="#0f5132"
              roughness={0.9}
              emissive="#10b981"
              emissiveIntensity={0.18}
            />
          </mesh>
        </group>
      ))}

      {/* Barras de luz de techo retiradas: la pared y el anillo ya dan ambiente. */}

      <pointLight position={[0, 6, -10]} color="#10b981" intensity={1.6} distance={30} decay={0} />
    </group>
  );
}