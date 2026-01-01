import { filesApi } from '../api/files';
import { FileEncryption, KeyManager } from '../encryption';
import type { UploadProgress, DownloadProgress, FileInfo } from '@/types';

const FILE_CONFIG = {
  maxFileSize: parseInt(process.env.NEXT_PUBLIC_MAX_FILE_SIZE || '2147483648'), // 2GB
  chunkSize: parseInt(process.env.NEXT_PUBLIC_FILE_CHUNK_SIZE || '5242880'), // 5MB
  defaultExpiryHours: 24,
  maxDownloads: 1,
};

export class ChunkedUpload {
  private static abortControllers: Map<string, AbortController> = new Map();

  static async upload(
    file: File,
    options: {
      expiryHours?: number;
      maxDownloads?: number;
      onProgress?: (progress: UploadProgress) => void;
    } = {}
  ): Promise<{ fileId: string; fileKey: Uint8Array }> {
    if (file.size > FILE_CONFIG.maxFileSize) {
      throw new Error(`File size exceeds maximum allowed (${FILE_CONFIG.maxFileSize} bytes)`);
    }

    const totalChunks = Math.ceil(file.size / FILE_CONFIG.chunkSize);
    const abortController = new AbortController();
    let tempFileId = `temp-${Date.now()}`;

    const progress: UploadProgress = {
      fileId: tempFileId,
      fileName: file.name,
      totalChunks,
      uploadedChunks: 0,
      progress: 0,
      status: 'preparing',
    };

    options.onProgress?.(progress);

    try {
      // 1. Generate file encryption key
      const fileKey = FileEncryption.generateFileKey();

      // 2. Initialize upload on server
      const initResponse = await filesApi.initUpload({
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        totalChunks,
        expiryHours: options.expiryHours || FILE_CONFIG.defaultExpiryHours,
        maxDownloads: options.maxDownloads || FILE_CONFIG.maxDownloads,
      });

      const fileId = initResponse.data.fileId;
      this.abortControllers.set(fileId, abortController);

      progress.fileId = fileId;
      progress.status = 'uploading';
      options.onProgress?.(progress);

      // 3. Upload each chunk
      const checksumParts: Uint8Array[] = [];

      for (let i = 0; i < totalChunks; i++) {
        if (abortController.signal.aborted) {
          throw new Error('Upload cancelled');
        }

        const start = i * FILE_CONFIG.chunkSize;
        const end = Math.min(start + FILE_CONFIG.chunkSize, file.size);
        const chunk = await file.slice(start, end).arrayBuffer();

        // Encrypt chunk
        const { data: encryptedChunk, nonce } = await FileEncryption.encryptChunk(chunk, fileKey, i);

        // Upload encrypted chunk
        await filesApi.uploadChunk(fileId, {
          chunkIndex: i,
          chunkData: KeyManager.toBase64(encryptedChunk),
          nonce: KeyManager.toBase64(nonce),
        });

        checksumParts.push(new Uint8Array(chunk));

        progress.uploadedChunks = i + 1;
        progress.progress = Math.round(((i + 1) / totalChunks) * 100);
        options.onProgress?.(progress);
      }

      // 4. Calculate checksum
      const allData = new Uint8Array(checksumParts.reduce((acc, part) => acc + part.length, 0));
      let offset = 0;
      for (const part of checksumParts) {
        allData.set(part, offset);
        offset += part.length;
      }

      // Simple checksum (in production, use proper hash)
      const checksum = await crypto.subtle.digest('SHA-256', allData);
      const checksumBytes = new Uint8Array(checksum);
      let checksumBase64 = '';
      for (let i = 0; i < checksumBytes.length; i++) {
        checksumBase64 += String.fromCharCode(checksumBytes[i]);
      }
      checksumBase64 = btoa(checksumBase64);

      // 5. Complete upload
      await filesApi.completeUpload(fileId, checksumBase64);

      progress.status = 'completed';
      progress.progress = 100;
      options.onProgress?.(progress);

      this.abortControllers.delete(fileId);

      return { fileId, fileKey };
    } catch (error) {
      progress.status = 'failed';
      progress.error = error instanceof Error ? error.message : 'Upload failed';
      options.onProgress?.(progress);
      throw error;
    }
  }

  static cancel(fileId: string): void {
    const controller = this.abortControllers.get(fileId);
    if (controller) {
      controller.abort();
      this.abortControllers.delete(fileId);
    }
  }
}

export class ChunkedDownload {
  private static abortControllers: Map<string, AbortController> = new Map();

  static async download(
    fileId: string,
    fileKey: Uint8Array,
    token: string,
    options: {
      onProgress?: (progress: DownloadProgress) => void;
    } = {}
  ): Promise<void> {
    const abortController = new AbortController();
    this.abortControllers.set(fileId, abortController);

    const progress: DownloadProgress = {
      fileId,
      fileName: '',
      totalChunks: 0,
      downloadedChunks: 0,
      progress: 0,
      status: 'preparing',
    };

    options.onProgress?.(progress);

    try {
      // 1. Get file info
      const fileInfoResponse = await filesApi.getFileInfo(fileId);
      const fileInfo = fileInfoResponse.data;

      progress.fileName = fileInfo.name;
      progress.totalChunks = Math.ceil(fileInfo.size / FILE_CONFIG.chunkSize);
      progress.status = 'downloading';
      options.onProgress?.(progress);

      // 2. Download and decrypt each chunk
      const chunks: ArrayBuffer[] = [];

      for (let i = 0; i < progress.totalChunks; i++) {
        if (abortController.signal.aborted) {
          throw new Error('Download cancelled');
        }

        const encryptedChunk = await filesApi.downloadChunk(fileId, i, token);

        // Extract nonce from first 24 bytes (for XChaCha20)
        const nonce = new Uint8Array(encryptedChunk.slice(0, 24));
        const ciphertext = encryptedChunk.slice(24);

        // Decrypt chunk
        const decryptedChunk = await FileEncryption.decryptChunk(ciphertext, nonce, fileKey);
        chunks.push(decryptedChunk);

        progress.downloadedChunks = i + 1;
        progress.progress = Math.round(((i + 1) / progress.totalChunks) * 100);
        options.onProgress?.(progress);
      }

      // 3. Assemble chunks
      const totalSize = chunks.reduce((acc, chunk) => acc + chunk.byteLength, 0);
      const assembledData = new Uint8Array(totalSize);
      let offset = 0;
      for (const chunk of chunks) {
        assembledData.set(new Uint8Array(chunk), offset);
        offset += chunk.byteLength;
      }

      // 4. Save file
      const blob = new Blob([assembledData], { type: fileInfo.mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileInfo.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      // 5. Confirm download
      await filesApi.markAsDownloaded(fileId);

      progress.status = 'completed';
      progress.progress = 100;
      options.onProgress?.(progress);

      this.abortControllers.delete(fileId);
    } catch (error) {
      progress.status = 'failed';
      progress.error = error instanceof Error ? error.message : 'Download failed';
      options.onProgress?.(progress);
      throw error;
    }
  }

  static cancel(fileId: string): void {
    const controller = this.abortControllers.get(fileId);
    if (controller) {
      controller.abort();
      this.abortControllers.delete(fileId);
    }
  }
}

export { FILE_CONFIG };
