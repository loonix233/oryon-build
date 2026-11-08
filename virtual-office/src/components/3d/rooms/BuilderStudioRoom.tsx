'use client';

import { Html } from '@react-three/drei';
import { useOffice3DStore, ROOMS } from '@/stores/office3d';
import { InteractiveScreen } from '../InteractiveScreen';
import { useRef } from 'react';
import * as THREE from 'three';
import { extend, useFrame } from '@react-three/fiber';
import { shaderMaterial } from '@react-three/drei';
import { EmployeeNPCs } from '../npcs/EmployeeNPC';

interface BuilderStudioRoomProps {
  isActive?: boolean;
}

export function BuilderStudioRoom({ isActive = true }: BuilderStudioRoomProps) {
  const roomInfo = ROOMS['builder-studio'];
  const { currentRoom } = useOffice3DStore();
  const isCurrentRoom = currentRoom === 'builder-studio';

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
          color="#f59e0b"
          transparent
          opacity={0.04}
          wireframe
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Main Builder Wall - Large preview screen */}
      <BuilderWallScreen />

      {/* Section palette wall */}
      <SectionPaletteWall />

      {/* Workstations */}
      <BuilderWorkstations />

      {/* Template showcase */}
      <TemplateShowcase />

      <EmployeeNPCs roomId="builder-studio" />

      {/* Portal doors */}
      <RoomPortals currentRoom="builder-studio" />

      {/* Decorative elements */}
      <BuilderStudioColumns />
      <FloatingParticles color="#f59e0b" count={30} radius={18} height={6} />
      <AmbientLights color="#f59e0b" positions={[
        [15, 4, 10] as [number, number, number],
        [-15, 4, 10] as [number, number, number],
        [15, 4, -10] as [number, number, number],
        [-15, 4, -10] as [number, number, number],
      ]} />
    </group>
  );
}

function BuilderWallScreen() {
  return (
    <group position={[0, 0, -14]}>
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

      <mesh
        position={[0, 9.2, 0.15]}
        scale={[22.2, 0.1, 0.2]}
      >
        <boxGeometry />
        <meshBasicMaterial
          color="#f59e0b"
          transparent
          opacity={0.8}
        />
      </mesh>

      <InteractiveScreen
        position={[0, 4.5, 0.16]}
        scale={[21.5, 8.5, 1]}
        component="BuilderPage"
        title="Page Builder"
      />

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
          color: '#f59e0b',
          background: 'rgba(10, 15, 26, 0.9)',
          padding: '0.2rem 0.75rem',
          borderRadius: '4px',
          border: '1px solid #f59e0b',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          textShadow: '0 0 10px #f59e0b',
        }}>
          STRATEGY PAGE BUILDER
        </div>
      </Html>
    </group>
  );
}

function SectionPaletteWall() {
  return (
    <group position={[-18, 3, 5]} rotation={[0, -Math.PI / 4, 0]}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 0, 0]}
        scale={[6, 6, 0.15]}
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
        scale={[5.8, 5.8, 1]}
        component="SectionPalette"
        title="Section Palette"
      />

      <Html
        transform
        position={[0, 3.3, 0.3]}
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
          color: '#f59e0b',
          background: 'rgba(10, 15, 26, 0.9)',
          padding: '0.15rem 0.5rem',
          borderRadius: '3px',
          border: '1px solid #f59e0b',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          textShadow: '0 0 8px #f59e0b',
        }}>
          SECTION PALETTE
        </div>
      </Html>
    </group>
  );
}

function BuilderWorkstations() {
  const stations = [
    { position: [-12, 0, 8] as [number, number, number], rotation: [0, Math.PI / 6, 0] as [number, number, number] },
    { position: [12, 0, 8] as [number, number, number], rotation: [0, -Math.PI / 6, 0] as [number, number, number] },
    { position: [0, 0, 8] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] },
  ];

  return (
    <group>
      {stations.map((station, i) => (
        <BuilderWorkstation key={i} position={station.position} rotation={station.rotation} />
      ))}
    </group>
  );
}

