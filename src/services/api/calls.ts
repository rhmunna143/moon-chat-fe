import api from './client';
import type { Call, CallType, CallStatus, ApiResponse, PaginatedResponse } from '@/types';

export interface InitiateCallData {
  receiverId: string;
  type: CallType;
  conversationId?: string;
}

export interface UpdateCallData {
  status: CallStatus;
  duration?: number;
}

export const callsApi = {
  initiate: async (data: InitiateCallData): Promise<ApiResponse<Call>> => {
    const response = await api.post('/calls', data);
    return response.data;
  },

  update: async (id: string, data: UpdateCallData): Promise<ApiResponse<Call>> => {
    const response = await api.put(`/calls/${id}`, data);
    return response.data;
  },

  get: async (id: string): Promise<ApiResponse<Call>> => {
    const response = await api.get(`/calls/${id}`);
    return response.data;
  },

  getHistory: async (page: number = 1): Promise<PaginatedResponse<Call>> => {
    const response = await api.get('/calls/history', {
      params: { page },
    });
    return response.data;
  },
};
