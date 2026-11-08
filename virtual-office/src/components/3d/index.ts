export { VirtualOffice3D } from './VirtualOffice3D';
export { InteractiveScreen, PreviewScreen } from './InteractiveScreen';
export { Minimap } from './Minimap';
export { Crosshair } from './Crosshair';
export { Hotbar, RadialMenu } from './Hotbar';
export { RoomTransitionIndicator, WorldSpaceRoomIndicators } from './RoomTransitionIndicator';

// Rooms
export { LobbyRoom } from './rooms/LobbyRoom';
export { TradingFloorRoom } from './rooms/TradingFloorRoom';
export { StrategyLabRoom } from './rooms/StrategyLabRoom';
export { BuilderStudioRoom } from './rooms/BuilderStudioRoom';
export { MeetingRoom } from './rooms/MeetingRoom';
export { AiAssistantRoom } from './rooms/AiAssistantRoom';
export { RooftopRoom } from './rooms/RooftopRoom';

// Shared components
export * from './shared';

// Hooks
export { usePlayerControls, useRoomTransitions } from '@/hooks/usePlayerControls';

// Store
export { useOffice3DStore, ROOMS, type RoomId } from '@/stores/office3d';