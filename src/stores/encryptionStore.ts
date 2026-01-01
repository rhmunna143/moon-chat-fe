import { create } from 'zustand';
import { keysApi } from '@/services/api/keys';
import { 
  initSodium, 
  KeyManager, 
  KeyExchange, 
  MessageEncryption,
  SessionManager 
} from '@/services/encryption';
import { SecureStorage } from '@/services/storage';
import type { UserKeyBundle, PreKeyBundle, EncryptedPayload, SessionState } from '@/types';

const ONE_TIME_KEY_COUNT = 10;
const LOW_KEY_THRESHOLD = 5;

interface EncryptionState {
  isInitialized: boolean;
  myKeys: UserKeyBundle | null;
  sessions: Record<string, SessionState>;
  isLoading: boolean;
  error: string | null;

  // Actions
  initialize: () => Promise<void>;
  generateAndUploadKeys: () => Promise<void>;
  encryptMessage: (recipientId: string, plaintext: string) => Promise<EncryptedPayload>;
  decryptMessage: (senderId: string, encrypted: EncryptedPayload) => Promise<string>;
  getSafetyNumber: (contactId: string, theirIdentityKey: string) => string | null;
  replenishKeys: () => Promise<void>;
  clearAll: () => Promise<void>;
}

const sessionManager = new SessionManager();

