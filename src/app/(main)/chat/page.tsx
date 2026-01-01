'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { MessageSquare } from 'lucide-react';
import { ConversationList, ChatWindow } from '@/components/chat';
import { Modal, Input, Button, Avatar } from '@/components/ui';
import { useAuthStore, useChatStore, useMessageStore, useContactStore, useEncryptionStore } from '@/stores';
import { Conversation, Message, Contact } from '@/types';
import { messagesApi, conversationsApi } from '@/services/api';
import { socketService } from '@/services/socket';
import { cn } from '@/utils/cn';

export default function ChatPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const conversationId = searchParams.get('id');

  const { user } = useAuthStore();
  const { conversations, activeConversationId, setActiveConversation, fetchConversations } = useChatStore();
  const { messages, fetchMessages, addMessage, deleteMessage } = useMessageStore();
  const { contacts, fetchContacts } = useContactStore();
  const { encryptMessage, decryptMessage } = useEncryptionStore();

  const [showNewChat, setShowNewChat] = useState(false);
  const [searchContact, setSearchContact] = useState('');
  const [isMobileView, setIsMobileView] = useState(false);

  // Get selected conversation from activeConversationId
  const selectedConversation = useMemo(() => {
    if (!activeConversationId) return null;
    return conversations.find(c => c.id === activeConversationId) || null;
  }, [activeConversationId, conversations]);

  useEffect(() => {
    fetchConversations();
    fetchContacts();
  }, [fetchConversations, fetchContacts]);

  useEffect(() => {
    if (conversationId && conversations.length > 0) {
      const conv = conversations.find(c => c.id === conversationId);
      if (conv) {
        setActiveConversation(conv.id);
      }
    }
  }, [conversationId, conversations, setActiveConversation]);

  useEffect(() => {
    if (activeConversationId) {
      fetchMessages(activeConversationId);
    }
  }, [activeConversationId, fetchMessages]);

  // Listen for incoming messages
  useEffect(() => {
    const handleNewMessage = (data: { message: Message }) => {
      if (activeConversationId && data.message.conversationId === activeConversationId) {
        // Decrypt message if needed
        addMessage(activeConversationId, data.message);
      }
    };

    const unsubscribe = socketService.on<{ message: Message }>('message:new', handleNewMessage);

    return () => {
      unsubscribe();
    };
  }, [activeConversationId, addMessage]);

  const handleSelectConversation = (conversation: Conversation) => {
    setActiveConversation(conversation.id);
    router.push(`/chat?id=${conversation.id}`);
    setIsMobileView(true);
  };

  const handleSendMessage = async (content: string, files?: File[]) => {
    if (!activeConversationId || !user) return;

    try {
      // Create optimistic message
      const tempMessage: Message = {
        id: `temp-${Date.now()}`,
        conversationId: activeConversationId,
        senderId: user.id,
        content,
        type: files && files.length > 0 ? 'document' : 'text',
        encryptedContent: '',
        nonce: '',
        status: 'sending',
        createdAt: new Date(),
      };

      addMessage(activeConversationId, tempMessage);

      // TODO: Encrypt message before sending
      // const encryptedContent = await encryptMessage(content, recipientPublicKey);

      // Send via API
      const response = await messagesApi.send({
        conversationId: activeConversationId,
        encryptedContent: content, // TODO: Actually encrypt
        nonce: 'placeholder', // TODO: Generate nonce
        type: files && files.length > 0 ? 'document' : 'text',
      });

      // Message is added by the socket response or refetch
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!activeConversationId) return;
    try {
      await deleteMessage(activeConversationId, messageId);
    } catch (error) {
      console.error('Failed to delete message:', error);
    }
  };

  const handleStartCall = (type: 'audio' | 'video') => {
    if (!activeConversationId) return;
    router.push(`/call?conversationId=${activeConversationId}&type=${type}`);
  };

  const handleNewChat = async (contact: Contact) => {
    try {
      // Create or get existing conversation
      const response = await conversationsApi.create({
        participantId: contact.user.id,
        type: 'private',
      });

      if (response.data) {
        setShowNewChat(false);
        setActiveConversation(response.data.id);
        router.push(`/chat?id=${response.data.id}`);
        fetchConversations();
      }
    } catch (error) {
      console.error('Failed to create conversation:', error);
    }
  };

  const filteredContacts = contacts.filter(c =>
    c.user?.name?.toLowerCase().includes(searchContact.toLowerCase()) ||
    c.user?.phoneNumber?.toLowerCase().includes(searchContact.toLowerCase())
  );

  return (
    <div className="flex h-full">
      {/* Conversation list */}
      <div
        className={cn(
          'w-full md:w-80 lg:w-96 flex-shrink-0 border-r border-gray-200 dark:border-dark-200',
          isMobileView && selectedConversation ? 'hidden md:block' : 'block'
        )}
      >
        <ConversationList
          conversations={conversations}
          selectedId={selectedConversation?.id}
          onSelect={handleSelectConversation}
          onNewChat={() => setShowNewChat(true)}
          currentUserId={user?.id || ''}
        />
      </div>

      {/* Chat window */}
      <div
        className={cn(
          'flex-1',
          !selectedConversation ? 'hidden md:flex' : 'flex'
        )}
      >
        {selectedConversation ? (
          <ChatWindow
            conversation={selectedConversation}
            messages={activeConversationId ? messages[activeConversationId] || [] : []}
            currentUserId={user?.id || ''}
            onSendMessage={handleSendMessage}
            onBack={() => {
              setIsMobileView(false);
              setActiveConversation(null);
              router.push('/chat');
            }}
            onCall={handleStartCall}
            onDeleteMessage={handleDeleteMessage}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
            <MessageSquare className="w-16 h-16 mb-4" />
            <h3 className="text-xl font-medium text-gray-900 dark:text-white mb-2">
              Select a conversation
            </h3>
            <p className="text-gray-500">
              Choose a conversation to start messaging
            </p>
          </div>
        )}
      </div>

      {/* New chat modal */}
      <Modal
        isOpen={showNewChat}
        onClose={() => setShowNewChat(false)}
        title="New Conversation"
        size="md"
      >
        <div className="space-y-4">
          <Input
            placeholder="Search contacts..."
            value={searchContact}
            onChange={(e) => setSearchContact(e.target.value)}
          />

          <div className="max-h-64 overflow-y-auto space-y-2">
            {filteredContacts.length === 0 ? (
              <p className="text-center text-gray-500 py-4">
                No contacts found
              </p>
            ) : (
              filteredContacts.map((contact) => (
                <button
                  key={contact.id}
                  onClick={() => handleNewChat(contact)}
                  className="flex items-center gap-3 w-full p-3 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-200 transition-colors"
                >
                  <Avatar
                    src={contact.user?.avatar}
                    name={contact.nickname || contact.user?.name}
                    online={contact.user?.isOnline}
                  />
                  <div className="flex-1 text-left">
                    <p className="font-medium text-gray-900 dark:text-white">
                      {contact.nickname || contact.user?.name}
                    </p>
                    <p className="text-sm text-gray-500">
                      {contact.user?.phoneNumber}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