function BuilderWorkstation({
  position,
  rotation,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow receiveShadow position={[0, 0.75, 0]} scale={[3, 0.15, 1.5]}>
        <boxGeometry />
        <meshStandardMaterial color="#142033" roughness={0.5} metalness={0.3} />
      </mesh>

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

      {/* Dual monitor setup */}
      <group position={[-0.5, 1.1, -0.3]}>
        <mesh castShadow receiveShadow position={[0, 0.4, 0]} scale={[1.1, 0.7, 0.05]}>
          <boxGeometry />
          <meshStandardMaterial color="#0a0f1a" roughness={0.1} metalness={0.9} />
        </mesh>
        <mesh position={[0, 0.4, 0.06]} scale={[1.05, 0.65, 0.05]}>
          <planeGeometry />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.3} />
        </mesh>
      </group>
      <group position={[0.5, 1.1, -0.3]}>
        <mesh castShadow receiveShadow position={[0, 0.4, 0]} scale={[1.1, 0.7, 0.05]}>
          <boxGeometry />
          <meshStandardMaterial color="#0a0f1a" roughness={0.1} metalness={0.9} />
        </mesh>
        <mesh position={[0, 0.4, 0.06]} scale={[1.05, 0.65, 0.05]}>
          <planeGeometry />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.3} />
        </mesh>
      </group>
      <mesh castShadow receiveShadow position={[0, 0.05, -0.4]} scale={[0.4, 0.1, 0.5]}>
        <boxGeometry />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>

      {/* Keyboard + tablet */}
      <mesh position={[0, 0.82, 0.5]} scale={[1.5, 0.03, 0.5]}>
        <boxGeometry />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.3} />
      </mesh>
      <mesh position={[-0.8, 0.82, 0.2]} scale={[0.4, 0.03, 0.3]}>
        <boxGeometry />
        <meshStandardMaterial color="#f59e0b" roughness={0.2} metalness={0.8} emissive="#f59e0b" emissiveIntensity={0.2} />
      </mesh>
    </group>
  );
}

function TemplateShowcase() {
  const templates = [
    { name: 'Single Strategy', position: [-10, 1.5, -8] as [number, number, number], color: '#f59e0b' },
    { name: 'Portfolio', position: [0, 1.5, -8] as [number, number, number], color: '#f59e0b' },
    { name: 'Signal Service', position: [10, 1.5, -8] as [number, number, number], color: '#f59e0b' },
    { name: 'Lead Magnet', position: [-5, 3.5, -8] as [number, number, number], color: '#f59e0b' },
  ];

  return (
    <group>
      {templates.map((template, i) => (
        <TemplateCard
          key={i}
          name={template.name}
          position={template.position}
          color={template.color}
        />
      ))}
    </group>
  );
}

function TemplateCard({
  name,
  position,
  color,
}: {
  name: string;
  position: [number, number, number];
  color: string;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const timeRef = useRef(Math.random() * Math.PI * 2);

  useFrame((state, delta) => {
    timeRef.current += delta * 0.3;
    if (ref.current) {
      ref.current.position.y = position[1] + Math.sin(timeRef.current) * 0.1;
      ref.current.rotation.y = Math.sin(timeRef.current * 0.5) * 0.05;
    }
  });

  return (
    <group position={position}>
      <mesh
        ref={ref}
        castShadow
        receiveShadow
        position={[0, 0, 0]}
        scale={[4, 2.5, 0.15]}
      >
        <boxGeometry />
        <meshStandardMaterial
          color="#0a0f1a"
          roughness={0.2}
          metalness={0.8}
          emissive={color}
          emissiveIntensity={0.2}
        />
      </mesh>

      <mesh position={[0, 0, 0.1]} scale={[3.8, 2.3, 0.1]}>
        <planeGeometry />
        <TemplateCardMaterial color={color} />
      </mesh>

      <Html
        transform
        position={[0, -1.5, 0.3]}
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
          color: color,
          background: 'rgba(10, 15, 26, 0.9)',
          padding: '0.15rem 0.5rem',
          borderRadius: '3px',
          border: `1px solid ${color}`,
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          textShadow: `0 0 8px ${color}`,
        }}>
          {name}
        </div>
      </Html>
    </group>
  );
}

function TemplateCardMaterial({ color }: { color: string }) {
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
        vertexShader={templateCardVertexShader}
        fragmentShader={templateCardFragmentShader}
        uniforms={{
          uColor: { value: new THREE.Color(color) },
          uTime: { value: 0 },
        }}
        transparent
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

const templateCardVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const templateCardFragmentShader = `
  uniform vec3 uColor;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    float grid = step(0.9, fract(uv.x * 10.0)) * step(0.9, fract(uv.y * 10.0));
    float wave = sin(uv.x * 20.0 + uTime * 2.0) * 0.5 + 0.5;
    vec3 color = mix(vec3(0.02, 0.05, 0.1), uColor * 0.15, grid * 0.3 + wave * 0.2);
    gl_FragColor = vec4(color, 0.9);
  }
`;

function RoomPortals({ currentRoom }: { currentRoom: keyof typeof ROOMS }) {
  const portals = [
    { roomId: 'lobby' as const, position: [0, 0, 15] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] },
    { roomId: 'trading-floor' as const, position: [-20, 0, 0] as [number, number, number], rotation: [0, Math.PI / 2, 0] as [number, number, number] },
    { roomId: 'strategy-lab' as const, position: [20, 0, 0] as [number, number, number], rotation: [0, -Math.PI / 2, 0] as [number, number, number] },
    { roomId: 'ai-assistant' as const, position: [0, 0, -15] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] },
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

function BuilderStudioColumns() {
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
    gl_Position = projectionMatrix * mvPosition.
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