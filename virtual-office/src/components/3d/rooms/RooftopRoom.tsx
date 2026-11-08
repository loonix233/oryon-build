'use client';

import { Html } from '@react-three/drei';
import { useOffice3DStore, ROOMS } from '@/stores/office3d';
import { InteractiveScreen } from '../InteractiveScreen';
import { useRef } from 'react';
import * as THREE from 'three';
import { extend, useFrame } from '@react-three/fiber';
import { shaderMaterial } from '@react-three/drei';

interface RooftopRoomProps {
  isActive?: boolean;
}

export function RooftopRoom({ isActive = true }: RooftopRoomProps) {
  const roomInfo = ROOMS.rooftop;
  const { currentRoom } = useOffice3DStore();
  const isCurrentRoom = currentRoom === 'rooftop';

  return (
    <group position={roomInfo.position} rotation={roomInfo.rotation}>
      {/* Rooftop floor */}
      <mesh
        receiveShadow
        position={[0, -0.01, 0]}
        scale={[40, 0.5, 40]}
      >
        <boxGeometry />
        <meshStandardMaterial
          color="#0a1628"
          roughness={0.9}
          metalness={0.1}
        />
      </mesh>

      {/* Floor tiles */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.24, 0]}
        scale={[40, 40, 1]}
      >
        <planeGeometry args={[40, 40, 20, 20]} />
        <meshBasicMaterial
          color="#22c55e"
          transparent
          opacity={0.03}
          wireframe
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Perimeter walls/railings */}
      <Railings />

      {/* Lounge area */}
      <LoungeArea />

      {/* Market overview screen */}
      <MarketOverviewScreen />

      {/* Chill zones */}
      <ChillZones />

      {/* Sky dome / stars */}
      <SkyDome />

      {/* Portal back down */}
      <ElevatorPortal />

      {/* Decorative elements */}
      <RooftopColumns />
      <FloatingParticles color="#22c55e" count={30} radius={20} height={10} />
      <AmbientLights color="#22c55e" positions={[
        [15, 6, 15] as [number, number, number],
        [-15, 6, 15] as [number, number, number],
        [15, 6, -15] as [number, number, number],
        [-15, 6, -15] as [number, number, number],
      ]} />
    </group>
  );
}

function Railings() {
  const railingPositions = [
    { position: [0, 0.6, -20] as [number, number, number], scale: [40, 1.2, 0.1] as [number, number, number] },
    { position: [0, 0.6, 20] as [number, number, number], scale: [40, 1.2, 0.1] as [number, number, number] },
    { position: [-20, 0.6, 0] as [number, number, number], scale: [0.1, 1.2, 40] as [number, number, number] },
    { position: [20, 0.6, 0] as [number, number, number], scale: [0.1, 1.2, 40] as [number, number, number] },
  ];

  return (
    <group>
      {railingPositions.map((railing, i) => (
        <mesh
          key={i}
          castShadow
          receiveShadow
          position={railing.position}
          scale={railing.scale}
        >
          <boxGeometry />
          <meshStandardMaterial
            color="#0f172a"
            roughness={0.4}
            metalness={0.6}
            emissive="#22c55e"
            emissiveIntensity={0.1}
          />
        </mesh>
      ))}
      {/* Corner posts with lights */}
      <CornerPosts />
    </group>
  );
}

function CornerPosts() {
  const corners = [
    [-20, 0, -20], [20, 0, -20], [-20, 0, 20], [20, 0, 20],
  ];

  return (
    <group>
      {corners.map((pos, i) => (
        <group key={i} position={pos as [number, number, number]}>
          <mesh
            castShadow
            receiveShadow
            position={[0, 1.5, 0]}
            scale={[0.3, 3, 0.3]}
          >
            <cylinderGeometry args={[0.3, 0.3, 3, 8]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.6} />
          </mesh>
          <mesh position={[0, 3.2, 0]} scale={[0.5, 0.3, 0.5]}>
            <sphereGeometry args={[1, 16, 16]} />
            <meshStandardMaterial
              color="#22c55e"
              emissive="#22c55e"
              emissiveIntensity={1}
              transparent
              opacity={0.8}
            />
          </mesh>
          <pointLight position={[0, 3.5, 0]} color="#22c55e" intensity={2} distance={10} decay={2} />
        </group>
      ))}
    </group>
  );
}

function LoungeArea() {
  return (
    <group position={[0, 0, -5]}>
      {/* Central fire pit / holographic market display */}
      <FirePit />

      {/* Seating around */}
      <SeatingCircle radius={5} count={8} />
      <SeatingCircle radius={8} count={12} y={0.4} />
    </group>
  );
}

