# MoonChat Frontend PRD v1.0 (Complete)
## Author: Rabbi Haque Munna | Supervisor: Brozolal Mondol

---

## Quick Reference

| Item | Value |
|------|-------|
| **Stack** | Next.js 14, TypeScript, Tailwind, Zustand |
| **Encryption** | libsodium (X25519, XChaCha20-Poly1305) |
| **Real-time** | Socket.io |
| **Calls** | WebRTC + Simple-Peer |

---

## 1. Project Structure

```
moonchat-frontend/
├── src/
│   ├── app/                      # Next.js pages
│   │   ├── (auth)/login, register, verify-otp
│   │   ├── (main)/chat, contacts, friend-requests, calls, settings
│   │   └── call/[callId]
│   ├── components/
│   │   ├── ui/                   # Button, Input, Modal, Avatar, etc.
│   │   ├── chat/                 # ChatWindow, MessageBubble, MessageInput
│   │   ├── files/                # FileUploader, FileDownloader, FileProgress
│   │   ├── calls/                # VideoCall, AudioCall, CallControls
│   │   ├── friend-requests/      # SendRequestModal, RequestList
│   │   └── security/             # KeyVerification, SecurityCode
│   ├── hooks/                    # useAuth, useSocket, useEncryption, etc.
│   ├── stores/                   # Zustand stores
│   ├── services/
│   │   ├── api/                  # REST API clients
│   │   ├── socket/               # Socket. io handlers
│   │   ├── encryption/           # E2EE implementation
│   │   ├── webrtc/               # Call management
│   │   └── files/                # Chunked upload/download
│   ├── types/                    # TypeScript interfaces
│   └── utils/                    # Helpers
```

---

## 2. Dependencies

```json
{
  "next": "^14.1.0",
  "react":  "^18.2.0",
  "typescript": "^5.3.0",
  "tailwindcss": "^3.4.0",
  "zustand": "^4.5.0",
  "socket.io-client": "^4.7.0",
  "simple-peer": "^9.11.0",
  "libsodium-wrappers": "^0.7.13",
  "axios": "^1.6.0",
  "react-hook-form": "^7.50.0",
  "zod": "^3.22.0",
  "lucide-react":  "^0.320.0",
  "date-fns": "^3.3.0",
  "idb":  "^8.0.0"
}
```

---

## 3. Core Types

```typescript
// User
interface User {
  id: string;
  phoneNumber: string;
  name:  string;
  avatar?: string;
  about?: string;
  isOnline:  boolean;
  lastSeen?:  Date;
}

// Message (E2EE)
interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  type: 'text' | 'image' | 'video' | 'audio' | 'document' | 'large_file';
  encryptedContent: string;  // Server stores
  nonce: string;
  content?:  string;          // Client decrypts
  fileInfo?: FileInfo;
  status: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  createdAt: Date;
}

// Friend Request
interface FriendRequest {
  id: string;
  sender: User;
  receiverPhone: string;
  status: 'pending' | 'accepted' | 'rejected' | 'blocked';
  message?: string;
  createdAt: Date;
}

// Contact
interface Contact {
  id:  string;
  user: User;
  nickname?:  string;
  isFavorite:  boolean;
  isBlocked:  boolean;
  isVerified: boolean;  // E2EE verified
}

// Call
interface Call {
  id: string;
  type: 'audio' | 'video';
  caller: User;
  receiver: User;
  status: 'initiating' | 'ringing' | 'ongoing' | 'ended' | 'missed' | 'rejected';
  duration?:  number;
  isEncrypted: boolean;
}

// File (Zero-Storage)
interface FileInfo {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  expiresAt: Date;
  downloadCount: number;
  maxDownloads:  number;
  checksum:  string;
}

// Encryption Keys
interface UserKeyBundle {
  identityKey: { publicKey:  Uint8Array; privateKey:  Uint8Array };
  signedPreKey: { id: number; publicKey: Uint8Array; privateKey: Uint8Array; signature: Uint8Array };
  oneTimePreKeys: Array<{ id: number; publicKey: Uint8Array; privateKey: Uint8Array }>;
}
```

