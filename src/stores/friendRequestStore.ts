import { create } from 'zustand';
import { friendRequestsApi } from '@/services/api/friendRequests';
import type { FriendRequest, Contact } from '@/types';

interface FriendRequestState {
  received: FriendRequest[];
  sent: FriendRequest[];
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchRequests: () => Promise<void>;
  sendRequest: (phone: string, message?: string) => Promise<void>;
  acceptRequest: (id: string) => Promise<Contact>;
  rejectRequest: (id: string) => Promise<void>;
  cancelRequest: (id: string) => Promise<void>;
  addReceivedRequest: (request: FriendRequest) => void;
  removeRequest: (id: string) => void;
}

export const useFriendRequestStore = create<FriendRequestState>((set, get) => ({
  received: [],
  sent: [],
  isLoading: false,
  error: null,

  fetchRequests: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await friendRequestsApi.getAll();
      set({
        received: response.data.received,
        sent: response.data.sent,
        isLoading: false,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch friend requests';
      set({ error: message, isLoading: false });
    }
  },

  sendRequest: async (phone: string, message?: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await friendRequestsApi.send({ phoneNumber: phone, message });
      set((state) => ({
        sent: [...state.sent, response.data],
        isLoading: false,
      }));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to send friend request';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  acceptRequest: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await friendRequestsApi.accept(id);
      set((state) => ({
        received: state.received.filter((r) => r.id !== id),
        isLoading: false,
      }));
      return response.data;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to accept request';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  rejectRequest: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      await friendRequestsApi.reject(id);
      set((state) => ({
        received: state.received.filter((r) => r.id !== id),
        isLoading: false,
      }));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to reject request';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  cancelRequest: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      await friendRequestsApi.cancel(id);
      set((state) => ({
        sent: state.sent.filter((r) => r.id !== id),
        isLoading: false,
      }));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to cancel request';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  addReceivedRequest: (request: FriendRequest) => {
    set((state) => ({
      received: [request, ...state.received],
    }));
  },

  removeRequest: (id: string) => {
    set((state) => ({
      received: state.received.filter((r) => r.id !== id),
      sent: state.sent.filter((r) => r.id !== id),
    }));
  },
}));
