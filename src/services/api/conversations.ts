import api from './client';
import type { Conversation, Message, ApiResponse, PaginatedResponse, ConversationType } from '@/types';

export interface CreateConversationData {
  type: ConversationType;
  participantId?: string;
  participantIds?: string[];
  groupName?: string;
  groupAvatar?: string;
}

export interface UpdateGroupData {
  groupName?: string;
  groupAvatar?: string;
  addParticipants?: string[];
  removeParticipants?: string[];
}

export const conversationsApi = {
  getAll: async (): Promise<ApiResponse<Conversation[]>> => {
    const response = await api.get('/conversations');
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<Conversation>> => {
    const response = await api.get(`/conversations/${id}`);
    return response.data;
  },

  create: async (data: CreateConversationData): Promise<ApiResponse<Conversation>> => {
    const response = await api.post('/conversations', data);
    return response.data;
  },

  getMessages: async (id: string, page: number = 1): Promise<PaginatedResponse<Message>> => {
    const response = await api.get(`/conversations/${id}/messages`, {
      params: { page },
    });
    return response.data;
  },

  updateGroup: async (id: string, data: UpdateGroupData): Promise<ApiResponse<Conversation>> => {
    const response = await api.put(`/conversations/${id}`, data);
    return response.data;
  },
};
