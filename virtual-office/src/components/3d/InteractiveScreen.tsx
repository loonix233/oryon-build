'use client';

import { Html } from '@react-three/drei';
import { useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useOfficeStore } from '@/stores/office';

interface InteractiveScreenProps {
  position: [number, number, number];
  scale: [number, number, number];
  component: string;
  title: string;
  rotation?: [number, number, number];
  onInteract?: () => void;
}

/** Qué panel de la empresa abre cada pantalla del edificio. */
function targetFor(component: string): { kind: 'panel'; panel: 'team' | 'sprint' | 'markets' } | { kind: 'desk'; employeeId: string } {
  if (/builder|palette|page/i.test(component)) return { kind: 'panel', panel: 'sprint' };
  if (/analysis/i.test(component)) return { kind: 'desk', employeeId: 'ledger' };
  if (/strategy/i.test(component)) return { kind: 'desk', employeeId: 'quant' };
  if (/chat|meeting|attendee/i.test(component)) return { kind: 'panel', panel: 'team' };
  if (/dashboard|market|watchlist|position|pnl|risk|ticker|alert|trade/i.test(component)) {
    return { kind: 'panel', panel: 'markets' };
  }
  return { kind: 'panel', panel: 'team' };
}

export function InteractiveScreen({
  position,
  scale,
  component,
  title,
  rotation = [0, 0, 0],
  onInteract,
}: InteractiveScreenProps) {
  const screenRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const [isHovered, setIsHovered] = useState(false);
  const timeRef = useRef(0);

  const openPanel = useOfficeStore((state) => state.openPanel);
  const openDesk = useOfficeStore((state) => state.openDesk);

  useFrame((_, delta) => {
    timeRef.current += delta;
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = timeRef.current;
      materialRef.current.uniforms.uHover.value = isHovered ? 1 : 0;
    }
  });

  const handleClick = () => {
    if (onInteract) {
      onInteract();
      return;
    }
    const target = targetFor(component);
    if (target.kind === 'desk') openDesk(target.employeeId);
    else openPanel(target.panel);
  };

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh
        ref={screenRef}
        onPointerOver={(event) => {
          event.stopPropagation();
          setIsHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setIsHovered(false);
          document.body.style.cursor = 'auto';
        }}
        onClick={(event) => {
          event.stopPropagation();
          handleClick();
        }}
      >
        <planeGeometry />
        <shaderMaterial
          ref={materialRef}
          vertexShader={screenVertexShader}
          fragmentShader={screenFragmentShader}
          uniforms={{
            uTime: { value: 0 },
            uHover: { value: 0 },
            uColor: { value: new THREE.Color('#10b981') },
          }}
          transparent
          side={THREE.DoubleSide}
        />
      </mesh>

      {isHovered ? (
        <Html
          transform
          position={[0, -scale[1] * 0.6, 0.3]}
          style={{
            pointerEvents: 'none',
            textAlign: 'center',
            transform: 'translateX(-50%)',
          }}
        >
          <div
            style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: '0.55rem',
              fontWeight: '600',
              color: '#22c55e',
              background: 'rgba(10, 15, 26, 0.95)',
              padding: '0.2rem 0.6rem',
              borderRadius: 4,
              border: '1px solid #22c55e',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              whiteSpace: 'nowrap',
              textShadow: '0 0 10px #22c55e',
            }}
          >
            {title} · click para abrir
          </div>
        </Html>
      ) : null}
    </group>
  );
}

const screenVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const screenFragmentShader = `
  uniform float uTime;
  uniform float uHover;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    float dist = length(uv - 0.5) * 2.0;

    vec3 bgColor = vec3(0.035, 0.055, 0.09);
    vec3 gridColor = vec3(0.06, 0.12, 0.18);

    float grid = 0.0;
    grid += step(0.95, fract(uv.x * 40.0));
    grid += step(0.95, fract(uv.y * 40.0));
    grid = min(grid, 1.0);

    float scanlines = sin(uv.y * 700.0 + uTime * 8.0) * 0.015;

    float dataLines = 0.0;
    for (float i = 0.0; i < 5.0; i++) {
      float y = fract(uTime * 0.18 + i * 0.2);
      dataLines += smoothstep(0.02, 0.0, abs(uv.y - y)) * step(0.12, uv.x) * step(0.88, uv.x);
    }

    vec3 color = mix(bgColor, gridColor, grid * 0.35);
    color += uColor * dataLines * 0.22;
    color += vec3(scanlines);

    float hoverGlow = uHover * (1.0 - dist) * 0.18;
    color += uColor * hoverGlow;

    float vignette = smoothstep(1.05, 0.15, dist);
    color *= mix(0.55, 1.0, vignette);

    gl_FragColor = vec4(color, 0.97);
  }
`;

/** Versión sin interacción para pantallas decorativas. */
export function PreviewScreen({
  position,
  scale,
  title,
  rotation = [0, 0, 0],
}: InteractiveScreenProps) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh>
        <planeGeometry />
        <meshBasicMaterial color="#06101c" />
      </mesh>
      <Html
        transform
        position={[0, 0, 0.02]}
        style={{ pointerEvents: 'none', textAlign: 'center', transform: 'translateX(-50%)' }}
      >
        <div
          style={{
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: '0.5rem',
            color: '#22c55e',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          {title}
        </div>
      </Html>
    </group>
  );
}
