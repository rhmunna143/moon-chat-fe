import api from './client';
import type { User, ApiResponse } from '@/types';

export interface SendOTPRequest {
  phoneNumber: string;
  type: 'login' | 'registration';
}

export interface VerifyOTPRequest {
  phoneNumber: string;
  code: string;
  type: 'login' | 'registration';
}

export interface RegisterRequest {
  phoneNumber: string;
  code: string;
  name: string;
  about?: string;
}

export interface AuthResponse {
  user: User;
  jwt: string;
}

export const authApi = {
  sendOTP: async (data: SendOTPRequest): Promise<ApiResponse<{ message: string }>> => {
    const response = await api.post('/auth/send-otp', data);
    return response.data;
  },

  verifyOTP: async (data: VerifyOTPRequest): Promise<ApiResponse<AuthResponse>> => {
    const response = await api.post('/auth/verify-otp', data);
    return response.data;
  },

  register: async (data: RegisterRequest): Promise<ApiResponse<AuthResponse>> => {
    const response = await api.post('/auth/register', data);
    return response.data;
  },

  getCurrentUser: async (): Promise<ApiResponse<User>> => {
    const response = await api.get('/auth/me');
    return response.data;
  },

  updateCurrentUser: async (data: Partial<User>): Promise<ApiResponse<User>> => {
    const response = await api.put('/auth/me', data);
    return response.data;
  },

  logout: async (): Promise<void> => {
    await api.post('/auth/logout');
  },
};
