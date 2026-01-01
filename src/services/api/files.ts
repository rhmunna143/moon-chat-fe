import api from './client';
import type { FileInfo, ApiResponse } from '@/types';

export interface InitUploadData {
  fileName: string;
  fileSize: number;
  mimeType: string;
  totalChunks: number;
  expiryHours?: number;
  maxDownloads?: number;
}

export interface InitUploadResponse {
  fileId: string;
  uploadToken: string;
}

export interface UploadChunkData {
  chunkIndex: number;
  chunkData: string;
  nonce: string;
}

export const filesApi = {
  initUpload: async (data: InitUploadData): Promise<ApiResponse<InitUploadResponse>> => {
    const response = await api.post('/files/init', data);
    return response.data;
  },

  uploadChunk: async (fileId: string, data: UploadChunkData): Promise<ApiResponse<{ success: boolean }>> => {
    const response = await api.post(`/files/${fileId}/chunk`, data);
    return response.data;
  },

  completeUpload: async (fileId: string, checksum: string): Promise<ApiResponse<FileInfo>> => {
    const response = await api.post(`/files/${fileId}/complete`, { checksum });
    return response.data;
  },

  getFileInfo: async (fileId: string): Promise<ApiResponse<FileInfo>> => {
    const response = await api.get(`/files/${fileId}`);
    return response.data;
  },

  downloadChunk: async (fileId: string, chunkIndex: number, token: string): Promise<ArrayBuffer> => {
    const response = await api.get(`/files/${fileId}/chunk/${chunkIndex}`, {
      params: { token },
      responseType: 'arraybuffer',
    });
    return response.data;
  },

  markAsDownloaded: async (fileId: string): Promise<ApiResponse<{ success: boolean }>> => {
    const response = await api.put(`/files/${fileId}/downloaded`);
    return response.data;
  },

  delete: async (fileId: string): Promise<ApiResponse<{ success: boolean }>> => {
    const response = await api.delete(`/files/${fileId}`);
    return response.data;
  },
};
