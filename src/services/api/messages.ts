import api from './client';
import type { Message, MessageType, ApiResponse } from '@/types';

export interface SendMessageData {
  conversationId: string;
  type: MessageType;
  encryptedContent: string;
  nonce: string;
  replyTo?: string;
  mediaMetadata?: {
    fileId: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    thumbnail?: string;
  };
}

export const messagesApi = {
  send: async (data: SendMessageData): Promise<ApiResponse<Message>> => {
    const response = await api.post('/messages', data);
    return response.data;
  },

  markAsRead: async (id: string): Promise<ApiResponse<{ success: boolean }>> => {
    const response = await api.put(`/messages/${id}/read`);
    return response.data;
  },

  markAsReadBulk: async (messageIds: string[]): Promise<ApiResponse<{ success: boolean }>> => {
    const response = await api.put('/messages/read-bulk', { messageIds });
    return response.data;
  },

  markAsDelivered: async (id: string): Promise<ApiResponse<{ success: boolean }>> => {
    const response = await api.put(`/messages/${id}/delivered`);
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<{ success: boolean }>> => {
    const response = await api.delete(`/messages/${id}`);
    return response.data;
  },
};
