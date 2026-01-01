'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { 
  MessageSquare, 
  Users, 
  UserPlus, 
  Phone, 
  Settings, 
  LogOut,
  Moon
} from 'lucide-react';
import { useAuthStore, useFriendRequestStore } from '@/stores';
import { Avatar } from '@/components/ui';
import { cn } from '@/utils/cn';

const navItems = [
  { href: '/chat', icon: MessageSquare, label: 'Chats' },
  { href: '/contacts', icon: Users, label: 'Contacts' },
  { href: '/friend-requests', icon: UserPlus, label: 'Friend Requests', badge: true },
  { href: '/calls', icon: Phone, label: 'Calls' },
  { href: '/settings', icon: Settings, label: 'Settings' },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { received } = useFriendRequestStore();

  const pendingCount = (received || []).filter(r => r.status === 'pending').length;

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <aside className="w-20 lg:w-64 flex flex-col bg-white dark:bg-dark-100 border-r border-gray-200 dark:border-dark-200">
      {/* Logo */}
      <div className="p-4 lg:px-6">
        <Link href="/chat" className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-700 rounded-xl flex items-center justify-center flex-shrink-0">
            <Moon className="w-6 h-6 text-white" />
          </div>
          <span className="hidden lg:block text-xl font-bold text-gray-900 dark:text-white">
            MoonChat
          </span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2 lg:px-4 py-4 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const Icon = item.icon;
          
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-3 rounded-xl transition-colors relative',
                'justify-center lg:justify-start',
                isActive
                  ? 'bg-primary-500 text-white'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-200'
              )}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              <span className="hidden lg:block">{item.label}</span>
              
              {/* Badge for friend requests */}
              {item.badge && pendingCount > 0 && (
                <span className="absolute top-1 right-1 lg:relative lg:top-0 lg:right-0 lg:ml-auto px-2 py-0.5 bg-red-500 text-white text-xs rounded-full">
                  {pendingCount > 99 ? '99+' : pendingCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User profile */}
      <div className="p-4 border-t border-gray-200 dark:border-dark-200">
        <div className="flex items-center gap-3">
          <Avatar
            src={user?.avatar}
            name={user?.name || user?.phoneNumber}
            size="md"
          />
          <div className="hidden lg:block flex-1 min-w-0">
            <p className="font-medium text-gray-900 dark:text-white truncate">
              {user?.name || user?.phoneNumber}
            </p>
            <p className="text-sm text-gray-500 truncate">{user?.phoneNumber}</p>
          </div>
          <button
            onClick={handleLogout}
            className="hidden lg:block p-2 text-gray-400 hover:text-red-500 hover:bg-gray-100 dark:hover:bg-dark-200 rounded-lg transition-colors"
            title="Logout"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
