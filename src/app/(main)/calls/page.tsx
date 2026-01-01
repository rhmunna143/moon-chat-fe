'use client';

import { useEffect, useState } from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import { Phone, Video, PhoneIncoming, PhoneOutgoing, PhoneMissed } from 'lucide-react';
import { Avatar, Button } from '@/components/ui';
import { useCallStore, useAuthStore } from '@/stores';
import { Call } from '@/types';
import { cn } from '@/utils/cn';

export default function CallsPage() {
  const { user } = useAuthStore();
  const { callHistory, fetchCallHistory } = useCallStore();

  useEffect(() => {
    fetchCallHistory();
  }, [fetchCallHistory]);

  const getCallIcon = (call: Call) => {
    const isOutgoing = call.caller.id === user?.id;
    
    if (call.status === 'missed' || call.status === 'rejected') {
      return <PhoneMissed className="w-5 h-5 text-red-500" />;
    }
    
    if (isOutgoing) {
      return <PhoneOutgoing className="w-5 h-5 text-green-500" />;
    }
    
    return <PhoneIncoming className="w-5 h-5 text-blue-500" />;
  };

  const getCallStatus = (call: Call) => {
    const isOutgoing = call.caller.id === user?.id;
    
    switch (call.status) {
      case 'missed':
        return isOutgoing ? 'Not answered' : 'Missed';
      case 'rejected':
        return isOutgoing ? 'Declined' : 'Rejected';
      case 'ended':
        if (call.duration) {
          const minutes = Math.floor(call.duration / 60);
          const seconds = call.duration % 60;
          return `${minutes}:${seconds.toString().padStart(2, '0')}`;
        }
        return 'Ended';
      default:
        return call.status;
    }
  };

  const getOtherParticipant = (call: Call) => {
    if (call.caller.id === user?.id) {
      return call.receiver;
    }
    return call.caller;
  };

  // Group calls by date
  const groupCallsByDate = (calls: Call[]) => {
    const groups: { date: string; calls: Call[] }[] = [];
    
    calls.forEach(call => {
      const dateStr = format(new Date(call.createdAt), 'yyyy-MM-dd');
      const lastGroup = groups[groups.length - 1];
      
      if (lastGroup && lastGroup.date === dateStr) {
        lastGroup.calls.push(call);
      } else {
        groups.push({ date: dateStr, calls: [call] });
      }
    });
    
    return groups;
  };

  const callGroups = groupCallsByDate(callHistory);

  const formatDateHeader = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    if (format(date, 'yyyy-MM-dd') === format(today, 'yyyy-MM-dd')) {
      return 'Today';
    }
    if (format(date, 'yyyy-MM-dd') === format(yesterday, 'yyyy-MM-dd')) {
      return 'Yesterday';
    }
    return format(date, 'MMMM d, yyyy');
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-dark-100">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 dark:border-dark-200">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">
          Calls
        </h1>
      </div>

      {/* Call list */}
      <div className="flex-1 overflow-y-auto">
        {callHistory.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500">
            <Phone className="w-16 h-16 mb-4" />
            <h3 className="text-xl font-medium text-gray-900 dark:text-white mb-2">
              No call history
            </h3>
            <p>Your calls will appear here</p>
          </div>
        ) : (
          callGroups.map(group => (
            <div key={group.date}>
              <div className="px-4 py-2 bg-gray-50 dark:bg-dark-200 sticky top-0">
                <span className="text-sm font-medium text-gray-500">
                  {formatDateHeader(group.date)}
                </span>
              </div>
              
              {group.calls.map(call => {
                const other = getOtherParticipant(call);
                
                return (
                  <div
                    key={call.id}
                    className="flex items-center gap-4 p-4 hover:bg-gray-50 dark:hover:bg-dark-200 transition-colors"
                  >
                    <Avatar
                      src={other?.avatar}
                      name={other?.name || other?.phoneNumber}
                      size="lg"
                    />
                    
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 dark:text-white">
                        {other?.name || other?.phoneNumber}
                      </p>
                      <div className="flex items-center gap-2 text-sm">
                        {getCallIcon(call)}
                        <span className={cn(
                          call.status === 'missed' || call.status === 'rejected'
                            ? 'text-red-500'
                            : 'text-gray-500'
                        )}>
                          {getCallStatus(call)}
                        </span>
                        <span className="text-gray-400">•</span>
                        <span className="text-gray-500">
                          {format(new Date(call.createdAt), 'HH:mm')}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex gap-2">
                      <button
                        className="p-2 text-gray-500 hover:text-primary-500 hover:bg-gray-100 dark:hover:bg-dark-200 rounded-full transition-colors"
                      >
                        <Phone className="w-5 h-5" />
                      </button>
                      <button
                        className="p-2 text-gray-500 hover:text-primary-500 hover:bg-gray-100 dark:hover:bg-dark-200 rounded-full transition-colors"
                      >
                        <Video className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
