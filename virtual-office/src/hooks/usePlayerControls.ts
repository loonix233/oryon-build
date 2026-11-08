import { useEffect, useRef, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useOffice3DStore, RoomId, ROOMS, RoomInfo } from '@/stores/office3d';
import { ROOM_PORTALS } from '@/components/3d/shared';

interface PlayerControlsOptions {
  camera: THREE.PerspectiveCamera;
  domElement: HTMLCanvasElement;
  enabled?: boolean;
  speed?: number;
  sensitivity?: number;
}

export function usePlayerControls({
  camera,
  domElement,
  enabled = true,
  speed = 8,
  sensitivity = 0.002,
}: PlayerControlsOptions) {
  const {
    playerPosition,
    playerRotation,
    isPointerLocked,
    setPlayerPosition,
    setPlayerRotation,
    setPointerLocked,
    moveToRoom,
  } = useOffice3DStore();

  const keysPressed = useRef<Record<string, boolean>>({});
  const velocity = useRef(new THREE.Vector3(0, 0, 0));
  const direction = useRef(new THREE.Vector3(0, 0, 0));
  const prevTime = useRef(performance.now());
  const isLockedRef = useRef(false);
  const initialPosition = useRef<[number, number, number]>(playerPosition);
  const initialRotation = useRef<[number, number, number]>(playerRotation);

  // Handle pointer lock
  const requestPointerLock = useCallback(() => {
    if (!enabled) return;
    domElement.requestPointerLock();
  }, [domElement, enabled]);

  const exitPointerLock = useCallback(() => {
    document.exitPointerLock();
  }, []);

  useEffect(() => {
    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === domElement;
      isLockedRef.current = locked;
      setPointerLocked(locked);
    };

    document.addEventListener('pointerlockchange', onPointerLockChange);
    domElement.addEventListener('click', requestPointerLock);

    return () => {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      domElement.removeEventListener('click', requestPointerLock);
    };
  }, [domElement, requestPointerLock, setPointerLocked]);

  // Keyboard input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // No secuestres el teclado mientras el usuario escribe en un panel.
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      keysPressed.current[e.code] = true;
      // Room shortcuts
      if (e.code === 'KeyL') moveToRoom('lobby');
      if (e.code === 'KeyT') moveToRoom('trading-floor');
      if (e.code === 'KeyS') moveToRoom('strategy-lab');
      if (e.code === 'KeyB') moveToRoom('builder-studio');
      if (e.code === 'KeyM') moveToRoom('meeting-room');
      if (e.code === 'KeyA') moveToRoom('ai-assistant');
      if (e.code === 'KeyR') moveToRoom('rooftop');
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [moveToRoom]);

  // Mouse movement for camera rotation
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isLockedRef.current || !enabled) return;

      const movementX = e.movementX || 0;
      const movementY = e.movementY || 0;

      // Update rotation (yaw/pitch)
      const newRotation: [number, number, number] = [
        Math.max(-Math.PI / 2, Math.min(Math.PI / 2, playerRotation[0] - movementY * sensitivity)),
        playerRotation[1] - movementX * sensitivity,
        0,
      ];

      setPlayerRotation(newRotation);
    };

    document.addEventListener('mousemove', onMouseMove);
    return () => document.removeEventListener('mousemove', onMouseMove);
  }, [enabled, playerRotation, setPlayerRotation, sensitivity]);

  // Physics/movement update loop
  useFrame((state, delta) => {
    if (!enabled || !isLockedRef.current) return;

    // Calculate movement direction based on camera rotation
    direction.current.set(0, 0, 0);

    if (keysPressed.current['KeyW'] || keysPressed.current['ArrowUp']) direction.current.z -= 1;
    if (keysPressed.current['KeyS'] || keysPressed.current['ArrowDown']) direction.current.z += 1;
    if (keysPressed.current['KeyA'] || keysPressed.current['ArrowLeft']) direction.current.x -= 1;
    if (keysPressed.current['KeyD'] || keysPressed.current['ArrowRight']) direction.current.x += 1;
    if (keysPressed.current['Space']) direction.current.y += 1;
    if (keysPressed.current['ShiftLeft'] || keysPressed.current['ShiftRight']) direction.current.y -= 1;

    direction.current.normalize();

    // Apply rotation to direction (only yaw for movement)
    const yaw = new THREE.Euler(0, playerRotation[1], 0);
    direction.current.applyEuler(yaw);

    // Smooth acceleration/deceleration
    const acceleration = 30;
    const damping = 15;

    velocity.current.lerp(direction.current.clone().multiplyScalar(speed), acceleration * delta);

    // Apply velocity to position
    const newPosition = new THREE.Vector3(
      playerPosition[0] + velocity.current.x * delta,
      playerPosition[1] + velocity.current.y * delta,
      playerPosition[2] + velocity.current.z * delta
    );

    // Simple collision with floor/ceiling
    newPosition.y = Math.max(1.6, Math.min(20, newPosition.y));

    setPlayerPosition([newPosition.x, newPosition.y, newPosition.z]);

    // Update camera
    camera.position.set(newPosition.x, newPosition.y, newPosition.z);

    const cameraRotation = new THREE.Euler(playerRotation[0], playerRotation[1], 0, 'YXZ');
    camera.quaternion.setFromEuler(cameraRotation);
  });

  // Sync initial position/rotation on mount
  useEffect(() => {
    initialPosition.current = playerPosition;
    initialRotation.current = playerRotation;
  }, [playerPosition, playerRotation]);

  return {
    requestPointerLock,
    exitPointerLock,
    isLocked: isLockedRef.current,
  };
}

// Room transition component
export function useRoomTransitions() {
  const { currentRoom, playerPosition, moveToRoom } = useOffice3DStore();

  useFrame(() => {
    const room = ROOMS[currentRoom];
    if (!room) return;

    const portals = ROOM_PORTALS[currentRoom] ?? [];
    const cos = Math.cos(room.rotation[1]);
    const sin = Math.sin(room.rotation[1]);

    for (const portal of portals) {
      if (portal.roomId === currentRoom || portal.isVertical) continue;

      // La posición del portal es local a la sala: hay que rotarla y sumarla.
      const worldX = room.position[0] + portal.position[0] * cos + portal.position[2] * sin;
      const worldZ = room.position[2] - portal.position[0] * sin + portal.position[2] * cos;
      const dy = playerPosition[1] - (room.position[1] + portal.position[1]);

      if (Math.abs(dy) > 6) continue;

      const distance = Math.hypot(playerPosition[0] - worldX, playerPosition[2] - worldZ);
      if (distance < 3.2) {
        moveToRoom(portal.roomId);
        break;
      }
    }
  });
}