import { openDB, IDBPDatabase } from 'idb';
import type { UserKeyBundle, SessionState } from '@/types';
import { KeyManager } from '../encryption';

const DB_NAME = 'moonchat-secure-storage';
const DB_VERSION = 1;

interface StoredKeyBundle {
  identityKey: {
    publicKey: string;
    privateKey: string;
  };
  signedPreKey: {
    id: number;
    publicKey: string;
    privateKey: string;
    signature: string;
  };
  oneTimePreKeys: Array<{
    id: number;
    publicKey: string;
    privateKey: string;
  }>;
}

interface StoredSession {
  sharedSecret: string;
  rootKey: string;
  sendChainKey: string;
  receiveChainKey: string;
  sendMessageNumber: number;
  receiveMessageNumber: number;
}

let db: IDBPDatabase | null = null;

const getDB = async (): Promise<IDBPDatabase> => {
  if (db) return db;
  
  db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(database) {
      // Keys store
      if (!database.objectStoreNames.contains('keys')) {
        database.createObjectStore('keys');
      }
      
      // Sessions store
      if (!database.objectStoreNames.contains('sessions')) {
        database.createObjectStore('sessions');
      }
      
      // Messages cache store
      if (!database.objectStoreNames.contains('messages')) {
        const messagesStore = database.createObjectStore('messages', { keyPath: 'id' });
        messagesStore.createIndex('conversationId', 'conversationId');
      }
    },
  });
  
  return db;
};

export class SecureStorage {
  static async storeKeys(keys: UserKeyBundle): Promise<void> {
    const database = await getDB();
    
    const storedBundle: StoredKeyBundle = {
      identityKey: {
        publicKey: KeyManager.toBase64(keys.identityKey.publicKey),
        privateKey: KeyManager.toBase64(keys.identityKey.privateKey),
      },
      signedPreKey: {
        id: keys.signedPreKey.id,
        publicKey: KeyManager.toBase64(keys.signedPreKey.publicKey),
        privateKey: KeyManager.toBase64(keys.signedPreKey.privateKey),
        signature: KeyManager.toBase64(keys.signedPreKey.signature),
      },
      oneTimePreKeys: keys.oneTimePreKeys.map(key => ({
        id: key.id,
        publicKey: KeyManager.toBase64(key.publicKey),
        privateKey: KeyManager.toBase64(key.privateKey),
      })),
    };
    
    await database.put('keys', storedBundle, 'userKeys');
  }

  static async getKeys(): Promise<UserKeyBundle | null> {
    const database = await getDB();
    const storedBundle = await database.get('keys', 'userKeys') as StoredKeyBundle | undefined;
    
    if (!storedBundle) return null;
    
    return {
      identityKey: {
        publicKey: KeyManager.fromBase64(storedBundle.identityKey.publicKey),
        privateKey: KeyManager.fromBase64(storedBundle.identityKey.privateKey),
      },
      signedPreKey: {
        id: storedBundle.signedPreKey.id,
        publicKey: KeyManager.fromBase64(storedBundle.signedPreKey.publicKey),
        privateKey: KeyManager.fromBase64(storedBundle.signedPreKey.privateKey),
        signature: KeyManager.fromBase64(storedBundle.signedPreKey.signature),
      },
      oneTimePreKeys: storedBundle.oneTimePreKeys.map(key => ({
        id: key.id,
        publicKey: KeyManager.fromBase64(key.publicKey),
        privateKey: KeyManager.fromBase64(key.privateKey),
      })),
    };
  }

  static async storeSession(userId: string, session: SessionState): Promise<void> {
    const database = await getDB();
    
    const storedSession: StoredSession = {
      sharedSecret: KeyManager.toBase64(session.sharedSecret),
      rootKey: KeyManager.toBase64(session.rootKey),
      sendChainKey: KeyManager.toBase64(session.sendChainKey),
      receiveChainKey: KeyManager.toBase64(session.receiveChainKey),
      sendMessageNumber: session.sendMessageNumber,
      receiveMessageNumber: session.receiveMessageNumber,
    };
    
    await database.put('sessions', storedSession, userId);
  }

  static async getSession(userId: string): Promise<SessionState | null> {
    const database = await getDB();
    const storedSession = await database.get('sessions', userId) as StoredSession | undefined;
    
    if (!storedSession) return null;
    
    return {
      sharedSecret: KeyManager.fromBase64(storedSession.sharedSecret),
      rootKey: KeyManager.fromBase64(storedSession.rootKey),
      sendChainKey: KeyManager.fromBase64(storedSession.sendChainKey),
      receiveChainKey: KeyManager.fromBase64(storedSession.receiveChainKey),
      sendMessageNumber: storedSession.sendMessageNumber,
      receiveMessageNumber: storedSession.receiveMessageNumber,
    };
  }

  static async getSessions(): Promise<Record<string, SessionState>> {
    const database = await getDB();
    const keys = await database.getAllKeys('sessions');
    const sessions: Record<string, SessionState> = {};
    
    for (const key of keys) {
      const session = await this.getSession(key as string);
      if (session) {
        sessions[key as string] = session;
      }
    }
    
    return sessions;
  }

  static async deleteSession(userId: string): Promise<void> {
    const database = await getDB();
    await database.delete('sessions', userId);
  }

  static async removeOneTimeKey(keyId: number): Promise<void> {
    const keys = await this.getKeys();
    if (!keys) return;
    
    keys.oneTimePreKeys = keys.oneTimePreKeys.filter(k => k.id !== keyId);
    await this.storeKeys(keys);
  }

  static async clearAll(): Promise<void> {
    const database = await getDB();
    await database.clear('keys');
    await database.clear('sessions');
    await database.clear('messages');
  }
}
