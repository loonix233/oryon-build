'use client';

import { Canvas } from '@react-three/fiber';
import { Environment, Stage, ContactShadows, Html, Effects } from '@react-three/drei';
import * as THREE from 'three';
import { useOffice3DStore, ROOMS, RoomId } from '@/stores/office3d';
import { usePlayerControls, useRoomTransitions } from '@/hooks/usePlayerControls';
import { TradingFloorRoom } from './rooms/TradingFloorRoom';
import { StrategyLabRoom } from './rooms/StrategyLabRoom';
import { BuilderStudioRoom } from './rooms/BuilderStudioRoom';
import { MeetingRoom } from './rooms/MeetingRoom';
import { AiAssistantRoom } from './rooms/AiAssistantRoom';
import { LobbyRoom } from './rooms/LobbyRoom';
import { RooftopRoom } from './rooms/RooftopRoom';
import { Minimap } from './Minimap';
import { RoomTransitionIndicator } from './RoomTransitionIndicator';
import { Crosshair } from './Crosshair';
import { Hotbar } from './Hotbar';

export function VirtualOffice3D() {
  const { currentRoom, showMinimap, showUI, playerPosition, isPointerLocked } = useOffice3DStore();
  const cameraRef = useRef<THREE.Camera | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  usePlayerControls({
    camera: cameraRef.current as THREE.PerspectiveCamera,
    domElement: canvasRef.current!,
    enabled: true,
  });

  useRoomTransitions();

  return (
    <Canvas
      ref={canvasRef}
      camera={{ position: [0, 1.6, 0], fov: 75, near: 0.1, far: 200 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      shadows
      onCreated={({ camera }) => { cameraRef.current = camera as THREE.PerspectiveCamera; }}
      style={{ touchAction: 'none' }}
    >
      <color attach="background" args={['#0a0f1a']} />
      <fog attach="fog" args={['#0a0f1a', 30, 120]} />

      {/* Lighting */}
      <ambientLight intensity={0.4} color="#ffffff" />
      <directionalLight
        position={[50, 100, 50]}
        intensity={1.5}
        color="#fff8e7"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={200}
        shadow-camera-left={-60}
        shadow-camera-right={60}
        shadow-camera-top={60}
        shadow-camera-bottom={-60}
        shadow-bias={-0.001}
      />
      <hemisphereLight groundColor="#1a1a2e" color="#4a5568" intensity={0.3} />

      {/* Global Environment */}
      <Environment
        preset="warehouse"
        background={false}
        ground={false}
      >
        <Stage>
          <ContactShadows opacity={0.15} scale={50} blur={2} />
          <LobbyRoom />
          <TradingFloorRoom />
          <StrategyLabRoom />
          <BuilderStudioRoom />
          <MeetingRoom />
          <AiAssistantRoom />
          <RooftopRoom />
        </Stage>
      </Environment>

      {/* Rooms rendered individually for better control */}
      <RoomManager currentRoom={currentRoom} />

      {/* Player indicator / collision helpers */}
      <PlayerCollider position={playerPosition} />

      {/* UI Overlays */}
      {showMinimap && <Minimap currentRoom={currentRoom} playerPosition={playerPosition} />}
      {showUI && <Hotbar currentRoom={currentRoom} />}
      {showUI && <Crosshair />}
      {showUI && <RoomTransitionIndicator currentRoom={currentRoom} playerPosition={playerPosition} />}

      {/* Post-processing */}
      <Effects />
    </Canvas>
  );
}

import { useRef } from 'react';

function RoomManager({ currentRoom }: { currentRoom: RoomId }) {
  // Only render the current room + adjacent rooms for performance
  // In a more advanced version, we'd use frustum culling
  return (
    <>
      <LobbyRoom isActive={currentRoom === 'lobby'} />
      <TradingFloorRoom isActive={currentRoom === 'trading-floor'} />
      <StrategyLabRoom isActive={currentRoom === 'strategy-lab'} />
      <BuilderStudioRoom isActive={currentRoom === 'builder-studio'} />
      <MeetingRoom isActive={currentRoom === 'meeting-room'} />
      <AiAssistantRoom isActive={currentRoom === 'ai-assistant'} />
      <RooftopRoom isActive={currentRoom === 'rooftop'} />
    </>
  );
}

function PlayerCollider({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh visible={false} castShadow receiveShadow>
        <cylinderGeometry args={[0.5, 0.5, 1.8, 8]} />
        <meshStandardMaterial color="#10b981" wireframe opacity={0.3} transparent />
      </mesh>
    </group>
  );
}