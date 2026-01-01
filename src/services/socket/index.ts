import { io, Socket } from 'socket.io-client';
import type { MessageEvent, TypingEvent, PresenceEvent, CallEvent, FriendRequest, User } from '@/types';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:1337';

type SocketEventHandler<T> = (data: T) => void;

class SocketService {
  private socket: Socket | null = null;
  private eventHandlers: Map<string, Set<SocketEventHandler<unknown>>> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  connect(token: string): void {
    if (this.socket?.connected) {
      return;
    }

    this.socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: 1000,
    });

    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('Socket connected');
      this.reconnectAttempts = 0;
      this.emit('connection:status', { connected: true });
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
      this.emit('connection:status', { connected: false, reason });
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      this.reconnectAttempts++;
      this.emit('connection:error', { error: error.message });
    });

    // Message events
    this.socket.on('message:new', (data: MessageEvent) => {
      this.emit('message:new', data);
    });

    this.socket.on('message:read', (data: { messageIds: string[]; readBy: string }) => {
      this.emit('message:read', data);
    });

    // Typing events
    this.socket.on('typing:update', (data: TypingEvent) => {
      this.emit('typing:update', data);
    });

    // Presence events
    this.socket.on('user:online', (data: { userId: string }) => {
      this.emit('user:online', data);
    });

    this.socket.on('user:offline', (data: { userId: string; lastSeen: Date }) => {
      this.emit('user:offline', data);
    });

    // Call events
    this.socket.on('call:incoming', (data: CallEvent) => {
      this.emit('call:incoming', data);
    });

    this.socket.on('call:accepted', (data: { callId: string; answer: RTCSessionDescriptionInit }) => {
      this.emit('call:accepted', data);
    });

    this.socket.on('call:rejected', (data: { callId: string }) => {
      this.emit('call:rejected', data);
    });

    this.socket.on('call:ended', (data: { callId: string; duration: number }) => {
      this.emit('call:ended', data);
    });

    this.socket.on('call:ice-candidate', (data: { callId: string; candidate: RTCIceCandidateInit }) => {
      this.emit('call:ice-candidate', data);
    });

    // Friend request events
    this.socket.on('friend-request:new', (data: FriendRequest) => {
      this.emit('friend-request:new', data);
    });

    this.socket.on('friend-request:accepted', (data: { requestId: string; contact: User }) => {
      this.emit('friend-request:accepted', data);
    });

    this.socket.on('friend-request:rejected', (data: { requestId: string }) => {
      this.emit('friend-request:rejected', data);
    });

    // File events
    this.socket.on('file:ready', (data: { fileId: string; conversationId: string }) => {
      this.emit('file:ready', data);
    });

    this.socket.on('file:downloaded', (data: { fileId: string }) => {
      this.emit('file:downloaded', data);
    });

    this.socket.on('file:expired', (data: { fileId: string }) => {
      this.emit('file:expired', data);
    });

    // Key events
    this.socket.on('key:changed', (data: { userId: string }) => {
      this.emit('key:changed', data);
    });

    this.socket.on('keys:low', (data: { remaining: number }) => {
      this.emit('keys:low', data);
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.eventHandlers.clear();
  }

  // Send events
  sendMessage(data: { conversationId: string; encryptedContent: string; nonce: string; type: string }): void {
    this.socket?.emit('message:send', data);
  }

  markAsRead(messageIds: string[]): void {
    this.socket?.emit('message:read', { messageIds });
  }

  startTyping(conversationId: string): void {
    this.socket?.emit('typing:start', { conversationId });
  }

  stopTyping(conversationId: string): void {
    this.socket?.emit('typing:stop', { conversationId });
  }

  initiateCall(data: { receiverId: string; type: 'audio' | 'video'; offer: RTCSessionDescriptionInit }): void {
    this.socket?.emit('call:initiate', data);
  }

  answerCall(data: { callId: string; answer: RTCSessionDescriptionInit }): void {
    this.socket?.emit('call:answer', data);
  }

  rejectCall(callId: string): void {
    this.socket?.emit('call:reject', { callId });
  }

  endCall(callId: string): void {
    this.socket?.emit('call:end', { callId });
  }

  sendIceCandidate(data: { callId: string; candidate: RTCIceCandidateInit }): void {
    this.socket?.emit('call:ice-candidate', data);
  }

  // Event subscription
  on<T>(event: string, handler: SocketEventHandler<T>): () => void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event)!.add(handler as SocketEventHandler<unknown>);

    // Return unsubscribe function
    return () => {
      this.eventHandlers.get(event)?.delete(handler as SocketEventHandler<unknown>);
    };
  }

  private emit<T>(event: string, data: T): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.forEach(handler => handler(data));
    }
  }

  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }
}

export const socketService = new SocketService();
