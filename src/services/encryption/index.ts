import nacl from 'tweetnacl';
import { encodeBase64, decodeBase64, encodeUTF8, decodeUTF8 } from 'tweetnacl-util';
import type { KeyPair, SignedPreKey, OneTimePreKey, UserKeyBundle, PreKeyBundle, SessionState, EncryptedPayload } from '@/types';

// Initialize - no async initialization needed for tweetnacl
let initialized = false;

export const initSodium = async (): Promise<void> => {
  // tweetnacl doesn't require initialization, but we keep this for API compatibility
  initialized = true;
};

export const isSodiumReady = (): boolean => {
  return true; // tweetnacl is always ready
};

// Helper function for hashing (using nacl.hash which returns SHA-512, we take first 32 bytes)
const hash32 = (data: Uint8Array): Uint8Array => {
  const fullHash = nacl.hash(data);
  return fullHash.slice(0, 32);
};

// Helper to concatenate Uint8Arrays
const concatArrays = (...arrays: Uint8Array[]): Uint8Array => {
  const totalLength = arrays.reduce((sum, arr) => sum + arr.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const arr of arrays) {
    result.set(arr, offset);
    offset += arr.length;
  }
  return result;
};

// Helper function for keyed hash (HMAC-like using hash)
const keyedHash = (data: Uint8Array, key: Uint8Array): Uint8Array => {
  const combined = concatArrays(data, key);
  return hash32(combined);
};

// Key Manager - Handles key generation and conversion
export class KeyManager {
  static async generateIdentityKeyPair(): Promise<KeyPair> {
    const keyPair = nacl.box.keyPair();
    return {
      publicKey: keyPair.publicKey,
      privateKey: keyPair.secretKey,
    };
  }

  static async generateSigningKeyPair(): Promise<{ publicKey: Uint8Array; privateKey: Uint8Array }> {
    const keyPair = nacl.sign.keyPair();
    return {
      publicKey: keyPair.publicKey,
      privateKey: keyPair.secretKey,
    };
  }

  static async generateSignedPreKey(identityPrivateKey: Uint8Array, keyId: number = 1): Promise<SignedPreKey> {
    const keyPair = nacl.box.keyPair();
    
    // For signing, we need a signing key. We derive one from the identity key
    const signingKey = nacl.sign.keyPair.fromSeed(identityPrivateKey.slice(0, 32));
    const signature = nacl.sign.detached(keyPair.publicKey, signingKey.secretKey);
    
    return {
      id: keyId,
      publicKey: keyPair.publicKey,
      privateKey: keyPair.secretKey,
      signature,
    };
  }

  static async generateOneTimePreKeys(count: number, startId: number = 1): Promise<OneTimePreKey[]> {
    const keys: OneTimePreKey[] = [];
    
    for (let i = 0; i < count; i++) {
      const keyPair = nacl.box.keyPair();
      keys.push({
        id: startId + i,
        publicKey: keyPair.publicKey,
        privateKey: keyPair.secretKey,
      });
    }
    
    return keys;
  }

  static toBase64(bytes: Uint8Array): string {
    return encodeBase64(bytes);
  }

  static fromBase64(base64: string): Uint8Array {
    return decodeBase64(base64);
  }

  static generateSafetyNumber(key1: Uint8Array, key2: Uint8Array): string {
    const combined = new Uint8Array(key1.length + key2.length);
    combined.set(key1, 0);
    combined.set(key2, key1.length);
    const hashResult = hash32(combined);
    
    // Convert to readable format (groups of 5 digits)
    let result = '';
    for (let i = 0; i < hashResult.length; i += 2) {
      const num = (hashResult[i] << 8) | hashResult[i + 1];
      result += num.toString().padStart(5, '0') + ' ';
    }
    
    return result.trim();
  }
}

