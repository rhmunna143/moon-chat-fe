import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authApi } from '@/services/api/auth';
import { socketService } from '@/services/socket';
import type { User } from '@/types';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  
  // OTP flow state
  pendingPhone: string | null;
  otpType: 'login' | 'registration' | null;
  verifiedCode: string | null;
  
  // Actions
  sendOTP: (phone: string, type: 'login' | 'registration') => Promise<void>;
  verifyOTP: (phone: string, code: string, type: 'login' | 'registration') => Promise<{ isNewUser: boolean }>;
  register: (data: { phoneNumber: string; name: string; about?: string }) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<void>;
  fetchCurrentUser: () => Promise<void>;
  setError: (error: string | null) => void;
  clearPendingOTP: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      pendingPhone: null,
      otpType: null,
      verifiedCode: null,

      sendOTP: async (phone: string, type: 'login' | 'registration') => {
        set({ isLoading: true, error: null });
        try {
          await authApi.sendOTP({ phoneNumber: phone, type });
          set({ pendingPhone: phone, otpType: type, isLoading: false });
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Failed to send OTP';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      verifyOTP: async (phone: string, code: string, type: 'login' | 'registration') => {
        set({ isLoading: true, error: null });
        try {
          const response = await authApi.verifyOTP({ phoneNumber: phone, code, type });
          
          // Check if this is a login response with jwt (existing user)
          // or a registration verification response (new user)
          // Response can be { data: { jwt, user } } or { jwt, user } or { success, message, verified }
          const authData = response.data || response;
          const jwt = (authData as { jwt?: string }).jwt;
          const user = (authData as { user?: User }).user;
          
          if (jwt && user) {
            // User exists, log them in
            localStorage.setItem('token', jwt);
            socketService.connect(jwt);
            
            set({
              user: user,
              token: jwt,
              isAuthenticated: true,
              isLoading: false,
              pendingPhone: null,
              otpType: null,
            });
            
            return { isNewUser: false };
          } else {
            // New user, needs registration (response is { success, message, verified })
            // Store the verified code for registration
            set({ isLoading: false, verifiedCode: code });
            return { isNewUser: true };
          }
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Invalid OTP';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      register: async (data: { phoneNumber: string; name: string; about?: string }) => {
        set({ isLoading: true, error: null });
        try {
          const { verifiedCode } = get();
          if (!verifiedCode) {
            throw new Error('OTP verification required');
          }
          const response = await authApi.register({ ...data, code: verifiedCode });
          
          // Response can be { data: { jwt, user } } or { jwt, user }
          const authData = response.data || response;
          const jwt = (authData as { jwt?: string }).jwt;
          const user = (authData as { user?: User }).user;
          
          if (!jwt || !user) {
            throw new Error('Invalid registration response');
          }
          
          localStorage.setItem('token', jwt);
          socketService.connect(jwt);
          
          set({
            user: user,
            token: jwt,
            isAuthenticated: true,
            isLoading: false,
            pendingPhone: null,
            otpType: null,
            verifiedCode: null,
          });
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Registration failed';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      logout: async () => {
        try {
          await authApi.logout();
        } catch (error) {
          // Ignore logout errors
        } finally {
          localStorage.removeItem('token');
          socketService.disconnect();
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            pendingPhone: null,
            otpType: null,
          });
        }
      },

      updateProfile: async (data: Partial<User>) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authApi.updateCurrentUser(data);
          set({ user: response.data, isLoading: false });
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Failed to update profile';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      fetchCurrentUser: async () => {
        // If already authenticated with user data, don't fetch again
        const { isAuthenticated, user } = get();
        if (isAuthenticated && user) {
          return;
        }
        
        const token = localStorage.getItem('token');
        if (!token) {
          set({ isLoading: false });
          return;
        }

        set({ isLoading: true });
        try {
          const response = await authApi.getCurrentUser();
          // Response can be { data: user } or just user
          const userData = response.data || response;
          socketService.connect(token);
          set({
            user: userData as User,
            token,
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (error) {
          // If API fails but we have user data in storage, keep authenticated
          const storedUser = get().user;
          if (storedUser) {
            socketService.connect(token);
            set({ isAuthenticated: true, isLoading: false });
            return;
          }
          
          localStorage.removeItem('token');
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,
          });
        }
      },

      setError: (error: string | null) => set({ error }),
      
      clearPendingOTP: () => set({ pendingPhone: null, otpType: null }),
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