function FirePit() {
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
    <group position={[0, 0.5, 0]}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 0, 0]}
        scale={[3, 0.3, 3]}
      >
        <cylinderGeometry args={[1, 1.2, 0.3, 16]} />
        <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.3} />
      </mesh>

      <mesh
        ref={ref}
        position={[0, 0.15, 0]}
        scale={[2.5, 0.1, 2.5]}
      >
        <circleGeometry args={[1, 32]} />
        <shaderMaterial
          vertexShader={firePitVertexShader}
          fragmentShader={firePitFragmentShader}
          uniforms={{
            uTime: { value: 0 },
            uColor1: { value: new THREE.Color('#22c55e') },
            uColor2: { value: new THREE.Color('#16a34a') },
            uColor3: { value: new THREE.Color('#10b981') },
          }}
          transparent
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Floating market data particles */}
      <MarketDataParticles />
    </group>
  );
}

function MarketDataParticles() {
  const particles = useRef<THREE.Points>(null);
  const timeRef = useRef(0);

  useFrame((state, delta) => {
    timeRef.current += delta;
    if (particles.current?.geometry) {
      const positions = particles.current.geometry.attributes.position;
      const originalY = (particles.current.geometry.attributes as any).originalY;
      const speeds = (particles.current.geometry.attributes as any).speeds;

      for (let i = 0; i < 50; i++) {
        let y = originalY.array[i] + speeds.array[i] * delta;
        if (y > 3) y = 0;
        positions.setY(i, y);
      }
      positions.needsUpdate = true;
    }
  });

  const positions = new Float32Array(50 * 3);
  const originalY = new Float32Array(50);
  const sizes = new Float32Array(50);
  const speeds = new Float32Array(50);
  const symbols = new Float32Array(50);

  const marketSymbols = ['BTC', 'ETH', 'EURUSD', 'GBPUSD', 'USDJPY', 'GOLD', 'SPX', 'NASDAQ'];

  for (let i = 0; i < 50; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = 1.5 + Math.random() * 1;
    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = Math.random() * 3;
    positions[i * 3 + 2] = Math.sin(angle) * r;
    originalY[i] = positions[i * 3 + 1];
    sizes[i] = 0.1;
    speeds[i] = 0.5 + Math.random() * 1;
    symbols[i] = Math.floor(Math.random() * marketSymbols.length);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('symbol', new THREE.BufferAttribute(symbols, 1));
  (geometry.attributes as any).originalY = new THREE.BufferAttribute(originalY, 1);
  (geometry.attributes as any).speeds = new THREE.BufferAttribute(speeds, 1);

  return (
    <points ref={particles} geometry={geometry}>
      <shaderMaterial
        vertexShader={marketParticleVertexShader}
        fragmentShader={marketParticleFragmentShader}
        uniforms={{
          uColor: { value: new THREE.Color('#22c55e') },
          uPixelRatio: { value: typeof window !== 'undefined' ? window.devicePixelRatio : 1 },
        }}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

const firePitVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const firePitFragmentShader = `
  uniform float uTime;
  uniform vec3 uColor1;
  uniform vec3 uColor2;
  uniform vec3 uColor3;
  varying vec2 vUv;

  float noise(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    vec2 uv = vUv - 0.5;
    float dist = length(uv * 2.0);

    float rings = sin(dist * 20.0 - uTime * 3.0) * 0.5 + 0.5;
    float noiseVal = noise(uv * 10.0 + uTime * 2.0);
    float flame = smoothstep(1.0, 0.0, dist) * (0.2 + rings * 0.5 + noiseVal * 0.3);

    vec3 color = mix(uColor1, uColor2, noiseVal);
    color = mix(color, uColor3, rings);

    gl_FragColor = vec4(color, flame * 0.6);
  }
`;

const marketParticleVertexShader = `
  attribute float size;
  attribute float symbol;
  varying float vSymbol;
  uniform float uPixelRatio;
  void main() {
    vSymbol = symbol;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * uPixelRatio * (300.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const marketParticleFragmentShader = `
  uniform vec3 uColor;
  varying float vSymbol;
  void main() {
    float dist = length(gl_PointCoord - 0.5);
    if (dist > 0.5) discard;
    float alpha = 1.0 - dist * 2.0;
    gl_FragColor = vec4(uColor, alpha * 0.8);
  }
`;

function SeatingCircle({ radius, count, y = 0 }: { radius: number; count: number; y?: number }) {
  return (
    <group>
      {Array.from({ length: count }).map((_, i) => {
        const angle = (i / count) * Math.PI * 2;
        return (
          <LoungeChair
            key={i}
            position={[
              Math.cos(angle) * radius,
              y,
              Math.sin(angle) * radius,
            ] as [number, number, number]}
            rotation={[0, angle + Math.PI, 0] as [number, number, number]}
          />
        );
      })}
    </group>
  );
}

function LoungeChair({
  position,
  rotation,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      {/* Seat */}
      <mesh
        castShadow
        receiveShadow
        position={[0, 0.4, 0]}
        scale={[1, 0.1, 0.8]}
      >
        <boxGeometry />
        <meshStandardMaterial color="#0f172a" roughness={0.6} metalness={0.2} />
      </mesh>
      {/* Backrest */}
      <mesh
        castShadow
        receiveShadow
        position={[-0.2, 0.8, 0.3]}
        scale={[1, 0.8, 0.1]}
      >
        <boxGeometry />
        <meshStandardMaterial color="#0f172a" roughness={0.6} metalness={0.2} />
      </mesh>
      {/* Legs */}
      <mesh castShadow receiveShadow position={[-0.4, 0.2, -0.3]} scale={[0.05, 0.4, 0.05]}>
        <cylinderGeometry args={[0.05, 0.05, 0.4, 6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh castShadow receiveShadow position={[0.4, 0.2, -0.3]} scale={[0.05, 0.4, 0.05]}>
        <cylinderGeometry args={[0.05, 0.05, 0.4, 6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh castShadow receiveShadow position={[-0.4, 0.2, 0.3]} scale={[0.05, 0.4, 0.05]}>
        <cylinderGeometry args={[0.05, 0.05, 0.4, 6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh castShadow receiveShadow position={[0.4, 0.2, 0.3]} scale={[0.05, 0.4, 0.05]}>
        <cylinderGeometry args={[0.05, 0.05, 0.4, 6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
      </mesh>
    </group>
  );
}

function MarketOverviewScreen() {
  return (
    <group position={[0, 0, 15]} rotation={[0, Math.PI, 0]}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 4, 0]}
        scale={[16, 8, 0.2]}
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
        position={[0, 8.2, 0.15]}
        scale={[16.2, 0.1, 0.2]}
      >
        <boxGeometry />
        <meshBasicMaterial
          color="#22c55e"
          transparent
          opacity={0.8}
        />
      </mesh>

      <InteractiveScreen
        position={[0, 4, 0.16]}
        scale={[15.5, 7.5, 1]}
        component="MarketOverview"
        title="Market Overview"
      />

      <Html
        transform
        position={[0, 8.8, 0.5]}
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
          color: '#22c55e',
          background: 'rgba(10, 15, 26, 0.9)',
          padding: '0.2rem 0.75rem',
          borderRadius: '4px',
          border: '1px solid #22c55e',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          textShadow: '0 0 10px #22c55e',
        }}>
          MARKET OVERVIEW
        </div>
      </Html>
    </group>
  );
}

function ChillZones() {
  const zones = [
    { position: [-15, 0, -15] as [number, number, number], rotation: [0, Math.PI / 4, 0] as [number, number, number] },
    { position: [15, 0, -15] as [number, number, number], rotation: [0, -Math.PI / 4, 0] as [number, number, number] },
    { position: [-15, 0, 15] as [number, number, number], rotation: [0, Math.PI / 4, 0] as [number, number, number] },
    { position: [15, 0, 15] as [number, number, number], rotation: [0, -Math.PI / 4, 0] as [number, number, number] },
  ];

  return (
    <group>
      {zones.map((zone, i) => (
        <ChillZone key={i} position={zone.position} rotation={zone.rotation} />
      ))}
    </group>
  );
}

function ChillZone({
  position,
  rotation,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      {/* Platform */}
      <mesh
        castShadow
        receiveShadow
        position={[0, 0.15, 0]}
        scale={[4, 0.3, 4]}
      >
        <boxGeometry />
        <meshStandardMaterial color="#0f172a" roughness={0.6} metalness={0.2} />
      </mesh>

      {/* Bean bag style seats */}
      <BeanBag position={[-0.8, 0.5, -0.8]} />
      <BeanBag position={[0.8, 0.5, 0.8]} />
      <BeanBag position={[-0.8, 0.5, 0.8]} />
      <BeanBag position={[0.8, 0.5, -0.8]} />

      {/* Side table */}
      <mesh
        castShadow
        receiveShadow
        position={[0, 0.4, 0]}
        scale={[0.6, 0.8, 0.6]}
      >
        <cylinderGeometry args={[0.5, 0.5, 0.8, 8]} />
        <meshStandardMaterial color="#142033" roughness={0.5} metalness={0.3} />
      </mesh>

      {/* Drink on table */}
      <mesh position={[0, 1.1, 0]} scale={[0.15, 0.3, 0.15]}>
        <cylinderGeometry args={[0.15, 0.1, 0.3, 8]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.5} transparent opacity={0.7} />
      </mesh>
    </group>
  );
}

function BeanBag({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 0.3, 0]}
        scale={[0.7, 0.6, 0.7]}
      >
        <sphereGeometry args={[0.5, 16, 16]} />
        <meshStandardMaterial color="#0f172a" roughness={0.8} metalness={0.1} />
      </mesh>
    </group>
  );
}

function SkyDome() {
  return (
    <mesh
      position={[0, 0, 0]}
      scale={[200, 200, 200]}
    >
      <sphereGeometry args={[1, 64, 32]} />
      <shaderMaterial
        vertexShader={skyDomeVertexShader}
        fragmentShader={skyDomeFragmentShader}
        uniforms={{
          uTime: { value: 0 },
        }}
        side={THREE.BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}

const skyDomeVertexShader = `
  varying vec3 vWorldPosition;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyDomeFragmentShader = `
  uniform float uTime;
  varying vec3 vWorldPosition;

  float stars(vec2 uv) {
    vec2 grid = floor(uv * 50.0);
    vec2 f = fract(uv * 50.0);
    float n = 0.0;
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        vec2 neighbor = grid + vec2(float(x), float(y));
        float hash = fract(sin(dot(neighbor, vec2(127.1, 311.7))) * 43758.5453);
        float star = smoothstep(0.99, 1.0, hash) * smoothstep(0.1, 0.0, length(f - 0.5 + vec2(float(x), float(y))));
        n += star * (0.5 + hash * 0.5);
      }
    }
    return n;
  }

  void main() {
    vec3 dir = normalize(vWorldPosition);
    float zenith = dir.y;

    // Night sky gradient
    vec3 horizonColor = vec3(0.05, 0.08, 0.15);
    vec3 zenithColor = vec3(0.01, 0.02, 0.05);
    vec3 skyColor = mix(horizonColor, zenithColor, smoothstep(-0.2, 0.5, zenith));

    // Stars
    float starField = stars(vec2(dir.x, dir.z) * 10.0 + uTime * 0.001);
    skyColor += vec3(starField) * 0.5;

    // Milky way band
    float mw = smoothstep(0.95, 1.0, abs(dir.y)) * sin(dir.x * 20.0 + uTime * 0.01) * 0.5 + 0.5;
    skyColor += vec3(0.1, 0.05, 0.15) * mw * 0.1;

    gl_FragColor = vec4(skyColor, 1.0);
  }
`;

function ElevatorPortal() {
  const roomInfo = ROOMS.lobby;

  return (
    <group position={[0, 0, 0]}>
      {/* Elevator platform */}
      <mesh
        castShadow
        receiveShadow
        position={[0, 0.15, 0]}
        scale={[4, 0.3, 4]}
      >
        <cylinderGeometry args={[2, 2, 0.3, 16]} />
        <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.6} />
      </mesh>

      {/* Portal beam */}
      <mesh
        position={[0, 2.5, 0]}
        scale={[3, 5, 3]}
      >
        <cylinderGeometry args={[1, 0.5, 5, 16, 1, true]} />
        <PortalBeamMaterial color={roomInfo.color} />
      </mesh>

      <Html
        transform
        position={[0, 6, 0]}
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
          color: roomInfo.color,
          background: 'rgba(10, 15, 26, 0.9)',
          padding: '0.2rem 0.75rem',
          borderRadius: '4px',
          border: `1px solid ${roomInfo.color}`,
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          textShadow: `0 0 10px ${roomInfo.color}`,
        }}>
          DESCEND TO LOBBY
        </div>
      </Html>
    </group>
  );
}

