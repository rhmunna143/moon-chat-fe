'use client';

import { useEffect, useState } from 'react';
import { Search, UserPlus, Check, X, Send } from 'lucide-react';
import { Input, Avatar, Button, Modal, Spinner } from '@/components/ui';
import { useFriendRequestStore, useAuthStore } from '@/stores';
import { FriendRequest } from '@/types';
import { cn } from '@/utils/cn';

type Tab = 'received' | 'sent' | 'send';

export default function FriendRequestsPage() {
  const { user } = useAuthStore();
  const {
    received,
    sent,
    fetchRequests,
    sendRequest,
    acceptRequest,
    rejectRequest,
    cancelRequest,
    isLoading,
    error,
  } = useFriendRequestStore();

  const [activeTab, setActiveTab] = useState<Tab>('received');
  const [searchPhone, setSearchPhone] = useState('');
  const [sendError, setSendError] = useState('');
  const [sendSuccess, setSendSuccess] = useState(false);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleSendRequest = async () => {
    if (!searchPhone.trim()) return;

    setSendError('');
    setSendSuccess(false);

    try {
      await sendRequest(searchPhone.trim());
      setSendSuccess(true);
      setSearchPhone('');
      setTimeout(() => setSendSuccess(false), 3000);
    } catch (err: any) {
      setSendError(err.message || 'Failed to send friend request');
    }
  };

  const handleAccept = async (request: FriendRequest) => {
    try {
      await acceptRequest(request.id);
    } catch (err) {
      console.error('Failed to accept request:', err);
    }
  };

  const handleReject = async (request: FriendRequest) => {
    try {
      await rejectRequest(request.id);
    } catch (err) {
      console.error('Failed to reject request:', err);
    }
  };

  const handleCancel = async (request: FriendRequest) => {
    try {
      await cancelRequest(request.id);
    } catch (err) {
      console.error('Failed to cancel request:', err);
    }
  };

  const pendingReceived = received.filter(r => r.status === 'pending');
  const pendingSent = sent.filter(r => r.status === 'pending');

  const tabs = [
    { id: 'received' as Tab, label: 'Received', count: pendingReceived.length },
    { id: 'sent' as Tab, label: 'Sent', count: pendingSent.length },
    { id: 'send' as Tab, label: 'Send Request', count: 0 },
  ];

  return (
    <div className="flex flex-col h-full bg-white dark:bg-dark-100">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 dark:border-dark-200">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
          Friend Requests
        </h1>

        {/* Tabs */}
        <div className="flex gap-2">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-medium transition-colors relative',
                activeTab === tab.id
                  ? 'bg-primary-500 text-white'
                  : 'bg-gray-100 dark:bg-dark-200 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-dark-300'
              )}
            >
              {tab.label}
              {tab.count > 0 && (
                <span className="ml-2 px-1.5 py-0.5 bg-red-500 text-white text-xs rounded-full">
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            {/* Received requests */}
            {activeTab === 'received' && (
              <div className="space-y-3">
                {pendingReceived.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <UserPlus className="w-12 h-12 mx-auto mb-2" />
                    <p>No pending friend requests</p>
                  </div>
                ) : (
                  pendingReceived.map(request => (
                    <div
                      key={request.id}
                      className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-dark-200 rounded-xl"
                    >
                      <Avatar
                        src={request.sender?.avatar}
                        name={request.sender?.name || request.sender?.phoneNumber}
                        size="lg"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 dark:text-white">
                          {request.sender?.name || 'Unknown'}
                        </p>
                        <p className="text-sm text-gray-500">
                          {request.sender?.phoneNumber}
                        </p>
                        {request.message && (
                          <p className="text-xs text-gray-400 mt-1 italic">
                            "{request.message}"
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleAccept(request)}
                          className="flex items-center gap-1"
                        >
                          <Check className="w-4 h-4" />
                          Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleReject(request)}
                          className="flex items-center gap-1"
                        >
                          <X className="w-4 h-4" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Sent requests */}
            {activeTab === 'sent' && (
              <div className="space-y-3">
                {pendingSent.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <Send className="w-12 h-12 mx-auto mb-2" />
                    <p>No pending sent requests</p>
                  </div>
                ) : (
                  pendingSent.map(request => (
                    <div
                      key={request.id}
                      className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-dark-200 rounded-xl"
                    >
                      <Avatar
                        name={request.receiverPhone}
                        size="lg"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 dark:text-white">
                          {request.receiverPhone}
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          Pending...
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleCancel(request)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Send request */}
            {activeTab === 'send' && (
              <div className="max-w-md mx-auto">
                <div className="text-center mb-6">
                  <UserPlus className="w-16 h-16 mx-auto mb-4 text-primary-500" />
                  <h2 className="text-lg font-medium text-gray-900 dark:text-white">
                    Add a friend
                  </h2>
                  <p className="text-gray-500">
                    Enter their phone number to send a friend request
                  </p>
                </div>

                <div className="space-y-4">
                  {sendError && (
                    <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400 text-sm">
                      {sendError}
                    </div>
                  )}

                  {sendSuccess && (
                    <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-green-600 dark:text-green-400 text-sm">
                      Friend request sent successfully!
                    </div>
                  )}

                  <div className="flex gap-2">
                    <Input
                      placeholder="Enter phone number..."
                      value={searchPhone}
                      onChange={(e) => setSearchPhone(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSendRequest()}
                      className="flex-1"
                    />
                    <Button
                      onClick={handleSendRequest}
                      disabled={!searchPhone.trim() || isLoading}
                      isLoading={isLoading}
                    >
                      <Send className="w-5 h-5" />
                    </Button>
                  </div>

                  <p className="text-xs text-gray-500 text-center">
                    You can add friends by their phone number
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
