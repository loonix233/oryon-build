'use client';

import { Html } from '@react-three/drei';
import { useOffice3DStore, ROOMS } from '@/stores/office3d';
import { InteractiveScreen } from '../InteractiveScreen';
import { useRef } from 'react';
import * as THREE from 'three';
import { extend, useFrame } from '@react-three/fiber';
import { shaderMaterial } from '@react-three/drei';
import { EmployeeNPCs } from '../npcs/EmployeeNPC';
import { ChatInterface } from './ChatInterface';

interface AiAssistantRoomProps {
  isActive?: boolean;
}

export function AiAssistantRoom({ isActive = true }: AiAssistantRoomProps) {
  const roomInfo = ROOMS['ai-assistant'];
  const { currentRoom } = useOffice3DStore();
  const isCurrentRoom = currentRoom === 'ai-assistant';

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
          color="#ec4899"
          transparent
          opacity={0.04}
          wireframe
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Central AI Core */}
      <AICore />

      {/* Chat interface screens */}
      <ChatInterfaces />

      {/* Analysis stations */}
      <AnalysisStations />

      {/* Knowledge wall */}
      <KnowledgeWall />

      <EmployeeNPCs roomId="ai-assistant" />

      {/* Portal doors */}
      <RoomPortals currentRoom="ai-assistant" />

      {/* Decorative elements */}
      <AiAssistantColumns />
      <FloatingParticles color="#ec4899" count={40} radius={14} height={8} />
      <AmbientLights color="#ec4899" positions={[
        [10, 4, 10],
        [-10, 4, 10],
        [10, 4, -10],
        [-10, 4, -10],
      ]} />
    </group>
  );
}

function AICore() {
  const ref = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  useFrame((state, delta) => {
    timeRef.current += delta;
    if (ref.current) {
      ref.current.rotation.y = timeRef.current * 0.1;
      ref.current.children.forEach((child, i) => {
        if (child instanceof THREE.Mesh) {
          child.rotation.x = Math.sin(timeRef.current + i) * 0.1;
          child.rotation.z = Math.cos(timeRef.current * 0.7 + i) * 0.1;
        }
      });
    }
  });

  return (
    <group ref={ref} position={[0, 2.5, 0]}>
      {/* Outer ring */}
      <mesh
        position={[0, 0, 0]}
        scale={[4, 0.5, 4]}
      >
        <torusGeometry args={[1, 0.3, 16, 32]} />
        <meshBasicMaterial
          color="#ec4899"
          transparent
          opacity={0.3}
          wireframe
        />
      </mesh>

      {/* Middle ring - counter rotating */}
      <mesh
        position={[0, 0, 0]}
        rotation={[0, 0, 0]}
        scale={[3, 0.5, 3]}
      >
        <torusGeometry args={[1, 0.25, 16, 32]} />
        <meshBasicMaterial
          color="#f472b6"
          transparent
          opacity={0.2}
          wireframe
        />
      </mesh>

      {/* Inner core sphere */}
      <mesh
        position={[0, 0, 0]}
        scale={[1.5, 1.5, 1.5]}
      >
        <sphereGeometry args={[1, 32, 32]} />
        <AICoreMaterial />
      </mesh>

      {/* Particles orbiting */}
      <OrbitingParticles count={100} radius={3} color="#ec4899" time={timeRef.current} />

      {/* Glow */}
      <pointLight position={[0, 0, 0]} color="#ec4899" intensity={3} distance={10} decay={2} />
      <pointLight position={[0, 0, 0]} color="#f472b6" intensity={2} distance={15} decay={2} />
    </group>
  );
}

