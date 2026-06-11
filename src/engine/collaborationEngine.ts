import type {
  CollaborationState,
  Player,
  PlayerRole,
  PlayerModule,
  ChatMessage,
  CodeAnnotation,
  SyncAction,
  BlocksUpdatePayload,
  ConflictInfo,
} from './collaborationTypes';
import type { ProgramBlock, Program, Level } from './types';
import { v4 as uuidv4 } from 'uuid';

const STORAGE_PREFIX = 'code-puzzle-collab-';
const CHANNEL_PREFIX = 'code-puzzle-channel-';
const HEARTBEAT_INTERVAL = 3000;
const PLAYER_TIMEOUT = 10000;

export class CollaborationEngine {
  private sessionId: string;
  private playerId: string;
  private player: Player;
  private channel: BroadcastChannel | null = null;
  private state: CollaborationState;
  private listeners: Set<() => void> = new Set();
  private conflictListeners: Set<(conflict: ConflictInfo) => void> = new Set();
  private heartbeatTimer: number | null = null;
  private level: Level;

  constructor(level: Level, role: PlayerRole, playerName: string) {
    this.level = level;
    this.sessionId = `session-${level.id}`;
    this.playerId = `player-${uuidv4().slice(0, 8)}`;

    const module: PlayerModule = role === 'player1' ? 'main' : 'function1';

    this.player = {
      id: this.playerId,
      name: playerName,
      role,
      module,
      color: role === 'player1' ? '#3b82f6' : '#10b981',
      isOnline: true,
      lastActive: Date.now(),
    };

    this.state = this.loadState() || this.createInitialState();

    this.initChannel();
    this.initHeartbeat();
    this.addPlayer();
  }

  private createInitialState(): CollaborationState {
    return {
      sessionId: this.sessionId,
      levelId: this.level.id,
      players: [],
      program: {
        main: [],
        functions: {
          function1: [],
          function2: [],
        },
      },
      chatMessages: [],
      annotations: [],
      version: 0,
      lastUpdated: Date.now(),
      lastUpdatedBy: this.playerId,
    };
  }

  private getStorageKey(): string {
    return `${STORAGE_PREFIX}${this.sessionId}`;
  }

  private getChannelName(): string {
    return `${CHANNEL_PREFIX}${this.sessionId}`;
  }

  private loadState(): CollaborationState | null {
    try {
      const stored = localStorage.getItem(this.getStorageKey());
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.error('Failed to load collaboration state:', e);
    }
    return null;
  }

  private saveState() {
    try {
      localStorage.setItem(this.getStorageKey(), JSON.stringify(this.state));
    } catch (e) {
      console.error('Failed to save collaboration state:', e);
    }
  }

  private initChannel() {
    try {
      this.channel = new BroadcastChannel(this.getChannelName());
      this.channel.onmessage = (event) => {
        this.handleMessage(event.data as SyncAction);
      };
    } catch (e) {
      console.warn('BroadcastChannel not supported, using localStorage only:', e);
    }

    window.addEventListener('storage', this.handleStorageEvent.bind(this));
  }

  private handleStorageEvent(e: StorageEvent) {
    if (e.key === this.getStorageKey() && e.newValue) {
      try {
        const newState = JSON.parse(e.newValue) as CollaborationState;
        if (newState.version > this.state.version) {
          this.state = newState;
          this.notifyListeners();
        }
      } catch (err) {
        console.error('Failed to parse storage event:', err);
      }
    }
  }

  private handleMessage(action: SyncAction) {
    if (action.senderId === this.playerId) return;
    if (action.sessionId !== this.sessionId) return;

    switch (action.type) {
      case 'blocks-update':
        this.handleBlocksUpdate(action.payload as BlocksUpdatePayload);
        break;
      case 'chat-message':
        this.handleChatMessage(action.payload as ChatMessage);
        break;
      case 'annotation-add':
        this.handleAnnotationAdd(action.payload as CodeAnnotation);
        break;
      case 'annotation-resolve':
        this.handleAnnotationResolve(action.payload);
        break;
      case 'player-join':
        this.handlePlayerJoin(action.payload as Player);
        break;
      case 'player-leave':
        this.handlePlayerLeave(action.payload as string);
        break;
      case 'player-heartbeat':
        this.handlePlayerHeartbeat(action.payload);
        break;
      case 'request-full-state':
        this.sendFullState();
        break;
      case 'full-state':
        this.handleFullState(action.payload as CollaborationState);
        break;
    }
  }

