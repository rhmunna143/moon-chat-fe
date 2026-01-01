// User Types
export interface User {
  id: string;
  phoneNumber: string;
  name: string;
  avatar?: string;
  about?: string;
  isOnline: boolean;
  lastSeen?: Date;
}

// Message Types
export type MessageType = 'text' | 'image' | 'video' | 'audio' | 'document' | 'large_file';
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  type: MessageType;
  encryptedContent: string;
  nonce: string;
  content?: string;
  fileInfo?: FileInfo;
  status: MessageStatus;
  replyTo?: string;
  createdAt: Date;
}

// Conversation Types
export type ConversationType = 'private' | 'group';

export interface Conversation {
  id: string;
  type: ConversationType;
  participants: User[];
  groupName?: string;
  groupAvatar?: string;
  lastMessage?: Message;
  unreadCount: number;
  createdAt: Date;
  updatedAt: Date;
}

// Friend Request Types
export type FriendRequestStatus = 'pending' | 'accepted' | 'rejected' | 'blocked';

export interface FriendRequest {
  id: string;
  sender: User;
  receiverPhone: string;
  status: FriendRequestStatus;
  message?: string;
  createdAt: Date;
}

// Contact Types
export interface Contact {
  id: string;
  user: User;
  nickname?: string;
  isFavorite: boolean;
  isBlocked: boolean;
  isVerified: boolean;
}

// Call Types
export type CallType = 'audio' | 'video';
export type CallStatus = 'initiating' | 'ringing' | 'ongoing' | 'ended' | 'missed' | 'rejected';

export interface Call {
  id: string;
  type: CallType;
  caller: User;
  receiver: User;
  status: CallStatus;
  duration?: number;
  isEncrypted: boolean;
  conversationId?: string;
  createdAt: Date;
}

// File Types
export interface FileInfo {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  expiresAt: Date;
  downloadCount: number;
  maxDownloads: number;
  checksum: string;
  thumbnail?: string;
}

export interface UploadProgress {
  fileId: string;
  fileName: string;
  totalChunks: number;
  uploadedChunks: number;
  progress: number;
  status: 'preparing' | 'uploading' | 'completed' | 'failed' | 'cancelled';
  error?: string;
}

export interface DownloadProgress {
  fileId: string;
  fileName: string;
  totalChunks: number;
  downloadedChunks: number;
  progress: number;
  status: 'preparing' | 'downloading' | 'completed' | 'failed' | 'cancelled';
  error?: string;
}

// Encryption Types
export interface KeyPair {
  publicKey: Uint8Array;
  privateKey: Uint8Array;
}

export interface SignedPreKey {
  id: number;
  publicKey: Uint8Array;
  privateKey: Uint8Array;
  signature: Uint8Array;
}

export interface OneTimePreKey {
  id: number;
  publicKey: Uint8Array;
  privateKey: Uint8Array;
}

export interface UserKeyBundle {
  identityKey: KeyPair;
  signedPreKey: SignedPreKey;
  oneTimePreKeys: OneTimePreKey[];
}

export interface PreKeyBundle {
  identityKey: string;
  signedPreKey: {
    keyId: number;
    publicKey: string;
    signature: string;
  };
  oneTimePreKey?: {
    keyId: number;
    publicKey: string;
  };
}

export interface SessionState {
  sharedSecret: Uint8Array;
  rootKey: Uint8Array;
  sendChainKey: Uint8Array;
  receiveChainKey: Uint8Array;
  sendMessageNumber: number;
  receiveMessageNumber: number;
}

export interface EncryptedPayload {
  ciphertext: string;
  nonce: string;
  sessionData?: {
    ephemeralKey: string;
    oneTimePreKeyId?: number;
    signedPreKeyId: number;
  };
}

// API Response Types
export interface ApiResponse<T> {
  data: T;
  message?: string;
  success: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// Socket Event Types
export interface TypingEvent {
  conversationId: string;
  userId: string;
  isTyping: boolean;
}

export interface PresenceEvent {
  userId: string;
  isOnline: boolean;
  lastSeen?: Date;
}

export interface MessageEvent {
  id: string;
  conversationId: string;
  senderId: string;
  encryptedContent: string;
  nonce: string;
  type: MessageType;
  createdAt: Date;
}

export interface CallEvent {
  callId: string;
  type: CallType;
  caller: User;
  offer?: RTCSessionDescriptionInit;
  answer?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}