---

## 4.  Zustand Stores

### Auth Store
```typescript
interface AuthStore {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  
  sendOTP: (phone: string, type: 'login' | 'registration') => Promise<void>;
  verifyOTP: (phone:  string, code: string, type:  string) => Promise<void>;
  register: (data: { phone: string; code: string; name: string }) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<void>;
}
```

### Chat Store
```typescript
interface ChatStore {
  conversations: Conversation[];
  activeConversationId: string | null;
  
  fetchConversations: () => Promise<void>;
  setActiveConversation: (id:  string | null) => void;
  createConversation: (participantId: string) => Promise<Conversation>;
  updateLastMessage: (conversationId: string, message: any) => void;
  incrementUnread: (conversationId: string) => void;
  clearUnread: (conversationId: string) => void;
}
```

### Message Store
```typescript
interface MessageStore {
  messages:  Record<string, Message[]>;
  
  fetchMessages: (conversationId: string) => Promise<void>;
  sendMessage: (conversationId: string, content: string) => Promise<void>;
  receiveMessage: (encryptedPayload: any) => Promise<void>;
  markAsRead: (conversationId: string, messageIds:  string[]) => Promise<void>;
}
```

### Encryption Store
```typescript
interface EncryptionStore {
  isInitialized: boolean;
  myKeys: UserKeyBundle | null;
  sessions: Record<string, SessionState>;
  
  initialize: () => Promise<void>;
  generateAndUploadKeys: () => Promise<void>;
  encryptMessage: (recipientId: string, plaintext: string) => Promise<EncryptedPayload>;
  decryptMessage:  (senderId: string, encrypted: EncryptedPayload) => Promise<string>;
  getSafetyNumber: (contactId: string) => string | null;
}
```

### Friend Request Store
```typescript
interface FriendRequestStore {
  received: FriendRequest[];
  sent: FriendRequest[];
  
  fetchRequests: () => Promise<void>;
  sendRequest: (phone: string, message?: string) => Promise<void>;
  acceptRequest: (id: string) => Promise<void>;
  rejectRequest: (id: string) => Promise<void>;
  cancelRequest: (id:  string) => Promise<void>;
}
```

### Call Store
```typescript
interface CallStore {
  activeCall: Call | null;
  incomingCall: Call | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isMuted: boolean;
  isVideoOff: boolean;
  
  initiateCall: (userId: string, type: 'audio' | 'video') => Promise<void>;
  answerCall: () => Promise<void>;
  rejectCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  toggleVideo: () => void;
}
```

### File Store
```typescript
interface FileStore {
  uploads: Record<string, UploadProgress>;
  downloads: Record<string, DownloadProgress>;
  
  startUpload: (file: File, conversationId: string) => Promise<{ fileId: string; fileKey:  Uint8Array }>;
  cancelUpload: (fileId: string) => void;
  startDownload: (fileId: string, fileKey: Uint8Array, token: string) => Promise<void>;
  cancelDownload: (fileId: string) => void;
}
```

---

## 5. API Endpoints

