'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  User, 
  Bell, 
  Shield, 
  Palette, 
  HelpCircle, 
  LogOut,
  ChevronRight,
  Moon,
  Sun,
  Monitor,
  Camera,
  Edit
} from 'lucide-react';
import { Avatar, Button, Modal, Input } from '@/components/ui';
import { useAuthStore } from '@/stores';
import { useTheme } from '@/hooks';
import { cn } from '@/utils/cn';

type SettingsSection = 'profile' | 'notifications' | 'privacy' | 'appearance' | 'help';

export default function SettingsPage() {
  const router = useRouter();
  const { user, logout, updateProfile } = useAuthStore();
  const { theme, setTheme } = useTheme();

  const [activeSection, setActiveSection] = useState<SettingsSection>('profile');
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    about: user?.about || '',
  });

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const handleUpdateProfile = async () => {
    try {
      await updateProfile(profileForm);
      setShowEditProfile(false);
    } catch (error) {
      console.error('Failed to update profile:', error);
    }
  };

  const menuItems = [
    { id: 'profile' as const, icon: User, label: 'Profile' },
    { id: 'notifications' as const, icon: Bell, label: 'Notifications' },
    { id: 'privacy' as const, icon: Shield, label: 'Privacy & Security' },
    { id: 'appearance' as const, icon: Palette, label: 'Appearance' },
    { id: 'help' as const, icon: HelpCircle, label: 'Help & Support' },
  ];

  return (
    <div className="flex h-full">
      {/* Menu */}
      <div className="w-full md:w-80 lg:w-96 flex-shrink-0 border-r border-gray-200 dark:border-dark-200 bg-white dark:bg-dark-100 flex flex-col">
        <div className="p-4 border-b border-gray-200 dark:border-dark-200">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">
            Settings
          </h1>
        </div>

        <nav className="flex-1 py-2">
          {menuItems.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              className={cn(
                'flex items-center gap-3 w-full px-4 py-3 transition-colors',
                activeSection === item.id
                  ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-500'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-dark-200'
              )}
            >
              <item.icon className="w-5 h-5" />
              <span>{item.label}</span>
              <ChevronRight className="w-5 h-5 ml-auto" />
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-200 dark:border-dark-200">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-4 py-3 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span>Log out</span>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto bg-gray-50 dark:bg-dark-200 p-6">
        {/* Profile section */}
        {activeSection === 'profile' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="bg-white dark:bg-dark-100 rounded-2xl p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
                Profile
              </h2>

              <div className="flex items-center gap-6">
                <div className="relative">
                  <Avatar
                    src={user?.avatar}
                    name={user?.name || user?.phoneNumber}
                    size="xl"
                  />
                  <button className="absolute bottom-0 right-0 p-2 bg-primary-500 text-white rounded-full hover:bg-primary-600 transition-colors">
                    <Camera className="w-4 h-4" />
                  </button>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                    {user?.name || 'Unknown'}
                  </h3>
                  <p className="text-gray-500">{user?.phoneNumber}</p>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                <div>
                  <label className="text-sm text-gray-500">Name</label>
                  <p className="text-gray-900 dark:text-white">
                    {user?.name || 'Not set'}
                  </p>
                </div>
                <div>
                  <label className="text-sm text-gray-500">Phone Number</label>
                  <p className="text-gray-900 dark:text-white">{user?.phoneNumber}</p>
                </div>
                <div>
                  <label className="text-sm text-gray-500">About</label>
                  <p className="text-gray-900 dark:text-white">
                    {user?.about || 'No about info yet'}
                  </p>
                </div>
              </div>

              <Button
                className="mt-6"
                onClick={() => setShowEditProfile(true)}
              >
                <Edit className="w-4 h-4 mr-2" />
                Edit Profile
              </Button>
            </div>
          </div>
        )}

        {/* Notifications section */}
        {activeSection === 'notifications' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="bg-white dark:bg-dark-100 rounded-2xl p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
                Notifications
              </h2>

              <div className="space-y-4">
                {[
                  { label: 'Message notifications', description: 'Show notifications for new messages' },
                  { label: 'Call notifications', description: 'Show notifications for incoming calls' },
                  { label: 'Friend request notifications', description: 'Show notifications for friend requests' },
                  { label: 'Sound', description: 'Play sound for notifications' },
                ].map((item, index) => (
                  <div key={index} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">
                        {item.label}
                      </p>
                      <p className="text-sm text-gray-500">{item.description}</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" className="sr-only peer" defaultChecked />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 dark:peer-focus:ring-primary-800 rounded-full peer dark:bg-dark-200 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary-500"></div>
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Privacy section */}
        {activeSection === 'privacy' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="bg-white dark:bg-dark-100 rounded-2xl p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
                Privacy & Security
              </h2>

              <div className="space-y-4">
                {[
                  { label: 'Show online status', description: 'Let others see when you\'re online' },
                  { label: 'Read receipts', description: 'Let others know when you\'ve read their messages' },
                  { label: 'Two-factor authentication', description: 'Add an extra layer of security' },
                ].map((item, index) => (
                  <div key={index} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">
                        {item.label}
                      </p>
                      <p className="text-sm text-gray-500">{item.description}</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" className="sr-only peer" defaultChecked />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 dark:peer-focus:ring-primary-800 rounded-full peer dark:bg-dark-200 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary-500"></div>
                    </label>
                  </div>
                ))}
              </div>

              <div className="mt-6 pt-6 border-t border-gray-200 dark:border-dark-200">
                <h3 className="font-medium text-gray-900 dark:text-white mb-4">
                  Encryption Keys
                </h3>
                <p className="text-sm text-gray-500 mb-4">
                  Your messages are end-to-end encrypted. Only you and the recipient can read them.
                </p>
                <Button variant="outline" size="sm">
                  Regenerate Keys
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Appearance section */}
        {activeSection === 'appearance' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="bg-white dark:bg-dark-100 rounded-2xl p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
                Appearance
              </h2>

              <div className="space-y-4">
                <p className="text-sm text-gray-500">Choose your preferred theme</p>
                
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { id: 'light', icon: Sun, label: 'Light' },
                    { id: 'dark', icon: Moon, label: 'Dark' },
                    { id: 'system', icon: Monitor, label: 'System' },
                  ].map(item => (
                    <button
                      key={item.id}
                      onClick={() => setTheme(item.id as any)}
                      className={cn(
                        'flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-colors',
                        theme === item.id
                          ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                          : 'border-gray-200 dark:border-dark-200 hover:border-gray-300 dark:hover:border-dark-100'
                      )}
                    >
                      <item.icon className={cn(
                        'w-8 h-8',
                        theme === item.id ? 'text-primary-500' : 'text-gray-400'
                      )} />
                      <span className={cn(
                        'text-sm font-medium',
                        theme === item.id ? 'text-primary-500' : 'text-gray-600 dark:text-gray-400'
                      )}>
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Help section */}
        {activeSection === 'help' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="bg-white dark:bg-dark-100 rounded-2xl p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
                Help & Support
              </h2>

              <div className="space-y-4">
                <a href="#" className="block p-4 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-200 transition-colors">
                  <p className="font-medium text-gray-900 dark:text-white">FAQ</p>
                  <p className="text-sm text-gray-500">Frequently asked questions</p>
                </a>
                <a href="#" className="block p-4 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-200 transition-colors">
                  <p className="font-medium text-gray-900 dark:text-white">Contact Support</p>
                  <p className="text-sm text-gray-500">Get help from our team</p>
                </a>
                <a href="#" className="block p-4 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-200 transition-colors">
                  <p className="font-medium text-gray-900 dark:text-white">Privacy Policy</p>
                  <p className="text-sm text-gray-500">Read our privacy policy</p>
                </a>
                <a href="#" className="block p-4 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-200 transition-colors">
                  <p className="font-medium text-gray-900 dark:text-white">Terms of Service</p>
                  <p className="text-sm text-gray-500">Read our terms of service</p>
                </a>
              </div>

              <div className="mt-6 pt-6 border-t border-gray-200 dark:border-dark-200 text-center">
                <p className="text-sm text-gray-500">MoonChat v1.0.0</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Edit profile modal */}
      <Modal
        isOpen={showEditProfile}
        onClose={() => setShowEditProfile(false)}
        title="Edit Profile"
      >
        <div className="space-y-4">
          <Input
            label="Name"
            value={profileForm.name}
            onChange={(e) => setProfileForm(prev => ({ ...prev, name: e.target.value }))}
            placeholder="Your name"
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              About
            </label>
            <textarea
              value={profileForm.about}
              onChange={(e) => setProfileForm(prev => ({ ...prev, about: e.target.value }))}
              placeholder="Tell us about yourself"
              rows={3}
              className="w-full px-4 py-2 bg-gray-100 dark:bg-dark-200 border border-gray-200 dark:border-dark-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-gray-900 dark:text-white placeholder-gray-500"
            />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button variant="secondary" onClick={() => setShowEditProfile(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateProfile}>
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
