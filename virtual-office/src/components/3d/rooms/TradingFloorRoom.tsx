'use client';

import { Html } from '@react-three/drei';
import { useOffice3DStore, ROOMS } from '@/stores/office3d';
import { InteractiveScreen } from '../InteractiveScreen';
import { FloatingParticles, DecorativeColumns, AmbientLights, RoomPortals, ROOM_PORTALS, ROOM_AMBIENT_LIGHTS } from '../shared';
import { EmployeeNPCs } from '../npcs/EmployeeNPC';
import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface TradingFloorRoomProps {
  isActive?: boolean;
}

export function TradingFloorRoom({ isActive = true }: TradingFloorRoomProps) {
  const roomInfo = ROOMS['trading-floor'];
  const { currentRoom } = useOffice3DStore();
  const isCurrentRoom = currentRoom === 'trading-floor';

  return (
    <group position={roomInfo.position} rotation={roomInfo.rotation}>
      {/* Floor */}
      <mesh
        receiveShadow
        position={[0, -0.01, 0]}
        scale={[40, 1, 30]}
      >
        <boxGeometry />
        <meshStandardMaterial
          color="#0d1422"
          roughness={0.8}
          metalness={0.2}
        />
      </mesh>

      {/* Floor grid */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.01, 0]}
        scale={[40, 30, 1]}
      >
        <planeGeometry args={[40, 30, 40, 30]} />
        <meshBasicMaterial
          color="#ef4444"
          transparent
          opacity={0.04}
          wireframe
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Main Trading Wall - Large Screen Wall */}
      <TradingWallScreen />

      {/* Side screens with additional data */}
      <SideScreens />

      {/* Trading desks */}
      <TradingDesks />

      {/* Empleados-IA de la mesa quant */}
      <EmployeeNPCs roomId="trading-floor" />

      {/* Portal doors */}
      <RoomPortals currentRoom="trading-floor" portals={ROOM_PORTALS['trading-floor']} />

      {/* Decorative elements */}
      <DecorativeColumns roomId="trading-floor" />
      <FloatingParticles color="#ef4444" count={40} radius={18} height={6} />
      <AmbientLights color="#ef4444" positions={ROOM_AMBIENT_LIGHTS['trading-floor']} />
    </group>
  );
}

function TradingWallScreen() {
  return (
    <group position={[0, 0, -14]}>
      {/* Screen frame */}
      <mesh
        castShadow
        receiveShadow
        position={[0, 4.5, 0]}
        scale={[22, 9, 0.2]}
      >
        <boxGeometry />
        <meshStandardMaterial
          color="#0a0f1a"
          roughness={0.2}
          metalness={0.8}
          emissive="#1a1a2e"
          emissiveIntensity={0.3}
        />
      </mesh>

      {/* LED strip at top */}
      <mesh
        position={[0, 9.2, 0.15]}
        scale={[22.2, 0.1, 0.2]}
      >
        <boxGeometry />
        <meshBasicMaterial
          color="#ef4444"
          transparent
          opacity={0.8}
        />
      </mesh>

      {/* Main Dashboard Screen - Interactive */}
      <InteractiveScreen
        position={[0, 4.5, 0.16]}
        scale={[21.5, 8.5, 1]}
        component="DashboardClient"
        title="Trading Dashboard"
      />

      {/* Screen label */}
      <Html
        transform
        position={[0, 9.8, 0.5]}
        rotation={[0, 0, 0]}
        style={{
          pointerEvents: 'none',
          textAlign: 'center',
          transform: 'translateX(-50%)',
        }}
      >
        <div style={{
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '0.7rem',
          fontWeight: '600',
          color: '#ef4444',
          background: 'rgba(10, 15, 26, 0.9)',
          padding: '0.2rem 0.75rem',
          borderRadius: '4px',
          border: '1px solid #ef4444',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          textShadow: '0 0 10px #ef4444',
        }}>
          LIVE TRADING DASHBOARD
        </div>
      </Html>
    </group>
  );
}

function SideScreens() {
  const screens = [
    { position: [-18, 3.5, -5] as [number, number, number], rotation: [0, -Math.PI / 4, 0] as [number, number, number], title: 'WATCHLIST', component: 'Watchlist' },
    { position: [18, 3.5, -5] as [number, number, number], rotation: [0, Math.PI / 4, 0] as [number, number, number], title: 'RISK METRICS', component: 'RiskMetrics' },
    { position: [-18, 3.5, 8] as [number, number, number], rotation: [0, -Math.PI / 4, 0] as [number, number, number], title: 'P&L SUMMARY', component: 'PnLSummary' },
    { position: [18, 3.5, 8] as [number, number, number], rotation: [0, Math.PI / 4, 0] as [number, number, number], title: 'POSITIONS', component: 'PositionsTable' },
  ];

  return (
    <group>
      {screens.map((screen, i) => (
        <SideScreen
          key={i}
          position={screen.position}
          rotation={screen.rotation}
          title={screen.title}
          component={screen.component}
        />
      ))}
    </group>
  );
}

