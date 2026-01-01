import { create } from 'zustand';
import { conversationsApi } from '@/services/api/conversations';
import { messagesApi } from '@/services/api/messages';
import { socketService } from '@/services/socket';
import type { Message, MessageType, EncryptedPayload } from '@/types';

interface MessageState {
  messages: Record<string, Message[]>;
  isLoading: boolean;
  error: string | null;
  typingUsers: Record<string, string[]>; // conversationId -> userIds

  // Actions
  fetchMessages: (conversationId: string, page?: number) => Promise<void>;
  sendMessage: (conversationId: string, encryptedContent: string, nonce: string, type?: MessageType) => Promise<Message>;
  addMessage: (conversationId: string, message: Message) => void;
  updateMessageStatus: (messageId: string, status: Message['status']) => void;
  markAsRead: (conversationId: string, messageIds: string[]) => Promise<void>;
  deleteMessage: (conversationId: string, messageId: string) => Promise<void>;
  setTyping: (conversationId: string, userId: string, isTyping: boolean) => void;
  clearMessages: (conversationId: string) => void;
}

export const useMessageStore = create<MessageState>((set, get) => ({
  messages: {},
  isLoading: false,
  error: null,
  typingUsers: {},

  fetchMessages: async (conversationId: string, page: number = 1) => {
    set({ isLoading: true, error: null });
    try {
      const response = await conversationsApi.getMessages(conversationId, page);
      
      set((state) => ({
        messages: {
          ...state.messages,
          [conversationId]: page === 1 
            ? response.data 
            : [...(state.messages[conversationId] || []), ...response.data],
        },
        isLoading: false,
      }));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch messages';
      set({ error: message, isLoading: false });
    }
  },

  sendMessage: async (conversationId: string, encryptedContent: string, nonce: string, type: MessageType = 'text') => {
    // Optimistically add message
    const tempId = `temp-${Date.now()}`;
    const tempMessage: Message = {
      id: tempId,
      conversationId,
      senderId: 'me', // Will be replaced
      type,
      encryptedContent,
      nonce,
      status: 'sending',
      createdAt: new Date(),
    };

    set((state) => ({
      messages: {
        ...state.messages,
        [conversationId]: [...(state.messages[conversationId] || []), tempMessage],
      },
    }));

    try {
      // Send via API
      const response = await messagesApi.send({
        conversationId,
        type,
        encryptedContent,
        nonce,
      });

      // Also emit via socket for real-time
      socketService.sendMessage({
        conversationId,
        encryptedContent,
        nonce,
        type,
      });

      // Replace temp message with real one
      set((state) => ({
        messages: {
          ...state.messages,
          [conversationId]: state.messages[conversationId].map((msg) =>
            msg.id === tempId ? { ...response.data, status: 'sent' as const } : msg
          ),
        },
      }));

      return response.data;
    } catch (error) {
      // Mark as failed
      set((state) => ({
        messages: {
          ...state.messages,
          [conversationId]: state.messages[conversationId].map((msg) =>
            msg.id === tempId ? { ...msg, status: 'failed' as const } : msg
          ),
        },
      }));
      throw error;
    }
  },

  addMessage: (conversationId: string, message: Message) => {
    set((state) => {
      const existingMessages = state.messages[conversationId] || [];
      // Avoid duplicates
      if (existingMessages.some((m) => m.id === message.id)) {
        return state;
      }
      return {
        messages: {
          ...state.messages,
          [conversationId]: [...existingMessages, message],
        },
      };
    });
  },

  updateMessageStatus: (messageId: string, status: Message['status']) => {
    set((state) => {
      const newMessages = { ...state.messages };
      for (const convId in newMessages) {
        newMessages[convId] = newMessages[convId].map((msg) =>
          msg.id === messageId ? { ...msg, status } : msg
        );
      }
      return { messages: newMessages };
    });
  },

  markAsRead: async (conversationId: string, messageIds: string[]) => {
    try {
      await messagesApi.markAsReadBulk(messageIds);
      socketService.markAsRead(messageIds);
      
      set((state) => ({
        messages: {
          ...state.messages,
          [conversationId]: state.messages[conversationId].map((msg) =>
            messageIds.includes(msg.id) ? { ...msg, status: 'read' as const } : msg
          ),
        },
      }));
    } catch (error) {
      console.error('Failed to mark messages as read:', error);
    }
  },

  deleteMessage: async (conversationId: string, messageId: string) => {
    try {
      await messagesApi.delete(messageId);
      
      set((state) => ({
        messages: {
          ...state.messages,
          [conversationId]: state.messages[conversationId].filter((msg) => msg.id !== messageId),
        },
      }));
    } catch (error) {
      console.error('Failed to delete message:', error);
      throw error;
    }
  },

  setTyping: (conversationId: string, userId: string, isTyping: boolean) => {
    set((state) => {
      const currentTyping = state.typingUsers[conversationId] || [];
      let newTyping: string[];

      if (isTyping && !currentTyping.includes(userId)) {
        newTyping = [...currentTyping, userId];
      } else if (!isTyping) {
        newTyping = currentTyping.filter((id) => id !== userId);
      } else {
        return state;
      }

      return {
        typingUsers: {
          ...state.typingUsers,
          [conversationId]: newTyping,
        },
      };
    });
  },

  clearMessages: (conversationId: string) => {
    set((state) => {
      const newMessages = { ...state.messages };
      delete newMessages[conversationId];
      return { messages: newMessages };
    });
  },
}));
