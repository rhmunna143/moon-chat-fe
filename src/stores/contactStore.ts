import { create } from 'zustand';
import { contactsApi } from '@/services/api/contacts';
import type { Contact } from '@/types';

interface ContactState {
  contacts: Contact[];
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchContacts: () => Promise<void>;
  updateContact: (id: string, data: { nickname?: string; isFavorite?: boolean }) => Promise<void>;
  blockContact: (id: string) => Promise<void>;
  unblockContact: (id: string) => Promise<void>;
  verifyContact: (id: string) => Promise<void>;
  deleteContact: (id: string) => Promise<void>;
  addContact: (contact: Contact) => void;
  updatePresence: (userId: string, isOnline: boolean, lastSeen?: Date) => void;
}

export const useContactStore = create<ContactState>((set, get) => ({
  contacts: [],
  isLoading: false,
  error: null,

  fetchContacts: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await contactsApi.getAll();
      set({ contacts: response.data, isLoading: false });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch contacts';
      set({ error: message, isLoading: false });
    }
  },

  updateContact: async (id: string, data: { nickname?: string; isFavorite?: boolean }) => {
    try {
      const response = await contactsApi.update(id, data);
      set((state) => ({
        contacts: state.contacts.map((c) =>
          c.id === id ? response.data : c
        ),
      }));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to update contact';
      set({ error: message });
      throw error;
    }
  },

  blockContact: async (id: string) => {
    try {
      const response = await contactsApi.block(id);
      set((state) => ({
        contacts: state.contacts.map((c) =>
          c.id === id ? response.data : c
        ),
      }));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to block contact';
      set({ error: message });
      throw error;
    }
  },

  unblockContact: async (id: string) => {
    try {
      const response = await contactsApi.unblock(id);
      set((state) => ({
        contacts: state.contacts.map((c) =>
          c.id === id ? response.data : c
        ),
      }));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to unblock contact';
      set({ error: message });
      throw error;
    }
  },

  verifyContact: async (id: string) => {
    try {
      const response = await contactsApi.verify(id);
      set((state) => ({
        contacts: state.contacts.map((c) =>
          c.id === id ? response.data : c
        ),
      }));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to verify contact';
      set({ error: message });
      throw error;
    }
  },

  deleteContact: async (id: string) => {
    try {
      await contactsApi.delete(id);
      set((state) => ({
        contacts: state.contacts.filter((c) => c.id !== id),
      }));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to delete contact';
      set({ error: message });
      throw error;
    }
  },

  addContact: (contact: Contact) => {
    set((state) => ({
      contacts: [...state.contacts, contact],
    }));
  },

  updatePresence: (userId: string, isOnline: boolean, lastSeen?: Date) => {
    set((state) => ({
      contacts: state.contacts.map((c) =>
        c.user.id === userId
          ? { ...c, user: { ...c.user, isOnline, lastSeen } }
          : c
      ),
    }));
  },
}));
