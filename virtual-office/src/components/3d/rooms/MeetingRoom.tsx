'use client';

import { Html } from '@react-three/drei';
import { useOffice3DStore, ROOMS } from '@/stores/office3d';
import { InteractiveScreen } from '../InteractiveScreen';
import { useRef } from 'react';
import * as THREE from 'three';
import { extend, useFrame } from '@react-three/fiber';
import { shaderMaterial } from '@react-three/drei';
import { EmployeeNPCs } from '../npcs/EmployeeNPC';

interface MeetingRoomProps {
  isActive?: boolean;
}

export function MeetingRoom({ isActive = true }: MeetingRoomProps) {
  const roomInfo = ROOMS['meeting-room'];
  const { currentRoom } = useOffice3DStore();
  const isCurrentRoom = currentRoom === 'meeting-room';

  return (
    <group position={roomInfo.position} rotation={roomInfo.rotation}>
      {/* Floor */}
      <mesh
        receiveShadow
        position={[0, -0.01, 0]}
        scale={[30, 1, 30]}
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
        scale={[30, 30, 1]}
      >
        <planeGeometry args={[30, 30, 30, 30]} />
        <meshBasicMaterial
          color="#06b6d4"
          transparent
          opacity={0.04}
          wireframe
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Conference table */}
      <ConferenceTable />

      {/* Presentation screen */}
      <PresentationScreen />

      {/* Side screens for attendees */}
      <AttendeeScreens />

      {/* Whiteboards */}
      <Whiteboards />

      <EmployeeNPCs roomId="meeting-room" />

      {/* Portal doors */}
      <RoomPortals currentRoom="meeting-room" />

      {/* Decorative elements */}
      <MeetingRoomColumns />
      <FloatingParticles color="#06b6d4" count={25} radius={14} height={5} />
      <AmbientLights color="#06b6d4" positions={[
        [10, 4, 10],
        [-10, 4, 10],
        [10, 4, -10],
        [-10, 4, -10],
      ]} />
    </group>
  );
}

