import { create } from 'zustand';
import { ChunkedUpload, ChunkedDownload } from '@/services/files';
import type { UploadProgress, DownloadProgress } from '@/types';

interface FileState {
  uploads: Record<string, UploadProgress>;
  downloads: Record<string, DownloadProgress>;

  // Actions
  startUpload: (file: File, options?: { expiryHours?: number; maxDownloads?: number }) => Promise<{ fileId: string; fileKey: Uint8Array }>;
  cancelUpload: (fileId: string) => void;
  startDownload: (fileId: string, fileKey: Uint8Array, token: string) => Promise<void>;
  cancelDownload: (fileId: string) => void;
  clearCompleted: () => void;
}

export const useFileStore = create<FileState>((set, get) => ({
  uploads: {},
  downloads: {},

  startUpload: async (file: File, options?: { expiryHours?: number; maxDownloads?: number }) => {
    const result = await ChunkedUpload.upload(file, {
      ...options,
      onProgress: (progress) => {
        set((state) => ({
          uploads: {
            ...state.uploads,
            [progress.fileId]: progress,
          },
        }));
      },
    });

    return result;
  },

  cancelUpload: (fileId: string) => {
    ChunkedUpload.cancel(fileId);
    set((state) => ({
      uploads: {
        ...state.uploads,
        [fileId]: {
          ...state.uploads[fileId],
          status: 'cancelled',
        },
      },
    }));
  },

  startDownload: async (fileId: string, fileKey: Uint8Array, token: string) => {
    await ChunkedDownload.download(fileId, fileKey, token, {
      onProgress: (progress) => {
        set((state) => ({
          downloads: {
            ...state.downloads,
            [progress.fileId]: progress,
          },
        }));
      },
    });
  },

  cancelDownload: (fileId: string) => {
    ChunkedDownload.cancel(fileId);
    set((state) => ({
      downloads: {
        ...state.downloads,
        [fileId]: {
          ...state.downloads[fileId],
          status: 'cancelled',
        },
      },
    }));
  },

  clearCompleted: () => {
    set((state) => {
      const newUploads: Record<string, UploadProgress> = {};
      const newDownloads: Record<string, DownloadProgress> = {};

      for (const [id, upload] of Object.entries(state.uploads)) {
        if (upload.status !== 'completed' && upload.status !== 'cancelled') {
          newUploads[id] = upload;
        }
      }

      for (const [id, download] of Object.entries(state.downloads)) {
        if (download.status !== 'completed' && download.status !== 'cancelled') {
          newDownloads[id] = download;
        }
      }

      return { uploads: newUploads, downloads: newDownloads };
    });
  },
}));