export const useEncryptionStore = create<EncryptionState>((set, get) => ({
  isInitialized: false,
  myKeys: null,
  sessions: {},
  isLoading: false,
  error: null,

  initialize: async () => {
    if (get().isInitialized) return;

    set({ isLoading: true, error: null });
    try {
      // Initialize libsodium
      await initSodium();

      // Try to load existing keys from IndexedDB
      const storedKeys = await SecureStorage.getKeys();
      
      if (storedKeys) {
        set({ myKeys: storedKeys, isInitialized: true, isLoading: false });
        
        // Load stored sessions
        const storedSessions = await SecureStorage.getSessions();
        set({ sessions: storedSessions });
      } else {
        // Generate new keys
        await get().generateAndUploadKeys();
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to initialize encryption';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  generateAndUploadKeys: async () => {
    set({ isLoading: true, error: null });
    try {
      await initSodium();

      // Generate identity key
      const identityKey = await KeyManager.generateIdentityKeyPair();

      // Generate signed prekey
      const signedPreKey = await KeyManager.generateSignedPreKey(identityKey.privateKey);

      // Generate one-time prekeys
      const oneTimePreKeys = await KeyManager.generateOneTimePreKeys(ONE_TIME_KEY_COUNT);

      const keyBundle: UserKeyBundle = {
        identityKey,
        signedPreKey,
        oneTimePreKeys,
      };

      // Build upload payload - match backend expected format
      const uploadPayload = {
        identityKey: KeyManager.toBase64(identityKey.publicKey),
        signedPreKey: KeyManager.toBase64(signedPreKey.publicKey),
        signedPreKeySignature: KeyManager.toBase64(signedPreKey.signature),
        signedPreKeyId: signedPreKey.id,
        oneTimePreKeys: oneTimePreKeys.map((key) => ({
          keyId: key.id,
          publicKey: KeyManager.toBase64(key.publicKey),
        })),
      };
      
      console.log('Uploading key bundle:', JSON.stringify(uploadPayload, null, 2));

      // Upload to server
      await keysApi.uploadKeyBundle(uploadPayload);

      // Store locally
      await SecureStorage.storeKeys(keyBundle);

      set({ myKeys: keyBundle, isInitialized: true, isLoading: false });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to generate keys';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  encryptMessage: async (recipientId: string, plaintext: string): Promise<EncryptedPayload> => {
    const { myKeys, sessions } = get();
    
    if (!myKeys) {
      throw new Error('Encryption not initialized');
    }

    let session = sessionManager.getSession(recipientId);
    let sessionData: EncryptedPayload['sessionData'];

    if (!session) {
      // Need to establish a new session
      // Fetch recipient's key bundle
      const response = await keysApi.getKeyBundle(recipientId);
      const theirBundle = response.data;

      // Perform X3DH key exchange
      const { sharedSecret, ephemeralPublicKey, usedOneTimeKeyId } = 
        await KeyExchange.initiateSession(myKeys.identityKey, theirBundle);

      // Create session
      session = await sessionManager.createSession(recipientId, sharedSecret);
      
      // Store session
      await SecureStorage.storeSession(recipientId, session);
      set((state) => ({
        sessions: { ...state.sessions, [recipientId]: session! },
      }));

      // Include session establishment data
      sessionData = {
        ephemeralKey: KeyManager.toBase64(ephemeralPublicKey),
        oneTimePreKeyId: usedOneTimeKeyId,
        signedPreKeyId: theirBundle.signedPreKey.keyId,
      };
    }

    // Ratchet to get message key
    const messageKey = await sessionManager.ratchetSendKey(recipientId);

    // Encrypt message
    const { ciphertext, nonce } = await MessageEncryption.encrypt(plaintext, messageKey);

    // Update stored session
    const updatedSession = sessionManager.getSession(recipientId);
    if (updatedSession) {
      await SecureStorage.storeSession(recipientId, updatedSession);
    }

    return {
      ciphertext,
      nonce,
      sessionData,
    };
  },

  decryptMessage: async (senderId: string, encrypted: EncryptedPayload): Promise<string> => {
    const { myKeys, sessions } = get();
    
    if (!myKeys) {
      throw new Error('Encryption not initialized');
    }

    let session = sessionManager.getSession(senderId);

    // If no session and we have session data, establish session
    if (!session && encrypted.sessionData) {
      const ephemeralKey = KeyManager.fromBase64(encrypted.sessionData.ephemeralKey);
      
      // Get sender's identity key (would need to fetch or have cached)
      const senderBundle = await keysApi.getKeyBundle(senderId);
      const senderIdentityKey = KeyManager.fromBase64(senderBundle.data.identityKey);

      // Process X3DH
      const sharedSecret = await KeyExchange.processInitialMessage(
        myKeys,
        senderIdentityKey,
        ephemeralKey,
        encrypted.sessionData.oneTimePreKeyId
      );

      // Create session
      session = await sessionManager.createSession(senderId, sharedSecret);

      // Remove used one-time key
      if (encrypted.sessionData.oneTimePreKeyId !== undefined) {
        await SecureStorage.removeOneTimeKey(encrypted.sessionData.oneTimePreKeyId);
        await keysApi.deleteOneTimeKey(encrypted.sessionData.oneTimePreKeyId);

        // Check if we need to replenish keys
        const currentKeys = await SecureStorage.getKeys();
        if (currentKeys && currentKeys.oneTimePreKeys.length < LOW_KEY_THRESHOLD) {
          get().replenishKeys();
        }
      }

      // Store session
      await SecureStorage.storeSession(senderId, session);
      set((state) => ({
        sessions: { ...state.sessions, [senderId]: session! },
      }));
    }

    if (!session) {
      throw new Error('No session established with sender');
    }

    // Ratchet to get message key
    const messageKey = await sessionManager.ratchetReceiveKey(senderId);

    // Decrypt message
    const plaintext = await MessageEncryption.decrypt(
      { ciphertext: encrypted.ciphertext, nonce: encrypted.nonce },
      messageKey
    );

    // Update stored session
    const updatedSession = sessionManager.getSession(senderId);
    if (updatedSession) {
      await SecureStorage.storeSession(senderId, updatedSession);
    }

    return plaintext;
  },

  getSafetyNumber: (contactId: string, theirIdentityKey: string): string | null => {
    const { myKeys } = get();
    
    if (!myKeys) return null;

    try {
      const theirKey = KeyManager.fromBase64(theirIdentityKey);
      return KeyManager.generateSafetyNumber(myKeys.identityKey.publicKey, theirKey);
    } catch {
      return null;
    }
  },

  replenishKeys: async () => {
    const { myKeys } = get();
    if (!myKeys) return;

    try {
      const currentKeys = await SecureStorage.getKeys();
      if (!currentKeys) return;

      const currentCount = currentKeys.oneTimePreKeys.length;
      const keysNeeded = ONE_TIME_KEY_COUNT - currentCount;
      
      if (keysNeeded <= 0) return;

      // Generate new one-time keys
      const startId = Math.max(...currentKeys.oneTimePreKeys.map((k) => k.id), 0) + 1;
      const newKeys = await KeyManager.generateOneTimePreKeys(keysNeeded, startId);

      // Upload to server
      await keysApi.addOneTimeKeys({
        keys: newKeys.map((key) => ({
          keyId: key.id,
          publicKey: KeyManager.toBase64(key.publicKey),
        })),
      });

      // Update local storage
      currentKeys.oneTimePreKeys = [...currentKeys.oneTimePreKeys, ...newKeys];
      await SecureStorage.storeKeys(currentKeys);
      
      set({ myKeys: currentKeys });
    } catch (error) {
      console.error('Failed to replenish keys:', error);
    }
  },

  clearAll: async () => {
    await SecureStorage.clearAll();
    sessionManager.clearAll();
    set({
      isInitialized: false,
      myKeys: null,
      sessions: {},
    });
  },
}));