```typescript
// Auth
POST /api/auth/send-otp          { phoneNumber, type }
POST /api/auth/verify-otp        { phoneNumber, code, type }
POST /api/auth/register          { phoneNumber, code, name, avatar?  }
POST /api/auth/logout
GET  /api/users/me
PUT  /api/users/me               { name?, about?, avatar? }

// Keys (E2EE)
POST /api/keys/bundle            { identityKey, signedPreKey, oneTimePreKeys }
GET  /api/keys/bundle/:userId
POST /api/keys/onetime           { keys:  [] }
DELETE /api/keys/onetime/: id

// Friend Requests
GET  /api/friend-requests
POST /api/friend-requests        { receiverPhone, message?  }
PUT  /api/friend-requests/:id/accept
PUT  /api/friend-requests/: id/reject
DELETE /api/friend-requests/:id

// Contacts
GET  /api/contacts
PUT  /api/contacts/:id           { nickname?  }
PUT  /api/contacts/:id/block
PUT  /api/contacts/: id/verify

// Conversations
GET  /api/conversations
POST /api/conversations          { participantIds, type?  }
GET  /api/conversations/:id
GET  /api/conversations/:id/messages? page=1

// Messages
POST /api/messages               { conversationId, encryptedContent, nonce, type }
PUT  /api/messages/:id/read
DELETE /api/messages/: id

// Files (Zero-Storage)
POST /api/files/init             { fileName, fileSize, mimeType, totalChunks, expiryHours?, maxDownloads? }
POST /api/files/: id/chunk        FormData { chunk, chunkIndex, nonce }
POST /api/files/:id/complete     { checksum }
GET  /api/files/:id
GET  /api/files/:id/chunk/:index? token=xxx
POST /api/files/:id/downloaded

// Calls
POST /api/calls                  { receiverId, type }
PUT  /api/calls/:id              { status, startedAt?, endedAt? }
GET  /api/calls/history
```

---

## 6. Socket Events

```typescript
// Chat
'message: send'      -> { conversationId, encryptedContent, nonce, type }
'message:new'       <- { id, conversationId, senderId, encryptedContent, nonce, type }
'message:read'      -> { messageIds }
'message:read'      <- { messageIds, readBy }
'typing:start'      -> { conversationId }
'typing:stop'       -> { conversationId }
'typing:update'     <- { conversationId, userId, isTyping }

// Presence
'user:online'       <- { userId }
'user:offline'      <- { userId, lastSeen }

// Calls
'call:initiate'     -> { receiverId, type, offer }
'call:incoming'     <- { call, offer }
'call:answer'       -> { callId, answer }
'call: accepted'     <- { callId, answer }
'call:reject'       -> { callId }
'call:rejected'     <- { callId }
'call:end'          -> { callId }
'call:ended'        <- { callId, duration }
'call:ice-candidate' <-> { callId, candidate }

// Files
'file:ready'        <- { fileId, conversationId }
'file:downloaded'   <- { fileId }
'file:expired'      <- { fileId }

// Friend Requests
'friend-request:new'      <- FriendRequest
'friend-request:accepted' <- { requestId, contact }
'friend-request:rejected' <- { requestId }

// Keys
'key:changed'       <- { userId }
'keys:low'          <- { remaining }
```

---

## 7. Encryption Service

```typescript
// Key Generation (libsodium)
class KeyManager {
  generateIdentityKeyPair(): Promise<KeyPair>;
  generateSignedPreKey(identityPrivateKey: Uint8Array): Promise<SignedPreKey>;
  generateOneTimePreKeys(count: number): Promise<OneTimePreKey[]>;
  toBase64(bytes: Uint8Array): string;
  fromBase64(base64: string): Uint8Array;
  generateSafetyNumber(key1: Uint8Array, key2: Uint8Array): string;
}

// Key Exchange (X3DH)
class KeyExchange {
  initiateSession(myIdentityKey: KeyPair, theirBundle: PreKeyBundle): Promise<SharedSecret>;
  processInitialMessage(myKeys: UserKeyBundle, theirData: X3DHData): Promise<SharedSecret>;
}

// Message Encryption (XChaCha20-Poly1305)
class MessageEncryption {
  encrypt(plaintext: string, key: Uint8Array): Promise<{ ciphertext: string; nonce: string }>;
  decrypt(encrypted: { ciphertext: string; nonce: string }, key:  Uint8Array): Promise<string>;
}

// File Encryption
class FileEncryption {
  generateFileKey(): Uint8Array;
  encryptChunk(chunk: ArrayBuffer, key: Uint8Array, index: number): Promise<{ data: ArrayBuffer; nonce:  Uint8Array }>;
  decryptChunk(encrypted: ArrayBuffer, nonce: Uint8Array, key: Uint8Array): Promise<ArrayBuffer>;
}

// Secure Storage (IndexedDB)
class SecureStorage {
  storeKeys(keys: UserKeyBundle): Promise<void>;
  getKeys(): Promise<UserKeyBundle | null>;
  storeSession(userId: string, session: SessionState): Promise<void>;
  getSessions(): Promise<Record<string, SessionState>>;
  clearAll(): Promise<void>;
}
```