  private handleBlocksUpdate(payload: BlocksUpdatePayload) {
    const currentBlocks = this.getModuleBlocks(payload.module);
    const currentVersion = this.state.version;

    if (payload.version > currentVersion) {
      this.setModuleBlocks(payload.module, payload.blocks);
      this.state.version = payload.version;
      this.state.lastUpdated = Date.now();
      this.state.lastUpdatedBy = this.playerId;
      this.saveState();
      this.notifyListeners();
    } else if (payload.version === currentVersion) {
      const conflict: ConflictInfo = {
        module: payload.module,
        localVersion: currentVersion,
        remoteVersion: payload.version,
        localBlocks: currentBlocks,
        remoteBlocks: payload.blocks,
      };
      this.notifyConflictListeners(conflict);
    }
  }

  private handleChatMessage(message: ChatMessage) {
    this.state.chatMessages.push(message);
    this.saveState();
    this.notifyListeners();
  }

  private handleAnnotationAdd(annotation: CodeAnnotation) {
    const existing = this.state.annotations.find((a) => a.id === annotation.id);
    if (!existing) {
      this.state.annotations.push(annotation);
      this.saveState();
      this.notifyListeners();
    }
  }

  private handleAnnotationResolve(annotationId: string) {
    const annotation = this.state.annotations.find((a) => a.id === annotationId);
    if (annotation) {
      annotation.resolved = true;
      this.saveState();
      this.notifyListeners();
    }
  }

  private handlePlayerJoin(player: Player) {
    const existing = this.state.players.find((p) => p.id === player.id);
    if (!existing) {
      this.state.players.push(player);
      this.saveState();
      this.notifyListeners();
      this.sendFullState();
    }
  }

  private handlePlayerLeave(playerId: string) {
    this.state.players = this.state.players.filter((p) => p.id !== playerId);
    this.saveState();
    this.notifyListeners();
  }

  private handlePlayerHeartbeat(payload: { playerId: string; timestamp: number }) {
    const player = this.state.players.find((p) => p.id === payload.playerId);
    if (player) {
      player.lastActive = payload.timestamp;
      player.isOnline = true;
    }
  }

  private handleFullState(state: CollaborationState) {
    if (state.version > this.state.version) {
      this.state = state;
      this.addPlayer();
      this.saveState();
      this.notifyListeners();
    }
  }

  private sendMessage(action: SyncAction) {
    if (this.channel) {
      this.channel.postMessage(action);
    }
    this.saveState();
  }

  private initHeartbeat() {
    this.heartbeatTimer = window.setInterval(() => {
      this.player.lastActive = Date.now();
      this.sendMessage({
        type: 'player-heartbeat',
        senderId: this.playerId,
        timestamp: Date.now(),
        sessionId: this.sessionId,
        payload: {
          playerId: this.playerId,
          timestamp: Date.now(),
        },
      });

      const now = Date.now();
      let changed = false;
      this.state.players.forEach((p) => {
        if (p.id !== this.playerId && p.isOnline && now - p.lastActive > PLAYER_TIMEOUT) {
          p.isOnline = false;
          changed = true;
        }
      });
      if (changed) {
        this.saveState();
        this.notifyListeners();
      }
    }, HEARTBEAT_INTERVAL);
  }

  private addPlayer() {
    const existing = this.state.players.find((p) => p.id === this.playerId);
    if (!existing) {
      this.state.players.push(this.player);
    } else {
      existing.isOnline = true;
      existing.lastActive = Date.now();
    }
    this.saveState();
    this.sendMessage({
      type: 'player-join',
      senderId: this.playerId,
      timestamp: Date.now(),
      sessionId: this.sessionId,
      payload: this.player,
    });
    this.notifyListeners();
  }

  private sendFullState() {
    this.sendMessage({
      type: 'full-state',
      senderId: this.playerId,
      timestamp: Date.now(),
      sessionId: this.sessionId,
      payload: this.state,
    });
  }

