'use client';

import { useEffect, useRef } from 'react';
import { format, isToday, isYesterday, isSameDay } from 'date-fns';
import { Message, Conversation } from '@/types';
import { MessageBubble } from './MessageBubble';
import { cn } from '@/utils/cn';

interface MessageListProps {
  messages: Message[];
  currentUserId: string;
  conversation: Conversation;
  onReply?: (message: Message) => void;
  onDelete?: (messageId: string) => void;
}

export function MessageList({ 
  messages, 
  currentUserId, 
  conversation,
  onReply,
  onDelete
}: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const formatDateDivider = (date: Date) => {
    if (isToday(date)) return 'Today';
    if (isYesterday(date)) return 'Yesterday';
    return format(date, 'MMMM d, yyyy');
  };

  const groupMessagesByDate = (messages: Message[]) => {
    const groups: { date: Date; messages: Message[] }[] = [];
    
    messages.forEach((message) => {
      const messageDate = new Date(message.createdAt);
      const lastGroup = groups[groups.length - 1];
      
      if (lastGroup && isSameDay(lastGroup.date, messageDate)) {
        lastGroup.messages.push(message);
      } else {
        groups.push({ date: messageDate, messages: [message] });
      }
    });
    
    return groups;
  };

  const messageGroups = groupMessagesByDate(messages);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {messageGroups.map((group, groupIndex) => (
        <div key={groupIndex}>
          {/* Date divider */}
          <div className="flex items-center justify-center my-4">
            <div className="bg-gray-200 dark:bg-dark-200 px-3 py-1 rounded-full">
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {formatDateDivider(group.date)}
              </span>
            </div>
          </div>

          {/* Messages */}
          <div className="space-y-2">
            {group.messages.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                isOwn={message.senderId === currentUserId}
                conversation={conversation}
                onReply={onReply}
                onDelete={onDelete}
              />
            ))}
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