function PortalBeamMaterial({ color }: { color: string }) {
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
      <cylinderGeometry args={[1, 0.5, 5, 16, 1, true]} />
      <shaderMaterial
        vertexShader={portalBeamVertexShader}
        fragmentShader={portalBeamFragmentShader}
        uniforms={{
          uColor: { value: new THREE.Color(color) },
          uTime: { value: 0 },
        }}
        transparent
        side={THREE.DoubleSide}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

const portalBeamVertexShader = `
  varying vec2 vUv;
  varying vec3 vPosition;
  void main() {
    vUv = uv;
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const portalBeamFragmentShader = `
  uniform vec3 uColor;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vPosition;

  float noise(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    float y = vUv.y;
    float rings = sin(vUv.x * 20.0 - uTime * 3.0) * 0.5 + 0.5;
    float noiseVal = noise(vec2(vUv.x * 10.0, uTime * 2.0));
    float alpha = (1.0 - y) * (0.3 + rings * 0.4 + noiseVal * 0.2) * smoothstep(0.0, 1.0, y);
    vec3 finalColor = uColor * (1.0 + rings * 0.5);
    gl_FragColor = vec4(finalColor, alpha * 0.4);
  }
`;

function RooftopColumns() {
  // No columns on rooftop - open space
  return <group />;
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