  requestFullState() {
    this.sendMessage({
      type: 'request-full-state',
      senderId: this.playerId,
      timestamp: Date.now(),
      sessionId: this.sessionId,
    });
  }

  getModuleBlocks(module: PlayerModule): ProgramBlock[] {
    if (module === 'main') {
      return this.state.program.main;
    }
    return this.state.program.functions[module] || [];
  }

  setModuleBlocks(module: PlayerModule, blocks: ProgramBlock[]) {
    if (module === 'main') {
      this.state.program.main = blocks;
    } else {
      this.state.program.functions[module] = blocks;
    }
  }

  updateBlocks(module: PlayerModule, blocks: ProgramBlock[]) {
    this.state.version++;
    this.setModuleBlocks(module, blocks);
    this.state.lastUpdated = Date.now();
    this.state.lastUpdatedBy = this.playerId;
    this.saveState();

    const payload: BlocksUpdatePayload = {
      module,
      blocks,
      version: this.state.version,
    };

    this.sendMessage({
      type: 'blocks-update',
      senderId: this.playerId,
      timestamp: Date.now(),
      sessionId: this.sessionId,
      payload,
    });

    this.notifyListeners();
  }

  sendChatMessage(content: string) {
    const message: ChatMessage = {
      id: `msg-${uuidv4().slice(0, 8)}`,
      senderId: this.playerId,
      senderName: this.player.name,
      content,
      timestamp: Date.now(),
      type: 'text',
    };

    this.state.chatMessages.push(message);
    this.saveState();

    this.sendMessage({
      type: 'chat-message',
      senderId: this.playerId,
      timestamp: Date.now(),
      sessionId: this.sessionId,
      payload: message,
    });

    this.notifyListeners();
  }

  addAnnotation(blockId: string, content: string) {
    const annotation: CodeAnnotation = {
      id: `ann-${uuidv4().slice(0, 8)}`,
      blockId,
      authorId: this.playerId,
      authorName: this.player.name,
      content,
      timestamp: Date.now(),
      resolved: false,
    };

    this.state.annotations.push(annotation);
    this.saveState();

    this.sendMessage({
      type: 'annotation-add',
      senderId: this.playerId,
      timestamp: Date.now(),
      sessionId: this.sessionId,
      payload: annotation,
    });

    this.notifyListeners();
  }

  resolveAnnotation(annotationId: string) {
    const annotation = this.state.annotations.find((a) => a.id === annotationId);
    if (annotation) {
      annotation.resolved = true;
      this.saveState();

      this.sendMessage({
        type: 'annotation-resolve',
        senderId: this.playerId,
        timestamp: Date.now(),
        sessionId: this.sessionId,
        payload: annotationId,
      });

      this.notifyListeners();
    }
  }

  getState(): CollaborationState {
    return this.state;
  }

  getPlayer(): Player {
    return this.player;
  }

  getProgram(): Program {
    return this.state.program;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  subscribeToConflicts(listener: (conflict: ConflictInfo) => void): () => void {
    this.conflictListeners.add(listener);
    return () => this.conflictListeners.delete(listener);
  }

  private notifyListeners() {
    this.listeners.forEach((listener) => listener());
  }

  private notifyConflictListeners(conflict: ConflictInfo) {
    this.conflictListeners.forEach((listener) => listener(conflict));
  }

  resolveConflict(module: PlayerModule, blocks: ProgramBlock[]) {
    this.updateBlocks(module, blocks);
  }

  setPlayerModule(module: PlayerModule) {
    this.player.module = module;
    const existing = this.state.players.find((p) => p.id === this.playerId);
    if (existing) {
      existing.module = module;
    }
    this.saveState();
    this.notifyListeners();
  }

  destroy() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    this.sendMessage({
      type: 'player-leave',
      senderId: this.playerId,
      timestamp: Date.now(),
      sessionId: this.sessionId,
      payload: this.playerId,
    });

    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }

    window.removeEventListener('storage', this.handleStorageEvent.bind(this));
  }

  getOtherPlayers(): Player[] {
    return this.state.players.filter((p) => p.id !== this.playerId);
  }

  getAnnotationsForBlock(blockId: string): CodeAnnotation[] {
    return this.state.annotations.filter((a) => a.blockId === blockId && !a.resolved);
  }
}
