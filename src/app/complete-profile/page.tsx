'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Moon, User } from 'lucide-react';
import { useAuthStore, useEncryptionStore } from '@/stores';
import { Button, Input } from '@/components/ui';

export default function CompleteProfilePage() {
  const router = useRouter();
  const { register, pendingPhone, isLoading, error, setError } = useAuthStore();
  const { initialize: initializeEncryption } = useEncryptionStore();
  
  const [name, setName] = useState('');
  const [about, setAbout] = useState('');

  useEffect(() => {
    if (!pendingPhone) {
      router.replace('/login');
    }
  }, [pendingPhone, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Please enter your name');
      return;
    }

    if (!pendingPhone) return;

    try {
      await register({
        phoneNumber: pendingPhone,
        name: name.trim(),
        about: about.trim() || undefined,
      });
      
      // Initialize encryption keys after successful registration
      // Don't block navigation on this - it can be retried later
      initializeEncryption().catch(console.error);
      
      router.push('/chat');
    } catch {
      // Error is already set in the store
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-dark-300 p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-primary-500 to-primary-700 rounded-2xl mb-4">
            <Moon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Complete Your Profile
          </h1>
          <p className="text-gray-500 mt-1">
            Tell us a bit about yourself
          </p>
        </div>

        {/* Form */}
        <div className="bg-white dark:bg-dark-100 rounded-2xl shadow-xl p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400 text-sm">
                {error}
              </div>
            )}

            <div className="flex justify-center mb-4">
              <div className="w-24 h-24 bg-gray-200 dark:bg-dark-200 rounded-full flex items-center justify-center">
                <User className="w-12 h-12 text-gray-400" />
              </div>
            </div>

            <Input
              label="Name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              required
            />

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                About (optional)
              </label>
              <textarea
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                placeholder="Tell others about yourself"
                rows={3}
                className="w-full px-3 py-2 bg-gray-100 dark:bg-dark-200 border border-gray-200 dark:border-dark-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent text-gray-900 dark:text-white placeholder-gray-400 resize-none"
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={isLoading || !name.trim()}
              isLoading={isLoading}
            >
              Get Started
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