function SideScreen({
  position,
  rotation,
  title,
  component,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  title: string;
  component: string;
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 0, 0]}
        scale={[6, 4.5, 0.15]}
      >
        <boxGeometry />
        <meshStandardMaterial
          color="#0a0f1a"
          roughness={0.2}
          metalness={0.8}
          emissive="#1a1a2e"
          emissiveIntensity={0.2}
        />
      </mesh>

      <InteractiveScreen
        position={[0, 0, 0.1]}
        scale={[5.8, 4.2, 1]}
        component={component}
        title={title}
      />

      <Html
        transform
        position={[0, 2.6, 0.3]}
        rotation={[0, 0, 0]}
        style={{
          pointerEvents: 'none',
          textAlign: 'center',
          transform: 'translateX(-50%)',
        }}
      >
        <div style={{
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '0.55rem',
          fontWeight: '600',
          color: '#ef4444',
          background: 'rgba(10, 15, 26, 0.9)',
          padding: '0.15rem 0.5rem',
          borderRadius: '3px',
          border: '1px solid #ef4444',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          textShadow: '0 0 8px #ef4444',
        }}>
          {title}
        </div>
      </Html>
    </group>
  );
}

function TradingDesks() {
  const desks = [
    { position: [-12, 0, 5] as [number, number, number], rotation: [0, Math.PI / 6, 0] as [number, number, number] },
    { position: [0, 0, 5] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] },
    { position: [12, 0, 5] as [number, number, number], rotation: [0, -Math.PI / 6, 0] as [number, number, number] },
    { position: [-8, 0, -2] as [number, number, number], rotation: [0, Math.PI / 8, 0] as [number, number, number] },
    { position: [8, 0, -2] as [number, number, number], rotation: [0, -Math.PI / 8, 0] as [number, number, number] },
  ];

  return (
    <group>
      {desks.map((desk, i) => (
        <TradingDesk key={i} position={desk.position} rotation={desk.rotation} />
      ))}
    </group>
  );
}

function TradingDesk({
  position,
  rotation,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      {/* Desk surface */}
      <mesh castShadow receiveShadow position={[0, 0.75, 0]} scale={[3, 0.15, 1.5]}>
        <boxGeometry />
        <meshStandardMaterial color="#142033" roughness={0.5} metalness={0.3} />
      </mesh>

      {/* Desk legs */}
      <mesh castShadow receiveShadow position={[-1.3, 0.375, -0.6]} scale={[0.08, 0.75, 0.08]}>
        <cylinderGeometry args={[0.08, 0.08, 0.75, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh castShadow receiveShadow position={[1.3, 0.375, -0.6]} scale={[0.08, 0.75, 0.08]}>
        <cylinderGeometry args={[0.08, 0.08, 0.75, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh castShadow receiveShadow position={[-1.3, 0.375, 0.6]} scale={[0.08, 0.75, 0.08]}>
        <cylinderGeometry args={[0.08, 0.08, 0.75, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh castShadow receiveShadow position={[1.3, 0.375, 0.6]} scale={[0.08, 0.75, 0.08]}>
        <cylinderGeometry args={[0.08, 0.08, 0.75, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>

      {/* Monitor on desk */}
      <group position={[0, 1.1, -0.3]}>
        <mesh castShadow receiveShadow position={[0, 0.4, 0]} scale={[1.2, 0.7, 0.05]}>
          <boxGeometry />
          <meshStandardMaterial color="#0a0f1a" roughness={0.1} metalness={0.9} />
        </mesh>
        <mesh position={[0, 0.4, 0.06]} scale={[1.15, 0.65, 0.05]}>
          <planeGeometry />
          <meshBasicMaterial color="#10b981" transparent opacity={0.3} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 0.05, -0.3]} scale={[0.3, 0.1, 0.4]}>
          <boxGeometry />
          <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
        </mesh>
      </group>

      {/* Keyboard */}
      <mesh position={[0, 0.82, 0.4]} scale={[1.2, 0.03, 0.5]}>
        <boxGeometry />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.3} />
      </mesh>
    </group>
  );
}