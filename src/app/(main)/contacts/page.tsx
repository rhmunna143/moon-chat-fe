'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, UserPlus, MessageSquare, MoreVertical, Trash2 } from 'lucide-react';
import { Input, Avatar, Modal, Button } from '@/components/ui';
import { useContactStore, useAuthStore, useChatStore } from '@/stores';
import { Contact } from '@/types';
import { conversationsApi } from '@/services/api';
import { cn } from '@/utils/cn';

export default function ContactsPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { contacts, fetchContacts, deleteContact, isLoading } = useContactStore();
  const { setActiveConversation, fetchConversations } = useChatStore();

  const [search, setSearch] = useState('');
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [contactToDelete, setContactToDelete] = useState<Contact | null>(null);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const filteredContacts = contacts.filter(contact =>
    contact.user?.name?.toLowerCase().includes(search.toLowerCase()) ||
    contact.user?.phoneNumber?.toLowerCase().includes(search.toLowerCase()) ||
    contact.nickname?.toLowerCase().includes(search.toLowerCase())
  );

  // Group contacts by first letter
  const groupedContacts = filteredContacts.reduce((groups, contact) => {
    const name = contact.nickname || contact.user?.name || '';
    const letter = name.charAt(0).toUpperCase() || '#';
    if (!groups[letter]) {
      groups[letter] = [];
    }
    groups[letter].push(contact);
    return groups;
  }, {} as Record<string, Contact[]>);

  const sortedLetters = Object.keys(groupedContacts).sort();

  const handleStartChat = async (contact: Contact) => {
    try {
      const response = await conversationsApi.create({
        participantId: contact.user.id,
        type: 'private',
      });

      if (response.data) {
        setActiveConversation(response.data.id);
        await fetchConversations();
        router.push(`/chat?id=${response.data.id}`);
      }
    } catch (error) {
      console.error('Failed to create conversation:', error);
    }
  };

  const handleDeleteContact = async () => {
    if (!contactToDelete) return;

    try {
      await deleteContact(contactToDelete.id);
      setShowDeleteConfirm(false);
      setContactToDelete(null);
      setSelectedContact(null);
    } catch (error) {
      console.error('Failed to delete contact:', error);
    }
  };

  return (
    <div className="flex h-full">
      {/* Contact list */}
      <div className="w-full md:w-80 lg:w-96 flex-shrink-0 border-r border-gray-200 dark:border-dark-200 bg-white dark:bg-dark-100 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-gray-200 dark:border-dark-200">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              Contacts
            </h1>
            <button
              onClick={() => router.push('/friend-requests')}
              className="p-2 text-primary-500 hover:bg-gray-100 dark:hover:bg-dark-200 rounded-full transition-colors"
              title="Add contact"
            >
              <UserPlus className="w-5 h-5" />
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search contacts..."
              className="w-full pl-10 pr-4 py-2 bg-gray-100 dark:bg-dark-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 text-gray-900 dark:text-white placeholder-gray-500"
            />
          </div>
        </div>

        {/* Contact list */}
        <div className="flex-1 overflow-y-auto">
          {sortedLetters.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full p-4 text-gray-500">
              <UserPlus className="w-12 h-12 mb-2" />
              <p>No contacts yet</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => router.push('/friend-requests')}
              >
                Add Friends
              </Button>
            </div>
          ) : (
            sortedLetters.map(letter => (
              <div key={letter}>
                <div className="px-4 py-2 bg-gray-50 dark:bg-dark-200 sticky top-0">
                  <span className="text-sm font-medium text-gray-500">{letter}</span>
                </div>
                {groupedContacts[letter].map(contact => (
                  <button
                    key={contact.id}
                    onClick={() => setSelectedContact(contact)}
                    className={cn(
                      'flex items-center gap-3 w-full p-4 hover:bg-gray-50 dark:hover:bg-dark-200 transition-colors',
                      selectedContact?.id === contact.id && 'bg-gray-100 dark:bg-dark-200'
                    )}
                  >
                    <Avatar
                      src={contact.user?.avatar}
                      name={contact.nickname || contact.user?.name}
                      online={contact.user?.isOnline}
                    />
                    <div className="flex-1 text-left min-w-0">
                      <p className="font-medium text-gray-900 dark:text-white truncate">
                        {contact.nickname || contact.user?.name}
                      </p>
                      <p className="text-sm text-gray-500 truncate">
                        {contact.user?.phoneNumber}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Contact details */}
      <div className="flex-1 hidden md:flex">
        {selectedContact ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8">
            <Avatar
              src={selectedContact.user?.avatar}
              name={selectedContact.nickname || selectedContact.user?.name}
              size="xl"
            />
            <h2 className="mt-4 text-2xl font-bold text-gray-900 dark:text-white">
              {selectedContact.nickname || selectedContact.user?.name}
            </h2>
            <p className="text-gray-500">{selectedContact.user?.phoneNumber}</p>

            {selectedContact.user?.about && (
              <p className="mt-4 text-center text-gray-600 dark:text-gray-400 max-w-md">
                {selectedContact.user.about}
              </p>
            )}

            <div className="flex gap-4 mt-8">
              <Button
                onClick={() => handleStartChat(selectedContact)}
                className="flex items-center gap-2"
              >
                <MessageSquare className="w-5 h-5" />
                Message
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setContactToDelete(selectedContact);
                  setShowDeleteConfirm(true);
                }}
                className="flex items-center gap-2"
              >
                <Trash2 className="w-5 h-5" />
                Remove
              </Button>
            </div>

            {/* Contact info */}
            <div className="mt-8 w-full max-w-md">
              <h3 className="text-sm font-medium text-gray-500 mb-4">Contact Info</h3>
              <div className="bg-white dark:bg-dark-100 rounded-xl p-4 space-y-4">
                <div>
                  <p className="text-xs text-gray-500">Phone</p>
                  <p className="text-gray-900 dark:text-white">
                    {selectedContact.user?.phoneNumber}
                  </p>
                </div>
                {selectedContact.user?.about && (
                  <div>
                    <p className="text-xs text-gray-500">About</p>
                    <p className="text-gray-900 dark:text-white">
                      {selectedContact.user.about}
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-xs text-gray-500">Status</p>
                  <p className={selectedContact.user?.isOnline ? 'text-green-500' : 'text-gray-500'}>
                    {selectedContact.user?.isOnline ? 'Online' : 'Offline'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
            <UserPlus className="w-16 h-16 mb-4" />
            <h3 className="text-xl font-medium text-gray-900 dark:text-white mb-2">
              Select a contact
            </h3>
            <p>Choose a contact to view details</p>
          </div>
        )}
      </div>

      {/* Delete confirmation modal */}
      <Modal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        title="Remove Contact"
      >
        <p className="text-gray-600 dark:text-gray-400 mb-6">
          Are you sure you want to remove{' '}
          <span className="font-medium text-gray-900 dark:text-white">
            {contactToDelete?.nickname || contactToDelete?.user?.name}
          </span>{' '}
          from your contacts?
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setShowDeleteConfirm(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDeleteContact}>
            Remove
          </Button>
        </div>
      </Modal>
    </div>
  );
}
