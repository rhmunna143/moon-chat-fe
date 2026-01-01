import api from './client';
import type { FriendRequest, Contact, ApiResponse } from '@/types';

export interface SendFriendRequestData {
  phoneNumber: string;
  message?: string;
}

export const friendRequestsApi = {
  getAll: async (): Promise<ApiResponse<{ sent: FriendRequest[]; received: FriendRequest[] }>> => {
    const response = await api.get('/friend-requests');
    return response.data;
  },

  send: async (data: SendFriendRequestData): Promise<ApiResponse<FriendRequest>> => {
    const response = await api.post('/friend-requests', data);
    return response.data;
  },

  accept: async (id: string): Promise<ApiResponse<Contact>> => {
    const response = await api.put(`/friend-requests/${id}/accept`);
    return response.data;
  },

  reject: async (id: string): Promise<ApiResponse<{ success: boolean }>> => {
    const response = await api.put(`/friend-requests/${id}/reject`);
    return response.data;
  },

  cancel: async (id: string): Promise<ApiResponse<{ success: boolean }>> => {
    const response = await api.delete(`/friend-requests/${id}`);
    return response.data;
  },
};