// Key Exchange - X3DH Protocol
export class KeyExchange {
  static async initiateSession(
    myIdentityKey: KeyPair,
    theirBundle: PreKeyBundle
  ): Promise<{ sharedSecret: Uint8Array; ephemeralPublicKey: Uint8Array; usedOneTimeKeyId?: number }> {
    // Generate ephemeral key pair
    const ephemeralKeyPair = nacl.box.keyPair();
    
    // Convert their keys from base64
    const theirIdentityKey = KeyManager.fromBase64(theirBundle.identityKey);
    const theirSignedPreKey = KeyManager.fromBase64(theirBundle.signedPreKey.publicKey);
    
    // DH1: My identity key, Their signed prekey
    const dh1 = nacl.scalarMult(myIdentityKey.privateKey, theirSignedPreKey);
    
    // DH2: My ephemeral key, Their identity key
    const dh2 = nacl.scalarMult(ephemeralKeyPair.secretKey, theirIdentityKey);
    
    // DH3: My ephemeral key, Their signed prekey
    const dh3 = nacl.scalarMult(ephemeralKeyPair.secretKey, theirSignedPreKey);
    
    let sharedSecret: Uint8Array;
    let usedOneTimeKeyId: number | undefined;
    
    // DH4: If they have a one-time prekey
    if (theirBundle.oneTimePreKey) {
      const theirOneTimeKey = KeyManager.fromBase64(theirBundle.oneTimePreKey.publicKey);
      const dh4 = nacl.scalarMult(ephemeralKeyPair.secretKey, theirOneTimeKey);
      
      // Combine all DH results
      const combined = concatArrays(dh1, dh2, dh3, dh4);
      sharedSecret = hash32(combined);
      usedOneTimeKeyId = theirBundle.oneTimePreKey.keyId;
    } else {
      const combined = concatArrays(dh1, dh2, dh3);
      sharedSecret = hash32(combined);
    }
    
    return {
      sharedSecret,
      ephemeralPublicKey: ephemeralKeyPair.publicKey,
      usedOneTimeKeyId,
    };
  }

  static async processInitialMessage(
    myKeys: UserKeyBundle,
    theirIdentityKey: Uint8Array,
    ephemeralKey: Uint8Array,
    oneTimePreKeyId?: number
  ): Promise<Uint8Array> {
    // DH1: Their identity key, My signed prekey
    const dh1 = nacl.scalarMult(myKeys.signedPreKey.privateKey, theirIdentityKey);
    
    // DH2: Their ephemeral key, My identity key
    const dh2 = nacl.scalarMult(myKeys.identityKey.privateKey, ephemeralKey);
    
    // DH3: Their ephemeral key, My signed prekey
    const dh3 = nacl.scalarMult(myKeys.signedPreKey.privateKey, ephemeralKey);
    
    let sharedSecret: Uint8Array;
    
    // DH4: If one-time prekey was used
    if (oneTimePreKeyId !== undefined) {
      const oneTimeKey = myKeys.oneTimePreKeys.find(k => k.id === oneTimePreKeyId);
      if (oneTimeKey) {
        const dh4 = nacl.scalarMult(oneTimeKey.privateKey, ephemeralKey);
        const combined = concatArrays(dh1, dh2, dh3, dh4);
        sharedSecret = hash32(combined);
      } else {
        throw new Error('One-time prekey not found');
      }
    } else {
      const combined = concatArrays(dh1, dh2, dh3);
      sharedSecret = hash32(combined);
    }
    
    return sharedSecret;
  }
}

// Message Encryption - NaCl SecretBox (XSalsa20-Poly1305)
export class MessageEncryption {
  static async encrypt(plaintext: string, key: Uint8Array): Promise<{ ciphertext: string; nonce: string }> {
    // Generate random nonce
    const nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
    
    // Encrypt
    const messageBytes = decodeUTF8(plaintext);
    const ciphertext = nacl.secretbox(messageBytes, nonce, key);
    
    return {
      ciphertext: KeyManager.toBase64(ciphertext),
      nonce: KeyManager.toBase64(nonce),
    };
  }

