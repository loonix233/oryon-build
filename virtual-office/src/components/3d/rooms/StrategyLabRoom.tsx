'use client';

import { Html } from '@react-three/drei';
import { useOffice3DStore, ROOMS } from '@/stores/office3d';
import { InteractiveScreen } from '../InteractiveScreen';
import { useRef } from 'react';
import * as THREE from 'three';
import { extend, useFrame } from '@react-three/fiber';
import { shaderMaterial } from '@react-three/drei';
import { EmployeeNPCs } from '../npcs/EmployeeNPC';

interface StrategyLabRoomProps {
  isActive?: boolean;
}

export function StrategyLabRoom({ isActive = true }: StrategyLabRoomProps) {
  const roomInfo = ROOMS['strategy-lab'];
  const { currentRoom } = useOffice3DStore();
  const isCurrentRoom = currentRoom === 'strategy-lab';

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
          color="#8b5cf6"
          transparent
          opacity={0.04}
          wireframe
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Main Strategy Wall */}
      <StrategyWallScreen />

      {/* Backtesting stations */}
      <BacktestStations />

      {/* Research area */}
      <ResearchArea />

      <EmployeeNPCs roomId="strategy-lab" />

      {/* Portal doors */}
      <RoomPortals currentRoom="strategy-lab" />

      {/* Decorative elements */}
      <StrategyLabColumns />
      <FloatingParticles color="#8b5cf6" count={35} radius={18} height={6} />
      <AmbientLights color="#8b5cf6" positions={[
        [15, 4, 10] as [number, number, number],
        [-15, 4, 10] as [number, number, number],
        [15, 4, -10] as [number, number, number],
        [-15, 4, -10] as [number, number, number],
      ]} />
    </group>
  );
}

function StrategyWallScreen() {
  return (
    <group position={[0, 0, -14]}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 4.5, 0]}
        scale={[20, 8, 0.2]}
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

      <mesh
        position={[0, 8.7, 0.15]}
        scale={[20.2, 0.1, 0.2]}
      >
        <boxGeometry />
        <meshBasicMaterial
          color="#8b5cf6"
          transparent
          opacity={0.8}
        />
      </mesh>

      <InteractiveScreen
        position={[0, 4.5, 0.16]}
        scale={[19.5, 7.5, 1]}
        component="StrategyLab"
        title="Strategy Lab"
      />

      <Html
        transform
        position={[0, 9.3, 0.5]}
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
          color: '#8b5cf6',
          background: 'rgba(10, 15, 26, 0.9)',
          padding: '0.2rem 0.75rem',
          borderRadius: '4px',
          border: '1px solid #8b5cf6',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          textShadow: '0 0 10px #8b5cf6',
        }}>
          STRATEGY LAB — BACKTESTING & AI
        </div>
      </Html>
    </group>
  );
}

function BacktestStations() {
  const stations = [
    { position: [-14, 0, 8] as [number, number, number], rotation: [0, Math.PI / 6, 0] as [number, number, number] },
    { position: [0, 0, 8] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] },
    { position: [14, 0, 8] as [number, number, number], rotation: [0, -Math.PI / 6, 0] as [number, number, number] },
    { position: [-10, 0, -5] as [number, number, number], rotation: [0, Math.PI / 8, 0] as [number, number, number] },
    { position: [10, 0, -5] as [number, number, number], rotation: [0, -Math.PI / 8, 0] as [number, number, number] },
  ];

  return (
    <group>
      {stations.map((station, i) => (
        <BacktestStation key={i} position={station.position} rotation={station.rotation} />
      ))}
    </group>
  );
}

