import type { ProgramBlock, Program } from './types';

export type PlayerRole = 'player1' | 'player2';

export type PlayerModule = 'main' | 'function1' | 'function2';

export interface Player {
  id: string;
  name: string;
  role: PlayerRole;
  module: PlayerModule;
  color: string;
  isOnline: boolean;
  lastActive: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  timestamp: number;
  type: 'text' | 'system';
}

export interface CodeAnnotation {
  id: string;
  blockId: string;
  authorId: string;
  authorName: string;
  content: string;
  timestamp: number;
  resolved: boolean;
}

export interface CollaborationState {
  sessionId: string;
  levelId: string;
  players: Player[];
  program: Program;
  chatMessages: ChatMessage[];
  annotations: CodeAnnotation[];
  version: number;
  lastUpdated: number;
  lastUpdatedBy: string;
}

export type SyncActionType =
  | 'blocks-update'
  | 'chat-message'
  | 'annotation-add'
  | 'annotation-resolve'
  | 'player-join'
  | 'player-leave'
  | 'player-heartbeat'
  | 'request-full-state'
  | 'full-state';

export interface SyncAction {
  type: SyncActionType;
  senderId: string;
  timestamp: number;
  sessionId: string;
  payload?: any;
}

export interface BlocksUpdatePayload {
  module: PlayerModule;
  blocks: ProgramBlock[];
  version: number;
}

export interface ConflictInfo {
  module: PlayerModule;
  localVersion: number;
  remoteVersion: number;
  localBlocks: ProgramBlock[];
  remoteBlocks: ProgramBlock[];
}