  static async decrypt(encrypted: { ciphertext: string; nonce: string }, key: Uint8Array): Promise<string> {
    const ciphertext = KeyManager.fromBase64(encrypted.ciphertext);
    const nonce = KeyManager.fromBase64(encrypted.nonce);
    
    const plaintext = nacl.secretbox.open(ciphertext, nonce, key);
    
    if (!plaintext) {
      throw new Error('Decryption failed');
    }
    
    return encodeUTF8(plaintext);
  }
}

// File Encryption
export class FileEncryption {
  static generateFileKey(): Uint8Array {
    return nacl.randomBytes(nacl.secretbox.keyLength);
  }

  static async encryptChunk(
    chunk: ArrayBuffer,
    key: Uint8Array,
    index: number
  ): Promise<{ data: Uint8Array; nonce: Uint8Array }> {
    // Generate nonce with index prefix for uniqueness
    const nonceData = new Uint8Array(nacl.secretbox.nonceLength);
    const view = new DataView(nonceData.buffer);
    view.setUint32(0, index, true);
    
    // Add randomness to rest of nonce
    const randomPart = nacl.randomBytes(nacl.secretbox.nonceLength - 4);
    nonceData.set(randomPart, 4);
    
    const encrypted = nacl.secretbox(new Uint8Array(chunk), nonceData, key);
    
    return {
      data: encrypted,
      nonce: nonceData,
    };
  }

  static async decryptChunk(
    encrypted: ArrayBuffer,
    nonce: Uint8Array,
    key: Uint8Array
  ): Promise<ArrayBuffer> {
    const decrypted = nacl.secretbox.open(new Uint8Array(encrypted), nonce, key);
    
    if (!decrypted) {
      throw new Error('Chunk decryption failed');
    }
    
    // Create a proper ArrayBuffer from the Uint8Array
    return decrypted.slice().buffer;
  }
}

// Session Management
export class SessionManager {
  private sessions: Map<string, SessionState> = new Map();

  async createSession(userId: string, sharedSecret: Uint8Array): Promise<SessionState> {
    // Derive root key and chain keys from shared secret
    const rootKey = keyedHash(sharedSecret, decodeUTF8('root'));
    const sendChainKey = keyedHash(sharedSecret, decodeUTF8('send'));
    const receiveChainKey = keyedHash(sharedSecret, decodeUTF8('receive'));
    
    const session: SessionState = {
      sharedSecret,
      rootKey,
      sendChainKey,
      receiveChainKey,
      sendMessageNumber: 0,
      receiveMessageNumber: 0,
    };
    
    this.sessions.set(userId, session);
    return session;
  }

  getSession(userId: string): SessionState | undefined {
    return this.sessions.get(userId);
  }

  async ratchetSendKey(userId: string): Promise<Uint8Array> {
    const session = this.sessions.get(userId);
    
    if (!session) {
      throw new Error('Session not found');
    }
    
    // Derive message key from chain key
    const messageKey = keyedHash(session.sendChainKey, decodeUTF8('msg'));
    
    // Ratchet chain key
    session.sendChainKey = keyedHash(session.sendChainKey, decodeUTF8('chain'));
    session.sendMessageNumber++;
    
    return messageKey;
  }

  async ratchetReceiveKey(userId: string): Promise<Uint8Array> {
    const session = this.sessions.get(userId);
    
    if (!session) {
      throw new Error('Session not found');
    }
    
    // Derive message key from chain key
    const messageKey = keyedHash(session.receiveChainKey, decodeUTF8('msg'));
    
    // Ratchet chain key
    session.receiveChainKey = keyedHash(session.receiveChainKey, decodeUTF8('chain'));
    session.receiveMessageNumber++;
    
    return messageKey;
  }

  clearSession(userId: string): void {
    this.sessions.delete(userId);
  }

  clearAll(): void {
    this.sessions.clear();
  }
}