function BacktestStation({
  position,
  rotation,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow receiveShadow position={[0, 0.75, 0]} scale={[2.5, 0.15, 1.2]}>
        <boxGeometry />
        <meshStandardMaterial color="#142033" roughness={0.5} metalness={0.3} />
      </mesh>

      <mesh castShadow receiveShadow position={[-1.1, 0.375, -0.5]} scale={[0.08, 0.75, 0.08]}>
        <cylinderGeometry args={[0.08, 0.08, 0.75, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh castShadow receiveShadow position={[1.1, 0.375, -0.5]} scale={[0.08, 0.75, 0.08]}>
        <cylinderGeometry args={[0.08, 0.08, 0.75, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh castShadow receiveShadow position={[-1.1, 0.375, 0.5]} scale={[0.08, 0.75, 0.08]}>
        <cylinderGeometry args={[0.08, 0.08, 0.75, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh castShadow receiveShadow position={[1.1, 0.375, 0.5]} scale={[0.08, 0.75, 0.08]}>
        <cylinderGeometry args={[0.08, 0.08, 0.75, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>

      <group position={[0, 1.1, -0.2]}>
        <mesh castShadow receiveShadow position={[0, 0.35, 0]} scale={[1, 0.6, 0.05]}>
          <boxGeometry />
          <meshStandardMaterial color="#0a0f1a" roughness={0.1} metalness={0.9} />
        </mesh>
        <mesh position={[0, 0.35, 0.06]} scale={[0.95, 0.55, 0.05]}>
          <planeGeometry />
          <meshBasicMaterial color="#8b5cf6" transparent opacity={0.3} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 0.05, -0.3]} scale={[0.25, 0.1, 0.3]}>
          <boxGeometry />
          <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
        </mesh>
      </group>
    </group>
  );
}

function ResearchArea() {
  return (
    <group position={[0, 0, 10]}>
      {/* Bookshelf / Data wall */}
      <mesh
        castShadow
        receiveShadow
        position={[0, 2.5, -3]}
        scale={[15, 5, 0.3]}
      >
        <boxGeometry />
        <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.3} />
      </mesh>

      {/* Glowing data cubes on shelves */}
      <group position={[0, 1.5, -2.8]}>
        {Array.from({ length: 12 }).map((_, i) => (
          <DataCube
            key={i}
            position={[
              (i % 4 - 1.5) * 2.5,
              Math.floor(i / 4) * 1.5,
              0,
            ]}
          />
        ))}
      </group>

      {/* Whiteboard */}
      <Whiteboard position={[-18, 2, 0]} rotation={[0, -Math.PI / 4, 0]} />
      <Whiteboard position={[18, 2, 0]} rotation={[0, Math.PI / 4, 0]} />
    </group>
  );
}

function DataCube({ position }: { position: [number, number, number] }) {
  const ref = useRef<THREE.Mesh>(null);
  const timeRef = useRef(Math.random() * Math.PI * 2);

  useFrame((state, delta) => {
    timeRef.current += delta * 0.5;
    if (ref.current) {
      ref.current.rotation.y = Math.sin(timeRef.current) * 0.1;
      ref.current.rotation.x = Math.cos(timeRef.current * 0.7) * 0.1;
    }
  });

  const colors = ['#8b5cf6', '#a855f7', '#d946ef', '#ec4899'];
  const color = colors[Math.floor(Math.random() * colors.length)];

  return (
    <mesh
      ref={ref}
      castShadow
      position={position}
      scale={[0.6, 0.8, 0.6]}
    >
      <boxGeometry args={[1, 1, 1, 2, 2, 2]} />
      <meshStandardMaterial
        color={color}
        roughness={0.2}
        metalness={0.8}
        emissive={color}
        emissiveIntensity={0.3}
        transparent
        opacity={0.8}
      />
    </mesh>
  );
}

function Whiteboard({
  position,
  rotation,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 0, 0]}
        scale={[3, 2, 0.1]}
      >
        <boxGeometry />
        <meshStandardMaterial color="#0a0f1a" roughness={0.1} metalness={0.8} />
      </mesh>
      <mesh position={[0, 0, 0.06]} scale={[2.8, 1.8, 0.1]}>
        <planeGeometry />
        <WhiteboardMaterial />
      </mesh>
    </group>
  );
}

function WhiteboardMaterial() {
  const ref = useRef<THREE.Mesh>(null);
  const timeRef = useRef(0);

  useFrame((state, delta) => {
    timeRef.current += delta * 0.3;
    if (ref.current?.material) {
      const mat = ref.current.material as THREE.ShaderMaterial;
      mat.uniforms.uTime.value = timeRef.current;
    }
  });

  return (
    <mesh ref={ref}>
      <planeGeometry />
      <shaderMaterial
        vertexShader={whiteboardVertexShader}
        fragmentShader={whiteboardFragmentShader}
        uniforms={{
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#8b5cf6') },
        }}
        transparent
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

const whiteboardVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const whiteboardFragmentShader = `
  uniform float uTime;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    float grid = step(0.95, fract(uv.x * 20.0)) + step(0.95, fract(uv.y * 20.0));
    float lines = step(0.9, fract(uv.x * 5.0 + uTime * 0.1)) * step(0.5, uv.y);
    vec3 color = mix(vec3(0.02, 0.05, 0.1), uColor * 0.1, grid * 0.5 + lines * 0.3);
    gl_FragColor = vec4(color, 0.8);
  }
`;

function RoomPortals({ currentRoom }: { currentRoom: keyof typeof ROOMS }) {
  const portals = [
    { roomId: 'lobby' as const, position: [0, 0, 15] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] },
    { roomId: 'trading-floor' as const, position: [-20, 0, 0] as [number, number, number], rotation: [0, Math.PI / 2, 0] as [number, number, number] },
    { roomId: 'builder-studio' as const, position: [0, 0, -15] as [number, number, number], rotation: [0, Math.PI, 0] as [number, number, number] },
    { roomId: 'ai-assistant' as const, position: [20, 0, -15] as [number, number, number], rotation: [0, -3 * Math.PI / 4, 0] as [number, number, number] },
  ];

  return (
    <group>
      {portals.map((portal) => {
        const roomInfo = ROOMS[portal.roomId];
        return (
          <PortalDoor
            key={portal.roomId}
            roomInfo={roomInfo}
            position={portal.position}
            rotation={portal.rotation}
          />
        );
      })}
    </group>
  );
}

function PortalDoor({
  roomInfo,
  position,
  rotation,
}: {
  roomInfo: typeof ROOMS[keyof typeof ROOMS];
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 2, 0]}
        scale={[4.2, 4.2, 0.3]}
      >
        <boxGeometry />
        <meshStandardMaterial
          color="#0f172a"
          roughness={0.4}
          metalness={0.6}
          emissive={roomInfo.color}
          emissiveIntensity={0.2}
        />
      </mesh>

      <mesh position={[0, 2, 0]} scale={[4, 4, 0.1]}>
        <planeGeometry />
        <PortalMaterial color={roomInfo.color} />
      </mesh>

      <Html
        transform
        occlude
        position={[0, 5, 0.5]}
        rotation={[0, Math.atan2(-position[0], -position[2]), 0]}
        style={{
          pointerEvents: 'none',
          textAlign: 'center',
          transform: 'translateX(-50%)',
        }}
      >
        <div style={{
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '0.75rem',
          fontWeight: '600',
          color: roomInfo.color,
          background: 'rgba(15, 23, 42, 0.9)',
          padding: '0.25rem 0.75rem',
          borderRadius: '4px',
          border: `1px solid ${roomInfo.color}`,
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          whiteSpace: 'nowrap',
          textShadow: `0 0 10px ${roomInfo.color}`,
        }}>
          {roomInfo.name}
        </div>
      </Html>
    </group>
  );
}

function PortalMaterial({ color }: { color: string }) {
  const ref = useRef<THREE.Mesh>(null);
  const timeRef = useRef(0);

  useFrame((state, delta) => {
    timeRef.current += delta;
    if (ref.current?.material) {
      const mat = ref.current.material as THREE.ShaderMaterial;
      mat.uniforms.uTime.value = timeRef.current;
    }
  });

  return (
    <mesh ref={ref}>
      <planeGeometry />
      <shaderMaterial
        vertexShader={portalVertexShader}
        fragmentShader={portalFragmentShader}
        uniforms={{
          uColor: { value: new THREE.Color(color) },
          uTime: { value: 0 },
        }}
        transparent
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

const portalVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const portalFragmentShader = `
  uniform vec3 uColor;
  uniform float uTime;
  varying vec2 vUv;

  float noise(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    vec2 uv = vUv - 0.5;
    float dist = length(uv * 2.0);
    float rings = sin(dist * 10.0 - uTime * 2.0) * 0.5 + 0.5;
    float noiseVal = noise(vUv * 5.0 + uTime * 0.5);
    float alpha = smoothstep(1.0, 0.0, dist) * (0.3 + rings * 0.4 + noiseVal * 0.2);
    vec3 finalColor = uColor * (1.0 + rings * 0.5);
    gl_FragColor = vec4(finalColor, alpha * 0.6);
  }
`;

function StrategyLabColumns() {
  const positions = [
    [-18, 0, -12], [18, 0, -12], [-18, 0, 12], [18, 0, 12],
    [-18, 0, 0], [18, 0, 0], [0, 0, -12], [0, 0, 12],
  ];

  return (
    <group>
      {positions.map((pos, i) => (
        <Column key={i} position={pos as [number, number, number]} />
      ))}
    </group>
  );
}

function Column({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow receiveShadow position={[0, 2, 0]}>
        <cylinderGeometry args={[0.4, 0.5, 4, 8]} />
        <meshStandardMaterial color="#0f172a" roughness={0.6} metalness={0.3} />
      </mesh>
      <mesh position={[0, 4.2, 0]} scale={[0.8, 0.2, 0.8]}>
        <boxGeometry />
        <meshStandardMaterial color="#0f172a" roughness={0.6} metalness={0.3} />
      </mesh>
    </group>
  );
}

function FloatingParticles({
  color,
  count = 50,
  radius = 20,
  height = 10,
}: {
  color: string;
  count?: number;
  radius?: number;
  height?: number;
}) {
  const particles = useRef<THREE.Points>(null);
  const timeRef = useRef(0);

  useFrame((state, delta) => {
    timeRef.current += delta;
    if (particles.current?.geometry) {
      const positions = particles.current.geometry.attributes.position;
      const originalY = (particles.current.geometry.attributes as any).originalY;

      for (let i = 0; i < count; i++) {
        const y = originalY.array[i] + Math.sin(timeRef.current * 0.5 + i) * 0.3;
        positions.setY(i, y);
      }
      positions.needsUpdate = true;
    }
  });

  const positions = new Float32Array(count * 3);
  const originalY = new Float32Array(count);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * radius;
    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = Math.random() * height;
    positions[i * 3 + 2] = Math.sin(angle) * r;
    originalY[i] = positions[i * 3 + 1];
    sizes[i] = Math.random() * 0.15 + 0.05;
    alphas[i] = Math.random() * 0.5 + 0.2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));
  (geometry.attributes as any).originalY = new THREE.BufferAttribute(originalY, 1);

  return (
    <points ref={particles} geometry={geometry}>
      <shaderMaterial
        vertexShader={particleVertexShader}
        fragmentShader={particleFragmentShader}
        uniforms={{
          uColor: { value: new THREE.Color(color) },
          uTime: { value: 0 },
          uPixelRatio: { value: typeof window !== 'undefined' ? window.devicePixelRatio : 1 },
        }}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

const particleVertexShader = `
  attribute float size;
  attribute float alpha;
  varying float vAlpha;
  uniform float uPixelRatio;
  void main() {
    vAlpha = alpha;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * uPixelRatio * (300.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const particleFragmentShader = `
  uniform vec3 uColor;
  uniform float uTime;
  varying float vAlpha;
  void main() {
    float dist = length(gl_PointCoord - 0.5);
    if (dist > 0.5) discard;
    float alpha = (1.0 - dist * 2.0) * vAlpha;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

function AmbientLights({
  color,
  positions,
}: {
  color: string;
  positions: [number, number, number][];
}) {
  return (
    <group>
      {positions.map((pos, i) => (
        <pointLight
          key={i}
          position={pos}
          color={color}
          intensity={2}
          distance={15}
          decay={2}
        />
      ))}
    </group>
  );
}