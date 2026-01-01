'use client';

import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Search, Plus, Users } from 'lucide-react';
import { Conversation, Message } from '@/types';
import { Avatar } from '@/components/ui';
import { cn } from '@/utils/cn';

interface ConversationListProps {
  conversations: Conversation[];
  selectedId?: string;
  onSelect: (conversation: Conversation) => void;
  onNewChat?: () => void;
  currentUserId: string;
}

export function ConversationList({
  conversations,
  selectedId,
  onSelect,
  onNewChat,
  currentUserId,
}: ConversationListProps) {
  const [search, setSearch] = useState('');

  const getOtherParticipant = (conversation: Conversation) => {
    if (conversation.type === 'group') return null;
    return conversation.participants.find(p => p.id !== currentUserId);
  };

  const getDisplayName = (conversation: Conversation) => {
    if (conversation.type === 'group') {
      return conversation.groupName || 'Group Chat';
    }
    const other = getOtherParticipant(conversation);
    return other?.name || other?.phoneNumber || 'Unknown';
  };

  const getAvatar = (conversation: Conversation) => {
    if (conversation.type === 'group') {
      return conversation.groupAvatar;
    }
    const other = getOtherParticipant(conversation);
    return other?.avatar;
  };

  const getInitials = (conversation: Conversation) => {
    const name = getDisplayName(conversation);
    return name;
  };

  const isOnline = (conversation: Conversation) => {
    if (conversation.type === 'group') return undefined;
    const other = getOtherParticipant(conversation);
    return other?.isOnline;
  };

  const filteredConversations = conversations.filter(conv => {
    const name = getDisplayName(conv).toLowerCase();
    return name.includes(search.toLowerCase());
  });

  const getLastMessagePreview = (message?: Message) => {
    if (!message) return 'No messages yet';
    
    switch (message.type) {
      case 'image':
        return '📷 Photo';
      case 'document':
      case 'large_file':
        return `📎 ${message.fileInfo?.name || 'File'}`;
      case 'audio':
        return '🎵 Audio';
      case 'video':
        return '🎬 Video';
      default:
        return message.content || 'Message';
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-dark-100">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 dark:border-dark-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Chats</h2>
          {onNewChat && (
            <button
              onClick={onNewChat}
              className="p-2 text-primary-500 hover:bg-gray-100 dark:hover:bg-dark-200 rounded-full transition-colors"
            >
              <Plus className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations..."
            className="w-full pl-10 pr-4 py-2 bg-gray-100 dark:bg-dark-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 text-gray-900 dark:text-white placeholder-gray-500"
          />
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto">
        {filteredConversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full p-4 text-gray-500">
            <Users className="w-12 h-12 mb-2" />
            <p>No conversations yet</p>
          </div>
        ) : (
          filteredConversations.map((conversation) => (
            <button
              key={conversation.id}
              onClick={() => onSelect(conversation)}
              className={cn(
                'w-full flex items-center gap-3 p-4 hover:bg-gray-50 dark:hover:bg-dark-200 transition-colors',
                selectedId === conversation.id && 'bg-gray-100 dark:bg-dark-200'
              )}
            >
              <Avatar
                src={getAvatar(conversation)}
                name={getInitials(conversation)}
                online={isOnline(conversation)}
                size="lg"
              />
              
              <div className="flex-1 min-w-0 text-left">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium text-gray-900 dark:text-white truncate">
                    {getDisplayName(conversation)}
                  </h3>
                  {conversation.lastMessage && (
                    <span className="text-xs text-gray-500">
                      {formatDistanceToNow(new Date(conversation.lastMessage.createdAt), { addSuffix: false })}
                    </span>
                  )}
                </div>
                
                <div className="flex items-center justify-between mt-1">
                  <p className="text-sm text-gray-500 truncate">
                    {getLastMessagePreview(conversation.lastMessage)}
                  </p>
                  {conversation.unreadCount > 0 && (
                    <span className="ml-2 px-2 py-0.5 bg-primary-500 text-white text-xs rounded-full">
                      {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
