import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';

export type RoomId = 'lobby' | 'trading-floor' | 'strategy-lab' | 'builder-studio' | 'meeting-room' | 'ai-assistant' | 'rooftop';

export interface RoomInfo {
  id: RoomId;
  name: string;
  description: string;
  position: [number, number, number];
  rotation: [number, number, number];
  color: string;
}

export const ROOMS: Record<RoomId, RoomInfo> = {
  lobby: {
    id: 'lobby',
    name: 'Lobby Principal',
    description: 'Bienvenido a Oryon Virtual Office',
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    color: '#10b981',
  },
  'trading-floor': {
    id: 'trading-floor',
    name: 'Sala de Trading',
    description: 'Dashboard en tiempo real, posiciones, P&L, watchlist',
    position: [-20, 0, 0],
    rotation: [0, Math.PI / 2, 0],
    color: '#ef4444',
  },
  'strategy-lab': {
    id: 'strategy-lab',
    name: 'Strategy Lab',
    description: 'Backtesting, optimización, IA strategies',
    position: [20, 0, 0],
    rotation: [0, -Math.PI / 2, 0],
    color: '#8b5cf6',
  },
  'builder-studio': {
    id: 'builder-studio',
    name: 'Builder Studio',
    description: 'Crea páginas de venta para tus estrategias',
    position: [0, 0, -20],
    rotation: [0, Math.PI, 0],
    color: '#f59e0b',
  },
  'meeting-room': {
    id: 'meeting-room',
    name: 'Sala de Reuniones',
    description: 'Presentaciones, llamadas, colaboración',
    position: [0, 0, 20],
    rotation: [0, 0, 0],
    color: '#06b6d4',
  },
  'ai-assistant': {
    id: 'ai-assistant',
    name: 'IA Assistant Hub',
    description: 'Chat con IA, análisis, coaching',
    position: [-20, 0, -20],
    rotation: [0, Math.PI / 4, 0],
    color: '#ec4899',
  },
  rooftop: {
    id: 'rooftop',
    name: 'Rooftop & Chill',
    description: 'Relájate, ve el mercado desde arriba',
    position: [0, 15, 0],
    rotation: [0, 0, 0],
    color: '#22c55e',
  },
};

interface Office3DState {
  currentRoom: RoomId;
  playerPosition: [number, number, number];
  playerRotation: [number, number, number];
  isPointerLocked: boolean;
  showMinimap: boolean;
  showUI: boolean;
  avatar: {
    name: string;
    color: string;
  };
  setCurrentRoom: (room: RoomId) => void;
  setPlayerPosition: (pos: [number, number, number]) => void;
  setPlayerRotation: (rot: [number, number, number]) => void;
  setPointerLocked: (locked: boolean) => void;
  toggleMinimap: () => void;
  toggleUI: () => void;
  setAvatar: (avatar: { name: string; color: string }) => void;
  moveToRoom: (room: RoomId) => void;
}

export const useOffice3DStore = create<Office3DState>()(
  subscribeWithSelector((set) => ({
    currentRoom: 'lobby',
    playerPosition: [0, 1.6, 9],
    playerRotation: [0, 0, 0],
    isPointerLocked: false,
    showMinimap: true,
    showUI: true,
    avatar: {
      name: 'Trader',
      color: '#10b981',
    },
    setCurrentRoom: (room) => set({ currentRoom: room }),
    setPlayerPosition: (pos) => set({ playerPosition: pos }),
    setPlayerRotation: (rot) => set({ playerRotation: rot }),
    setPointerLocked: (locked) => set({ isPointerLocked: locked }),
    toggleMinimap: () => set((state) => ({ showMinimap: !state.showMinimap })),
    toggleUI: () => set((state) => ({ showUI: !state.showUI })),
    setAvatar: (avatar) => set({ avatar }),
    moveToRoom: (room) => {
      const roomInfo = ROOMS[room];
      const spawn: [number, number, number] =
        room === 'lobby'
          ? [0, 1.6, 9]
          : room === 'rooftop'
            ? [0, 16.6, 0]
            : [roomInfo.position[0], 1.6, roomInfo.position[2]];
      set({
        currentRoom: room,
        playerPosition: spawn,
        playerRotation: [...roomInfo.rotation] as [number, number, number],
      });
    },
  }))
);