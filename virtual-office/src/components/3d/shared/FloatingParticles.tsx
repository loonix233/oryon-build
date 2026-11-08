'use client';

import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface FloatingParticlesProps {
  color: string;
  count?: number;
  radius?: number;
  height?: number;
  speed?: number;
}

/**
 * Motas de luz flotando en la sala. Se usa `pointsMaterial` estándar para no
 * depender de materiales personalizados (rompen el reconciler de R3F si se
 * usan como componentes JSX).
 */
export function FloatingParticles({
  color,
  count = 50,
  radius = 20,
  height = 10,
  speed = 0.5,
}: FloatingParticlesProps) {
  const particles = useRef<THREE.Points>(null);
  const timeRef = useRef(0);

  useFrame((_, delta) => {
    timeRef.current += delta;
    if (particles.current?.geometry) {
      const positions = particles.current.geometry.attributes.position;
      const originalY = (particles.current.geometry.attributes as any).originalY;

      for (let i = 0; i < count; i++) {
        const y = originalY.array[i] + Math.sin(timeRef.current * speed + i) * 0.3;
        positions.setY(i, y);
      }
      positions.needsUpdate = true;
    }
  });

  // La geometría se crea una sola vez por montaje.
  const geometryRef = useRef<THREE.BufferGeometry | null>(null);
  if (!geometryRef.current) {
    const positions = new Float32Array(count * 3);
    const originalY = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * radius;
      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = Math.random() * height;
      positions[i * 3 + 2] = Math.sin(angle) * r;
      originalY[i] = positions[i * 3 + 1];
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    (geometry.attributes as any).originalY = new THREE.BufferAttribute(originalY, 1);

    geometryRef.current = geometry;
  }

  return (
    <points ref={particles} geometry={geometryRef.current}>
      <pointsMaterial
        color={color}
        size={0.09}
        sizeAttenuation
        transparent
        opacity={0.55}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
