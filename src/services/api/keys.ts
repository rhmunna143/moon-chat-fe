import api from './client';
import type { PreKeyBundle, ApiResponse } from '@/types';

export interface UploadKeyBundleRequest {
  identityKey: string;
  signedPreKey: string;
  signedPreKeySignature: string;
  signedPreKeyId: number;
  oneTimePreKeys: Array<{
    keyId: number;
    publicKey: string;
  }>;
}

export interface AddOneTimeKeysRequest {
  keys: Array<{
    keyId: number;
    publicKey: string;
  }>;
}

export const keysApi = {
  uploadKeyBundle: async (data: UploadKeyBundleRequest): Promise<ApiResponse<{ success: boolean }>> => {
    const response = await api.post('/keys/bundle', data);
    return response.data;
  },

  getKeyBundle: async (userId: string): Promise<ApiResponse<PreKeyBundle>> => {
    const response = await api.get(`/keys/bundle/${userId}`);
    return response.data;
  },

  addOneTimeKeys: async (data: AddOneTimeKeysRequest): Promise<ApiResponse<{ success: boolean; count: number }>> => {
    const response = await api.post('/keys/onetime', data);
    return response.data;
  },

  deleteOneTimeKey: async (keyId: number): Promise<ApiResponse<{ success: boolean }>> => {
    const response = await api.delete(`/keys/onetime/${keyId}`);
    return response.data;
  },
};
