'use client';

import { useEffect, useCallback } from 'react';
import { socketService } from '@/services/socket';
import { useAuthStore, useChatStore, useMessageStore, useCallStore } from '@/stores';

export function useSocket() {
  const { token, user } = useAuthStore();
  const { updateConversation, fetchConversations } = useChatStore();
  const { addMessage, updateMessageStatus } = useMessageStore();
  const { setIncomingCall } = useCallStore();

  const connect = useCallback(() => {
    if (token && user) {
      socketService.connect(token);
    }
  }, [token, user]);

  const disconnect = useCallback(() => {
    socketService.disconnect();
  }, []);

  useEffect(() => {
    connect();

    return () => {
      disconnect();
    };
  }, [connect, disconnect]);

  return {
    socket: socketService,
    connect,
    disconnect,
    isConnected: socketService.isConnected(),
  };
}
