'use client';

import { useState, useEffect } from 'react';
import { 
  Phone, 
  Video, 
  MoreVertical, 
  ArrowLeft,
  Search,
  Trash2,
  Bell,
  BellOff,
  Users,
  Info
} from 'lucide-react';
import { Conversation, Message } from '@/types';
import { Avatar, Modal } from '@/components/ui';
import { MessageList } from './MessageList';
import { MessageInput } from './MessageInput';
import { cn } from '@/utils/cn';

interface ChatWindowProps {
  conversation: Conversation;
  messages: Message[];
  currentUserId: string;
  onSendMessage: (content: string, files?: File[]) => void;
  onBack?: () => void;
  onCall?: (type: 'audio' | 'video') => void;
  onDeleteMessage?: (messageId: string) => void;
  isLoading?: boolean;
}

export function ChatWindow({
  conversation,
  messages,
  currentUserId,
  onSendMessage,
  onBack,
  onCall,
  onDeleteMessage,
  isLoading,
}: ChatWindowProps) {
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  const getOtherParticipant = () => {
    if (conversation.type === 'group') return null;
    return conversation.participants.find(p => p.id !== currentUserId);
  };

  const getDisplayName = () => {
    if (conversation.type === 'group') {
      return conversation.groupName || 'Group Chat';
    }
    const other = getOtherParticipant();
    return other?.name || other?.phoneNumber || 'Unknown';
  };

  const getAvatar = () => {
    if (conversation.type === 'group') {
      return conversation.groupAvatar;
    }
    const other = getOtherParticipant();
    return other?.avatar;
  };

  const getStatus = () => {
    if (conversation.type === 'group') {
      return `${conversation.participants.length} participants`;
    }
    const other = getOtherParticipant();
    if (other?.isOnline) {
      return 'Online';
    }
    if (other?.lastSeen) {
      return `Last seen ${new Date(other.lastSeen).toLocaleString()}`;
    }
    return 'Offline';
  };

  return (
    <div className="flex flex-col h-full bg-gray-50 dark:bg-dark-200">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 bg-white dark:bg-dark-100 border-b border-gray-200 dark:border-dark-200">
        {onBack && (
          <button
            onClick={onBack}
            className="p-2 -ml-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-200 rounded-full lg:hidden"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}

        <button
          onClick={() => setShowInfo(true)}
          className="flex items-center gap-3 flex-1 min-w-0"
        >
          <Avatar
            src={getAvatar()}
            name={getDisplayName()}
            online={conversation.type !== 'group' && getOtherParticipant()?.isOnline}
          />
          <div className="flex-1 min-w-0 text-left">
            <h3 className="font-semibold text-gray-900 dark:text-white truncate">
              {getDisplayName()}
            </h3>
            <p className="text-sm text-gray-500 truncate">
              {getStatus()}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1">
          {onCall && conversation.type !== 'group' && (
            <>
              <button
                onClick={() => onCall('audio')}
                className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-200 rounded-full transition-colors"
              >
                <Phone className="w-5 h-5" />
              </button>
              <button
                onClick={() => onCall('video')}
                className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-200 rounded-full transition-colors"
              >
                <Video className="w-5 h-5" />
              </button>
            </>
          )}
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-200 rounded-full transition-colors"
            >
              <MoreVertical className="w-5 h-5" />
            </button>
            
            {showMenu && (
              <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-dark-100 rounded-lg shadow-lg border border-gray-200 dark:border-dark-200 py-1 z-10">
                <button
                  onClick={() => {
                    setShowInfo(true);
                    setShowMenu(false);
                  }}
                  className="flex items-center gap-2 w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-dark-200"
                >
                  <Info className="w-4 h-4" />
                  View Info
                </button>
                <button
                  className="flex items-center gap-2 w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-dark-200"
                >
                  <Search className="w-4 h-4" />
                  Search Messages
                </button>
                <button
                  className="flex items-center gap-2 w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-dark-200"
                >
                  <BellOff className="w-4 h-4" />
                  Mute Notifications
                </button>
                <hr className="my-1 border-gray-200 dark:border-dark-200" />
                <button
                  className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-600 hover:bg-gray-100 dark:hover:bg-dark-200"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Chat
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Messages */}
      <MessageList
        messages={messages}
        currentUserId={currentUserId}
        conversation={conversation}
        onReply={setReplyTo}
        onDelete={onDeleteMessage}
      />

      {/* Input */}
      <MessageInput
        onSend={onSendMessage}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
        disabled={isLoading}
      />

      {/* Info modal */}
      <Modal
        isOpen={showInfo}
        onClose={() => setShowInfo(false)}
        title={conversation.type === 'group' ? 'Group Info' : 'Contact Info'}
        size="lg"
      >
        <div className="flex flex-col items-center py-4">
          <Avatar
            src={getAvatar()}
            name={getDisplayName()}
            size="xl"
          />
          <h3 className="mt-4 text-xl font-semibold text-gray-900 dark:text-white">
            {getDisplayName()}
          </h3>
          <p className="text-gray-500">{getStatus()}</p>

          {conversation.type === 'group' && (
            <div className="w-full mt-6">
              <h4 className="text-sm font-medium text-gray-500 mb-2">
                Participants ({conversation.participants.length})
              </h4>
              <div className="space-y-2">
                {conversation.participants.map((participant) => (
                  <div
                    key={participant.id}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-200"
                  >
                    <Avatar
                      src={participant.avatar}
                      name={participant.name || participant.phoneNumber}
                      online={participant.isOnline}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 dark:text-white">
                        {participant.name || participant.phoneNumber}
                        {participant.id === currentUserId && ' (You)'}
                      </p>
                      <p className="text-sm text-gray-500 truncate">
                        {participant.phoneNumber}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