---

## 8. File Service (Zero-Storage)

```typescript
const FILE_CONFIG = {
  maxFileSize: 2 * 1024 * 1024 * 1024,  // 2GB
  chunkSize: 5 * 1024 * 1024,            // 5MB
  defaultExpiryHours: 24,
  maxDownloads: 1
};

class ChunkedUpload {
  static async upload(file: File, options: {
    expiryHours?: number;
    maxDownloads?: number;
    onProgress?: (progress: UploadProgress) => void;
  }): Promise<{ fileId: string; fileKey: Uint8Array }> {
    // 1. Generate file encryption key
    // 2. Init upload on server
    // 3. For each chunk:  encrypt -> upload
    // 4. Complete upload with checksum
    // 5. Return fileId and fileKey (key goes in encrypted message)
  }
}

class ChunkedDownload {
  static async download(fileId: string, fileKey: Uint8Array, token: string, options: {
    onProgress?: (progress: DownloadProgress) => void;
  }): Promise<void> {
    // 1. Get file info
    // 2. For each chunk: download -> decrypt
    // 3. Assemble chunks
    // 4. Verify checksum
    // 5. Save file
    // 6. Confirm download (triggers server cleanup)
  }
}
```

---

## 9. WebRTC Service

```typescript
const webrtcConfig:  RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls:  'stun:stun1.l.google.com:19302' },
    { urls: process.env.NEXT_PUBLIC_TURN_URL, username: 'x', credential: 'y' }
  ]
};

class CallManager {
  static startCall(userId: string, type:  'audio' | 'video'): Promise<Call>;
  static answerCall(callId: string): Promise<void>;
  static rejectCall(callId: string): void;
  static endCall(): void;
  static handleOffer(offer: RTCSessionDescriptionInit): void;
  static handleAnswer(answer: RTCSessionDescriptionInit): void;
  static handleIceCandidate(candidate: RTCIceCandidateInit): void;
  static toggleMute(): void;
  static toggleVideo(): void;
  static getVerificationWords(): string[];  // For call encryption verification
}
```

---

## 10. Environment Variables

```env
NEXT_PUBLIC_APP_NAME=MoonChat
NEXT_PUBLIC_API_URL=http://localhost:1337/api
NEXT_PUBLIC_SOCKET_URL=http://localhost:1337
NEXT_PUBLIC_TURN_URL=turn:turn.example.com:3478
NEXT_PUBLIC_MAX_FILE_SIZE=2147483648
NEXT_PUBLIC_FILE_CHUNK_SIZE=5242880
```

---

## 11. Development Phases

| Phase | Weeks | Tasks |
|-------|-------|-------|
| 1. Foundation | 1-2 | Next.js, UI components, Auth |
| 2. Encryption | 3-4 | libsodium, keys, X3DH |
| 3. Social | 5-6 | Friend requests, contacts |
| 4. Chat | 7-8 | Socket.io, encrypted messaging |
| 5. Files | 9-10 | Chunked upload/download |
| 6. Calls | 11-12 | WebRTC audio/video |
| 7. Polish | 13-14 | Dark mode, testing |

---

## 12. Copilot Prompts

```
"Create the useEncryption hook for MoonChat using libsodium with X25519 key exchange"
"Build the MessageBubble component that decrypts and displays encrypted messages"
"Implement the ChunkedUpload service with encryption and progress tracking"
"Create the VideoCall component with WebRTC peer connection"
"Build the SendFriendRequestModal with phone validation"
```

---

**Version 1.0.0 | Rabbi Haque Munna | Brozolal Mondol**