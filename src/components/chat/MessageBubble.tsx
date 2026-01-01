'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { 
  Check, 
  CheckCheck, 
  Clock, 
  MoreVertical, 
  Reply, 
  Trash2,
  File,
  Image as ImageIcon,
  Phone,
  Video
} from 'lucide-react';
import { Message, Conversation, MessageType, MessageStatus } from '@/types';
import { Avatar } from '@/components/ui';
import { cn } from '@/utils/cn';

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  conversation: Conversation;
  onReply?: (message: Message) => void;
  onDelete?: (messageId: string) => void;
}

export function MessageBubble({ 
  message, 
  isOwn, 
  conversation,
  onReply,
  onDelete
}: MessageBubbleProps) {
  const [showMenu, setShowMenu] = useState(false);

  const renderStatus = () => {
    switch (message.status) {
      case 'sending':
        return <Clock className="w-3 h-3 text-gray-400" />;
      case 'sent':
        return <Check className="w-3 h-3 text-gray-400" />;
      case 'delivered':
        return <CheckCheck className="w-3 h-3 text-gray-400" />;
      case 'read':
        return <CheckCheck className="w-3 h-3 text-primary-500" />;
      case 'failed':
        return <span className="text-xs text-red-500">Failed</span>;
      default:
        return null;
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getFileUrl = () => {
    // Construct file URL from fileInfo if available
    if (message.fileInfo?.id) {
      return `${process.env.NEXT_PUBLIC_API_URL || ''}/files/${message.fileInfo.id}`;
    }
    return '';
  };

  const renderContent = () => {
    const fileUrl = getFileUrl();
    
    switch (message.type) {
      case 'text':
        return (
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        );
      case 'image':
        return (
          <div className="relative">
            <img
              src={message.fileInfo?.thumbnail || fileUrl}
              alt="Image"
              className="max-w-xs rounded-lg cursor-pointer"
              onClick={() => window.open(fileUrl, '_blank')}
            />
            {message.content && (
              <p className="mt-2 whitespace-pre-wrap break-words">{message.content}</p>
            )}
          </div>
        );
      case 'document':
      case 'large_file':
        return (
          <a
            href={fileUrl || '#'}
            download={message.fileInfo?.name}
            className="flex items-center gap-3 p-3 bg-white/10 rounded-lg hover:bg-white/20 transition-colors"
          >
            <File className="w-8 h-8" />
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{message.fileInfo?.name || 'File'}</p>
              {message.fileInfo?.size && (
                <p className="text-xs opacity-70">
                  {formatFileSize(message.fileInfo.size)}
                </p>
              )}
            </div>
          </a>
        );
      case 'audio':
        return (
          <audio controls className="max-w-full">
            <source src={fileUrl} />
          </audio>
        );
      case 'video':
        return (
          <video controls className="max-w-xs rounded-lg">
            <source src={fileUrl} />
          </video>
        );
      default:
        return <p>{message.content}</p>;
    }
  };

  const sender = conversation.participants.find(p => p.id === message.senderId);

  return (
    <div
      className={cn(
        'flex gap-2 group',
        isOwn ? 'flex-row-reverse' : 'flex-row'
      )}
    >
      {/* Avatar for group chats */}
      {conversation.type === 'group' && !isOwn && (
        <Avatar
          src={sender?.avatar}
          name={sender?.name || sender?.phoneNumber}
          size="sm"
          className="flex-shrink-0 mt-auto"
        />
      )}

      <div className={cn('flex flex-col max-w-[70%]', isOwn ? 'items-end' : 'items-start')}>
        {/* Sender name for group chats */}
        {conversation.type === 'group' && !isOwn && (
          <span className="text-xs text-gray-500 dark:text-gray-400 mb-1 ml-1">
            {sender?.name || sender?.phoneNumber}
          </span>
        )}

        {/* Reply preview - replyTo is the message ID */}
        {message.replyTo && (
          <div
            className={cn(
              'text-xs px-3 py-1 mb-1 rounded-lg border-l-2',
              isOwn 
                ? 'bg-primary-600 border-white/50' 
                : 'bg-gray-100 dark:bg-dark-200 border-primary-500'
            )}
          >
            <p className="opacity-70 truncate max-w-[200px]">
              Reply to message
            </p>
          </div>
        )}

        {/* Message bubble */}
        <div
          className={cn(
            'relative px-4 py-2 rounded-2xl',
            isOwn
              ? 'bg-primary-500 text-white rounded-br-md'
              : 'bg-gray-100 dark:bg-dark-200 text-gray-900 dark:text-white rounded-bl-md'
          )}
        >
          {renderContent()}

          {/* Time and status */}
          <div
            className={cn(
              'flex items-center gap-1 mt-1',
              isOwn ? 'justify-end' : 'justify-start'
            )}
          >
            <span className={cn(
              'text-[10px]',
              isOwn ? 'text-white/70' : 'text-gray-500 dark:text-gray-400'
            )}>
              {format(new Date(message.createdAt), 'HH:mm')}
            </span>
            {isOwn && renderStatus()}
          </div>

          {/* Menu button */}
          <button
            onClick={() => setShowMenu(!showMenu)}
            className={cn(
              'absolute top-1 opacity-0 group-hover:opacity-100 transition-opacity',
              'p-1 rounded hover:bg-black/10',
              isOwn ? 'left-1' : 'right-1'
            )}
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {/* Context menu */}
          {showMenu && (
            <div
              className={cn(
                'absolute top-8 z-10 bg-white dark:bg-dark-100 rounded-lg shadow-lg border border-gray-200 dark:border-dark-200 py-1 min-w-[120px]',
                isOwn ? 'left-0' : 'right-0'
              )}
            >
              {onReply && (
                <button
                  onClick={() => {
                    onReply(message);
                    setShowMenu(false);
                  }}
                  className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-dark-200"
                >
                  <Reply className="w-4 h-4" />
                  Reply
                </button>
              )}
              {isOwn && onDelete && (
                <button
                  onClick={() => {
                    onDelete(message.id);
                    setShowMenu(false);
                  }}
                  className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-600 hover:bg-gray-100 dark:hover:bg-dark-200"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
