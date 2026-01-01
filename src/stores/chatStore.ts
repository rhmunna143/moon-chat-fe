import { create } from 'zustand';
import { conversationsApi } from '@/services/api/conversations';
import type { Conversation, Message } from '@/types';

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchConversations: () => Promise<void>;
  setActiveConversation: (id: string | null) => void;
  createConversation: (participantId: string) => Promise<Conversation>;
  createGroupConversation: (participantIds: string[], groupName: string, groupAvatar?: string) => Promise<Conversation>;
  updateLastMessage: (conversationId: string, message: Message) => void;
  incrementUnread: (conversationId: string) => void;
  clearUnread: (conversationId: string) => void;
  updateConversation: (conversation: Conversation) => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  activeConversationId: null,
  isLoading: false,
  error: null,

  fetchConversations: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await conversationsApi.getAll();
      set({ 
        conversations: response.data.sort((a, b) => 
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        ),
        isLoading: false 
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch conversations';
      set({ error: message, isLoading: false });
    }
  },

  setActiveConversation: (id: string | null) => {
    set({ activeConversationId: id });
    if (id) {
      // Clear unread when opening conversation
      get().clearUnread(id);
    }
  },

  createConversation: async (participantId: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await conversationsApi.create({
        type: 'private',
        participantId,
      });
      
      const newConversation = response.data;
      set((state) => ({
        conversations: [newConversation, ...state.conversations],
        isLoading: false,
      }));
      
      return newConversation;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to create conversation';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  createGroupConversation: async (participantIds: string[], groupName: string, groupAvatar?: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await conversationsApi.create({
        type: 'group',
        participantIds,
        groupName,
        groupAvatar,
      });
      
      const newConversation = response.data;
      set((state) => ({
        conversations: [newConversation, ...state.conversations],
        isLoading: false,
      }));
      
      return newConversation;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to create group';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  updateLastMessage: (conversationId: string, message: Message) => {
    set((state) => ({
      conversations: state.conversations.map((conv) =>
        conv.id === conversationId
          ? { ...conv, lastMessage: message, updatedAt: new Date() }
          : conv
      ).sort((a, b) => 
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      ),
    }));
  },

  incrementUnread: (conversationId: string) => {
    set((state) => ({
      conversations: state.conversations.map((conv) =>
        conv.id === conversationId
          ? { ...conv, unreadCount: conv.unreadCount + 1 }
          : conv
      ),
    }));
  },

  clearUnread: (conversationId: string) => {
    set((state) => ({
      conversations: state.conversations.map((conv) =>
        conv.id === conversationId
          ? { ...conv, unreadCount: 0 }
          : conv
      ),
    }));
  },

  updateConversation: (conversation: Conversation) => {
    set((state) => ({
      conversations: state.conversations.map((conv) =>
        conv.id === conversation.id ? conversation : conv
      ),
    }));
  },
}));
