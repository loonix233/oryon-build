'use client';

import { Canvas } from '@react-three/fiber';
import { useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { useOffice3DStore, ROOMS, RoomId } from '@/stores/office3d';
import { usePlayerControls, useRoomTransitions } from '@/hooks/usePlayerControls';
import { LobbyRoom } from './rooms/LobbyRoom';
import { TradingFloorRoom } from './rooms/TradingFloorRoom';
import { StrategyLabRoom } from './rooms/StrategyLabRoom';
import { BuilderStudioRoom } from './rooms/BuilderStudioRoom';
import { MeetingRoom } from './rooms/MeetingRoom';
import { AiAssistantRoom } from './rooms/AiAssistantRoom';
import { RooftopRoom } from './rooms/RooftopRoom';
import { Minimap } from './Minimap';
import { Crosshair } from './Crosshair';
import { Hotbar } from './Hotbar';
import { useRef, useEffect, useState } from 'react';

export function VirtualOffice3D() {
  const {
    currentRoom,
    showMinimap,
    showUI,
    playerPosition,
    isPointerLocked,
    avatar,
  } = useOffice3DStore();

  const cameraRef = useRef<THREE.Camera | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const debug = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');
  const showDebug = debug && showUI;

  useEffect(() => {
    // Breve margen para que el canvas tome tamaño antes del primer frame.
    const timer = setTimeout(() => setIsLoaded(true), 250);
    return () => clearTimeout(timer);
  }, []);

  if (!isLoaded) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: '#0a0f1a',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: 'clamp(2rem, 6vw, 4rem)',
          fontWeight: '700',
          background: 'linear-gradient(135deg, #10b981, #34d399, #10b981)',
          backgroundClip: 'text',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
        }}>
          ORYON
        </div>
        <div style={{
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '1rem',
          color: '#64748b',
          letterSpacing: '0.3em',
          textTransform: 'uppercase',
        }}>
          Virtual Software Company
        </div>
        <div style={{
          width: 200,
          height: 3,
          background: 'rgba(16, 185, 129, 0.2)',
          borderRadius: 2,
          overflow: 'hidden',
        }}>
          <div style={{
            width: '100%',
            height: '100%',
            background: 'linear-gradient(90deg, #10b981, #34d399)',
            animation: 'load 1s ease-in-out infinite',
          }} />
        </div>
        <style>{`
          @keyframes load {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(100%); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        zIndex: 0,
        isolation: 'isolate',
      }}
    >
      <Canvas
        ref={canvasRef}
        camera={{
          position: [0, 1.6, 9],
          fov: 75,
          near: 0.1,
          far: 200,
        }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
        }}
        shadows
        onCreated={({ camera, gl }) => {
          cameraRef.current = camera;
          // Configure shadow quality
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}
        style={{ touchAction: 'none', outline: 'none' }}
      >
        <color attach="background" args={['#0a0f1a']} />
        <fog attach="fog" args={['#0a0f1a', 40, 150]} />

        {/* Controles dentro del Canvas: useFrame solo funciona aquí. */}
        <PlayerController />

        {/* Lighting Setup */}
        <ambientLight intensity={0.75} color="#ffffff" />
        <hemisphereLight groundColor="#0a1628" color="#25406b" intensity={0.65} />

        {/* Main directional light (sun/moon) */}
        <directionalLight
          position={[80, 120, 60]}
          intensity={2}
          color="#fff8e7"
          castShadow
          shadow-mapSize-width={4096}
          shadow-mapSize-height={4096}
          shadow-camera-near={1}
          shadow-camera-far={300}
          shadow-camera-left={-80}
          shadow-camera-right={80}
          shadow-camera-top={80}
          shadow-camera-bottom={-80}
          shadow-bias={-0.0005}
          shadow-normalBias={0.1}
        />

        {/* Fill lights for each room area */}
        <FillLights />

        {/* Main scene: solo la sala activa. Evita ver etiquetas y salas vecinas
            superpuestas y mantiene el encuadre limpio. */}
        <group>
          {currentRoom === 'lobby' && <LobbyRoom />}
          {currentRoom === 'trading-floor' && <TradingFloorRoom />}
          {currentRoom === 'strategy-lab' && <StrategyLabRoom />}
          {currentRoom === 'builder-studio' && <BuilderStudioRoom />}
          {currentRoom === 'meeting-room' && <MeetingRoom />}
          {currentRoom === 'ai-assistant' && <AiAssistantRoom />}
          {currentRoom === 'rooftop' && <RooftopRoom />}
        </group>
        <ContactShadows opacity={0.1} scale={100} blur={2} far={50} />

        {/* Player collision helper (invisible) */}
        <PlayerCollider position={playerPosition} />
      </Canvas>

      {/* 2D UI Overlays */}
      {showUI && (
        <>
          <Crosshair />
          <Hotbar currentRoom={currentRoom} />
        </>
      )}

      {showMinimap && (
        <Minimap currentRoom={currentRoom} playerPosition={playerPosition} />
      )}

      {/* Debug info */}
      {showDebug && (
        <DebugInfo
          currentRoom={currentRoom}
          playerPosition={playerPosition}
          isPointerLocked={isPointerLocked}
          avatar={avatar}
        />
      )}
    </div>
  );
}

function PlayerController() {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const domElement = useThree((state) => state.gl.domElement);
  const playerPosition = useOffice3DStore((state) => state.playerPosition);
  const playerRotation = useOffice3DStore((state) => state.playerRotation);
  usePlayerControls({ camera, domElement, enabled: true });
  useRoomTransitions();

  // Mantén la cámara sincronizada con los teletransportes aunque el puntero
  // esté libre (antes solo se aplicaba al moverse con pointer lock).
  useEffect(() => {
    camera.position.set(playerPosition[0], playerPosition[1], playerPosition[2]);
    camera.rotation.set(playerRotation[0], playerRotation[1], 0, 'YXZ');
  }, [camera, playerPosition, playerRotation]);

  return null;
}

function FillLights() {
  // Additional fill lights for better room illumination
  const lights = [
    // Lobby area
    { position: [0, 15, 0] as [number, number, number], color: '#10b981', intensity: 5, distance: 30 },
    // Trading floor
    { position: [-20, 15, 0] as [number, number, number], color: '#ef4444', intensity: 4, distance: 25 },
    // Strategy lab
    { position: [20, 15, 0] as [number, number, number], color: '#8b5cf6', intensity: 4, distance: 25 },
    // Builder studio
    { position: [0, 15, -20] as [number, number, number], color: '#f59e0b', intensity: 4, distance: 25 },
    // Meeting room
    { position: [0, 15, 20] as [number, number, number], color: '#06b6d4', intensity: 4, distance: 25 },
    // AI assistant
    { position: [-20, 15, -20] as [number, number, number], color: '#ec4899', intensity: 4, distance: 25 },
    // Rooftop
    { position: [0, 25, 0] as [number, number, number], color: '#22c55e', intensity: 3, distance: 40 },
  ];

  return (
    <group>
      {lights.map((light, i) => (
        <pointLight
          key={i}
          position={light.position}
          color={light.color}
          intensity={light.intensity * 0.35}
          distance={55}
          decay={0}
        />
      ))}
    </group>
  );
}

function PlayerCollider({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Invisible collision capsule */}
      <mesh visible={false}>
        <capsuleGeometry args={[0.4, 1.6, 4, 8]} />
        <meshStandardMaterial />
      </mesh>
    </group>
  );
}

function DebugInfo({
  currentRoom,
  playerPosition,
  isPointerLocked,
  avatar,
}: {
  currentRoom: RoomId;
  playerPosition: [number, number, number];
  isPointerLocked: boolean;
  avatar: { name: string; color: string };
}) {
  return (
    <div
      style={{
        position: 'fixed',
        top: 58,
        left: 20,
        zIndex: 100,
        padding: '12px 16px',
        background: 'rgba(10, 15, 26, 0.95)',
        border: '1px solid rgba(34, 197, 94, 0.3)',
        borderRadius: '8px',
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: '10px',
        color: '#94a3b8',
        lineHeight: 1.8,
        minWidth: 200,
        pointerEvents: 'none',
      }}
    >
      <div style={{
        color: '#22c55e',
        fontWeight: '700',
        marginBottom: '8px',
        textTransform: 'uppercase',
        letterSpacing: '0.1em',
      }}>
        DEBUG INFO
      </div>
      <div>Room: <span style={{ color: '#fff' }}>{ROOMS[currentRoom]?.name || currentRoom}</span></div>
      <div>Pos: <span style={{ color: '#fff' }}>{playerPosition.map(v => v.toFixed(1)).join(', ')}</span></div>
      <div>Pointer: <span style={{ color: isPointerLocked ? '#22c55e' : '#ef4444' }}>{isPointerLocked ? 'LOCKED' : 'FREE'}</span></div>
      <div>Avatar: <span style={{ color: avatar.color }}>{avatar.name}</span></div>
      <div style={{ marginTop: '8px', color: '#475569', fontSize: '9px' }}>
        WASD - Move | Mouse - Look | Click - Lock<br/>
        L/T/S/B/M/A/R - Teleport | Tab - UI | M - Map
      </div>
    </div>
  );
}