function AICoreMaterial() {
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
      <sphereGeometry args={[1, 32, 32]} />
      <shaderMaterial
        vertexShader={aiCoreVertexShader}
        fragmentShader={aiCoreFragmentShader}
        uniforms={{
          uTime: { value: 0 },
          uColor1: { value: new THREE.Color('#ec4899') },
          uColor2: { value: new THREE.Color('#f472b6') },
          uColor3: { value: new THREE.Color('#a855f7') },
        }}
        transparent
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

const aiCoreVertexShader = `
  varying vec3 vNormal;
  varying vec3 vPosition;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const aiCoreFragmentShader = `
  uniform float uTime;
  uniform vec3 uColor1;
  uniform vec3 uColor2;
  uniform vec3 uColor3;
  varying vec3 vNormal;
  varying vec3 vPosition;

  float noise(vec3 p) {
    return fract(sin(dot(p, vec3(12.9898, 78.233, 53.539))) * 43758.5453);
  }

  void main() {
    vec3 n = vNormal;
    float fresnel = pow(1.0 - abs(dot(n, vec3(0.0, 0.0, 1.0))), 2.0);

    float pattern = noise(vPosition * 3.0 + uTime * 0.5);
    float waves = sin(vPosition.y * 5.0 + uTime * 2.0) * 0.5 + 0.5;

    vec3 color = mix(uColor1, uColor2, pattern);
    color = mix(color, uColor3, waves * 0.5);

    float alpha = 0.3 + fresnel * 0.5 + pattern * 0.2;

    gl_FragColor = vec4(color, alpha);
  }
`;

function OrbitingParticles({ count, radius, color, time }: { count: number; radius: number; color: string; time: number }) {
  const particles = useRef<THREE.Points>(null);

  useFrame((state, delta) => {
    if (particles.current?.geometry) {
      const positions = particles.current.geometry.attributes.position;
      const orbits = (particles.current.geometry.attributes as any).orbits;

      for (let i = 0; i < count; i++) {
        const orbit = orbits.array[i];
        const angle = time * orbit.speed + orbit.phase;
        positions.setX(i, Math.cos(angle) * orbit.radius);
        positions.setY(i, Math.sin(angle * 0.7) * orbit.radius * 0.5);
        positions.setZ(i, Math.sin(angle) * orbit.radius);
      }
      positions.needsUpdate = true;
    }
  });

  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);
  const orbitsData = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const r = radius * (0.5 + Math.random() * 0.5);
    const angle = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = (Math.random() - 0.5) * radius;
    positions[i * 3 + 2] = Math.sin(angle) * r;
    sizes[i] = Math.random() * 0.1 + 0.03;
    alphas[i] = Math.random() * 0.5 + 0.3;
    orbitsData[i * 3] = r;
    orbitsData[i * 3 + 1] = 0.2 + Math.random() * 0.5;
    orbitsData[i * 3 + 2] = Math.random() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute('orbits', new THREE.BufferAttribute(orbitsData, 3));

  return (
    <points ref={particles} geometry={geometry}>
      <shaderMaterial
        vertexShader={orbitParticleVertexShader}
        fragmentShader={orbitParticleFragmentShader}
        uniforms={{
          uColor: { value: new THREE.Color(color) },
          uPixelRatio: { value: typeof window !== 'undefined' ? window.devicePixelRatio : 1 },
        }}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

const orbitParticleVertexShader = `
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

const orbitParticleFragmentShader = `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float dist = length(gl_PointCoord - 0.5);
    if (dist > 0.5) discard;
    float alpha = (1.0 - dist * 2.0) * vAlpha;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

function ChatInterfaces() {
  const interfaces = [
    { position: [-12, 2, -10] as [number, number, number], rotation: [0, -Math.PI / 4, 0] as [number, number, number], title: 'TRADING COACH' },
    { position: [12, 2, -10] as [number, number, number], rotation: [0, Math.PI / 4, 0] as [number, number, number], title: 'STRATEGY ANALYST' },
    { position: [-12, 2, 10] as [number, number, number], rotation: [0, -Math.PI / 4, 0] as [number, number, number], title: 'PAGE BUILDER AI' },
    { position: [12, 2, 10] as [number, number, number], rotation: [0, Math.PI / 4, 0] as [number, number, number], title: 'RISK ADVISOR' },
  ];

  return (
    <group>
      {interfaces.map((iface, i) => (
        <ChatInterface
          key={i}
          position={iface.position}
          rotation={iface.rotation}
          title={iface.title}
        />
      ))}
    </group>
  );
}


function AnalysisStations() {
  const stations = [
    { position: [0, 0, -14] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] },
  ];

  return (
    <group>
      {stations.map((station, i) => (
        <AnalysisStation key={i} position={station.position} rotation={station.rotation} />
      ))}
    </group>
  );
}

function AnalysisStation({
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
        position={[0, 3.5, 0]}
        scale={[8, 6, 0.15]}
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

      <InteractiveScreen
        position={[0, 3.5, 0.12]}
        scale={[7.5, 5.5, 1]}
        component="AIAnalysis"
        title="AI Analysis"
      />

      <Html
        transform
        position={[0, 6.8, 0.3]}
        rotation={[0, 0, 0]}
        style={{
          pointerEvents: 'none',
          textAlign: 'center',
          transform: 'translateX(-50%)',
        }}
      >
        <div style={{
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '0.6rem',
          fontWeight: '600',
          color: '#ec4899',
          background: 'rgba(10, 15, 26, 0.9)',
          padding: '0.15rem 0.5rem',
          borderRadius: '3px',
          border: '1px solid #ec4899',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          textShadow: '0 0 8px #ec4899',
        }}>
          AI ANALYSIS HUB
        </div>
      </Html>
    </group>
  );
}

function KnowledgeWall() {
  return (
    <group position={[0, 2, 13]}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 0, 0]}
        scale={[12, 6, 0.2]}
      >
        <boxGeometry />
        <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.3} />
      </mesh>

      <mesh position={[0, 0, 0.12]} scale={[11.5, 5.5, 0.1]}>
        <planeGeometry />
        <KnowledgeWallMaterial />
      </mesh>

      <Html
        transform
        position={[0, 3.5, 0.4]}
        rotation={[0, 0, 0]}
        style={{
          pointerEvents: 'none',
          textAlign: 'center',
          transform: 'translateX(-50%)',
        }}
      >
        <div style={{
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '0.6rem',
          fontWeight: '600',
          color: '#ec4899',
          background: 'rgba(10, 15, 26, 0.9)',
          padding: '0.15rem 0.5rem',
          borderRadius: '3px',
          border: '1px solid #ec4899',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          textShadow: '0 0 8px #ec4899',
        }}>
          KNOWLEDGE BASE
        </div>
      </Html>
    </group>
  );
}

function KnowledgeWallMaterial() {
  const ref = useRef<THREE.Mesh>(null);
  const timeRef = useRef(0);

  useFrame((state, delta) => {
    timeRef.current += delta * 0.1;
    if (ref.current?.material) {
      const mat = ref.current.material as THREE.ShaderMaterial;
      mat.uniforms.uTime.value = timeRef.current;
    }
  });

  return (
    <mesh ref={ref}>
      <planeGeometry />
      <shaderMaterial
        vertexShader={knowledgeWallVertexShader}
        fragmentShader={knowledgeWallFragmentShader}
        uniforms={{
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#ec4899') },
        }}
        transparent
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

const knowledgeWallVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const knowledgeWallFragmentShader = `
  uniform float uTime;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    float lines = 0.0;
    for (float i = 0.0; i < 20.0; i++) {
      float y = i / 20.0;
      float wave = sin(uv.x * 30.0 + uTime + y * 10.0) * 0.02;
      lines += step(0.98, fract((uv.y - y - wave) * 20.0));
    }
    vec3 color = mix(vec3(0.02, 0.05, 0.1), uColor * 0.08, lines);
    gl_FragColor = vec4(color, 0.9);
  }
`;

function RoomPortals({ currentRoom }: { currentRoom: keyof typeof ROOMS }) {
  const portals = [
    { roomId: 'lobby' as const, position: [14, 0, 14] as [number, number, number], rotation: [0, -3 * Math.PI / 4, 0] as [number, number, number] },
    { roomId: 'builder-studio' as const, position: [0, 0, -15] as [number, number, number], rotation: [0, Math.PI, 0] as [number, number, number] },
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

function AiAssistantColumns() {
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