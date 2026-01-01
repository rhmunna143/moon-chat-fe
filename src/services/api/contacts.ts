import api from './client';
import type { Contact, ApiResponse } from '@/types';

export interface UpdateContactData {
  nickname?: string;
  isFavorite?: boolean;
}

export const contactsApi = {
  getAll: async (): Promise<ApiResponse<Contact[]>> => {
    const response = await api.get('/contacts');
    return response.data;
  },

  update: async (id: string, data: UpdateContactData): Promise<ApiResponse<Contact>> => {
    const response = await api.put(`/contacts/${id}`, data);
    return response.data;
  },

  block: async (id: string): Promise<ApiResponse<Contact>> => {
    const response = await api.put(`/contacts/${id}/block`);
    return response.data;
  },

  unblock: async (id: string): Promise<ApiResponse<Contact>> => {
    const response = await api.put(`/contacts/${id}/unblock`);
    return response.data;
  },

  verify: async (id: string): Promise<ApiResponse<Contact>> => {
    const response = await api.put(`/contacts/${id}/verify`);
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<{ success: boolean }>> => {
    const response = await api.delete(`/contacts/${id}`);
    return response.data;
  },
};