function ConferenceTable() {
  return (
    <group position={[0, 0, 0]}>
      {/* Table top */}
      <mesh
        castShadow
        receiveShadow
        position={[0, 0.8, 0]}
        scale={[12, 0.1, 4]}
      >
        <boxGeometry />
        <meshStandardMaterial
          color="#0f172a"
          roughness={0.3}
          metalness={0.5}
        />
      </mesh>

      {/* Table edge glow */}
      <mesh
        position={[0, 0.86, 0]}
        scale={[12.2, 0.02, 4.2]}
      >
        <boxGeometry />
        <meshBasicMaterial
          color="#06b6d4"
          transparent
          opacity={0.3}
        />
      </mesh>

      {/* Table legs */}
      <mesh castShadow receiveShadow position={[-5.5, 0.4, -1.8]} scale={[0.15, 0.8, 0.15]}>
        <cylinderGeometry args={[0.15, 0.15, 0.8, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh castShadow receiveShadow position={[5.5, 0.4, -1.8]} scale={[0.15, 0.8, 0.15]}>
        <cylinderGeometry args={[0.15, 0.15, 0.8, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh castShadow receiveShadow position={[-5.5, 0.4, 1.8]} scale={[0.15, 0.8, 0.15]}>
        <cylinderGeometry args={[0.15, 0.15, 0.8, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh castShadow receiveShadow position={[5.5, 0.4, 1.8]} scale={[0.15, 0.8, 0.15]}>
        <cylinderGeometry args={[0.15, 0.15, 0.8, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>

      {/* Center piece - holographic display */}
      <HolographicCenter />
    </group>
  );
}

function HolographicCenter() {
  const ref = useRef<THREE.Mesh>(null);
  const timeRef = useRef(0);

  useFrame((state, delta) => {
    timeRef.current += delta;
    if (ref.current) {
      ref.current.rotation.y = timeRef.current * 0.2;
      ref.current.scale.setScalar(1 + Math.sin(timeRef.current * 2) * 0.1);
    }
  });

  return (
    <group position={[0, 1.2, 0]}>
      <mesh
        ref={ref}
        position={[0, 0, 0]}
        scale={[1.5, 1.5, 1.5]}
      >
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial
          color="#06b6d4"
          transparent
          opacity={0.2}
          wireframe
        />
      </mesh>
      <mesh
        position={[0, 0, 0]}
        scale={[1.2, 1.2, 1.2]}
      >
        <octahedronGeometry args={[1, 1]} />
        <meshBasicMaterial
          color="#06b6d4"
          transparent
          opacity={0.15}
          wireframe
        />
      </mesh>
      <pointLight position={[0, 0, 0]} color="#06b6d4" intensity={1} distance={5} decay={2} />
    </group>
  );
}

function PresentationScreen() {
  return (
    <group position={[0, 0, -13]}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 4, 0]}
        scale={[14, 7, 0.2]}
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
        position={[0, 7.7, 0.15]}
        scale={[14.2, 0.1, 0.2]}
      >
        <boxGeometry />
        <meshBasicMaterial
          color="#06b6d4"
          transparent
          opacity={0.8}
        />
      </mesh>

      <InteractiveScreen
        position={[0, 4, 0.16]}
        scale={[13.5, 6.5, 1]}
        component="MeetingScreen"
        title="Presentation"
      />

      <Html
        transform
        position={[0, 8.3, 0.5]}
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
          color: '#06b6d4',
          background: 'rgba(10, 15, 26, 0.9)',
          padding: '0.2rem 0.75rem',
          borderRadius: '4px',
          border: '1px solid #06b6d4',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          textShadow: '0 0 10px #06b6d4',
        }}>
          PRESENTATION SCREEN
        </div>
      </Html>
    </group>
  );
}

function AttendeeScreens() {
  const screens = [
    { position: [-13, 2, -8] as [number, number, number], rotation: [0, -Math.PI / 6, 0] as [number, number, number], title: 'ATTENDEE 1' },
    { position: [13, 2, -8] as [number, number, number], rotation: [0, Math.PI / 6, 0] as [number, number, number], title: 'ATTENDEE 2' },
    { position: [-13, 2, 8] as [number, number, number], rotation: [0, -Math.PI / 6, 0] as [number, number, number], title: 'ATTENDEE 3' },
    { position: [13, 2, 8] as [number, number, number], rotation: [0, Math.PI / 6, 0] as [number, number, number], title: 'ATTENDEE 4' },
  ];

  return (
    <group>
      {screens.map((screen, i) => (
        <AttendeeScreen
          key={i}
          position={screen.position}
          rotation={screen.rotation}
          title={screen.title}
        />
      ))}
    </group>
  );
}

function AttendeeScreen({
  position,
  rotation,
  title,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  title: string;
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 0, 0]}
        scale={[4, 3, 0.1]}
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
        position={[0, 0, 0.08]}
        scale={[3.8, 2.8, 1]}
        component="AttendeeView"
        title={title}
      />

      <Html
        transform
        position={[0, 1.8, 0.2]}
        rotation={[0, 0, 0]}
        style={{
          pointerEvents: 'none',
          textAlign: 'center',
          transform: 'translateX(-50%)',
        }}
      >
        <div style={{
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '0.5rem',
          fontWeight: '600',
          color: '#06b6d4',
          background: 'rgba(10, 15, 26, 0.9)',
          padding: '0.1rem 0.4rem',
          borderRadius: '3px',
          border: '1px solid #06b6d4',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          textShadow: '0 0 8px #06b6d4',
        }}>
          {title}
        </div>
      </Html>
    </group>
  );
}

function Whiteboards() {
  const boards = [
    { position: [-14, 2, 0] as [number, number, number], rotation: [0, -Math.PI / 2, 0] as [number, number, number] },
    { position: [14, 2, 0] as [number, number, number], rotation: [0, Math.PI / 2, 0] as [number, number, number] },
  ];

  return (
    <group>
      {boards.map((board, i) => (
        <Whiteboard key={i} position={board.position} rotation={board.rotation} />
      ))}
    </group>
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
        scale={[4, 3, 0.1]}
      >
        <boxGeometry />
        <meshStandardMaterial color="#0a0f1a" roughness={0.1} metalness={0.8} />
      </mesh>
      <mesh position={[0, 0, 0.06]} scale={[3.8, 2.8, 0.1]}>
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
    timeRef.current += delta * 0.2;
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
          uColor: { value: new THREE.Color('#06b6d4') },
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
    { roomId: 'lobby' as const, position: [0, 0, -15] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] },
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

function MeetingRoomColumns() {
  const positions = [
    [-14, 0, -14], [14, 0, -14], [-14, 0, 14], [14, 0, 14],
    [0, 0, -14], [0, 0, 14], [-14, 0, 0], [14, 0, 0],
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