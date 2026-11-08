'use client';

import { Html } from '@react-three/drei';
import { InteractiveScreen } from '../InteractiveScreen';
import React from 'react';

interface ChatInterfaceProps {
  position: [number, number, number];
  rotation: [number, number, number];
  title: string;
}

export function ChatInterface({ position, rotation, title }: ChatInterfaceProps): React.ReactElement {
  return (
    <group position={position} rotation={rotation}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 0, 0]}
        scale={[5, 4, 0.1]}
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
        scale={[4.8, 3.8, 1]}
        component="AIChat"
        title={title}
      />

      <Html
        transform
        position={[0, 2.3, 0.2]}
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
          color: '#ec4899',
          background: 'rgba(10, 15, 26, 0.9)',
          padding: '0.1rem 0.4rem',
          borderRadius: '3px',
          border: '1px solid #ec4899',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          textShadow: '0 0 8px #ec4899',
        }}>
          {title}
        </div>
      </Html>
    </group>
  );
}