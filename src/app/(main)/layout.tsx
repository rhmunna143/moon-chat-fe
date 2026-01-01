'use client';

import { ReactNode } from 'react';
import { AuthGuard } from '@/components/auth';
import { Sidebar } from './Sidebar';
import { ToastContainer } from '@/components/ui';
import { useToast, useSocket } from '@/hooks';

interface ChatLayoutProps {
  children: ReactNode;
}

export default function ChatLayout({ children }: ChatLayoutProps) {
  const { toasts, removeToast } = useToast();
  useSocket(); // Initialize socket connection

  return (
    <AuthGuard>
      <div className="flex h-screen bg-gray-100 dark:bg-dark-300">
        <Sidebar />
        <main className="flex-1 overflow-hidden">
          {children}
        </main>
        <ToastContainer toasts={toasts} onClose={removeToast} />
      </div>
    </AuthGuard>
  );
}
