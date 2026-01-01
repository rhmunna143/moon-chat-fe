'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Moon, ArrowLeft } from 'lucide-react';
import { useAuthStore, useEncryptionStore } from '@/stores';
import { Button } from '@/components/ui';

export default function VerifyOtpPage() {
  const router = useRouter();
  const { 
    verifyOTP, 
    sendOTP, 
    isLoading, 
    error, 
    setError, 
    pendingPhone, 
    otpType 
  } = useAuthStore();
  const { initialize: initializeEncryption } = useEncryptionStore();
  
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [resendTimer, setResendTimer] = useState(60);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (!pendingPhone) {
      router.replace('/login');
    }
  }, [pendingPhone, router]);

  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  const handleChange = (index: number, value: string) => {
    if (value.length > 1) {
      // Handle paste
      const values = value.slice(0, 6).split('');
      const newOtp = [...otp];
      values.forEach((v, i) => {
        if (index + i < 6) {
          newOtp[index + i] = v;
        }
      });
      setOtp(newOtp);
      const nextIndex = Math.min(index + values.length, 5);
      inputRefs.current[nextIndex]?.focus();
    } else {
      const newOtp = [...otp];
      newOtp[index] = value;
      setOtp(newOtp);
      
      if (value && index < 5) {
        inputRefs.current[index + 1]?.focus();
      }
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const otpCode = otp.join('');
    if (otpCode.length !== 6 || !pendingPhone || !otpType) return;

    try {
      const result = await verifyOTP(pendingPhone, otpCode, otpType);
      
      if (result.isNewUser) {
        // New user needs to complete registration
        router.push('/complete-profile');
      } else {
        // Existing user - initialize encryption keys and go to chat
        // Don't block navigation on this - it can be retried later
        initializeEncryption().catch(console.error);
        router.push('/chat');
      }
    } catch {
      // Error is already set in the store
    }
  };

  const handleResend = async () => {
    if (resendTimer > 0 || !pendingPhone || !otpType) return;
    
    try {
      await sendOTP(pendingPhone, otpType);
      setResendTimer(60);
      setOtp(['', '', '', '', '', '']);
    } catch {
      // Error is already set in the store
    }
  };

  const isOtpComplete = otp.every(digit => digit !== '');

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-dark-300 p-4">
      <div className="w-full max-w-md">
        {/* Back button */}
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 mb-8"
        >
          <ArrowLeft className="w-5 h-5" />
          Back
        </button>

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-primary-500 to-primary-700 rounded-2xl mb-4">
            <Moon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Verify your phone
          </h1>
          <p className="text-gray-500 mt-1">
            We&apos;ve sent a 6-digit code to {pendingPhone}
          </p>
        </div>

        {/* Form */}
        <div className="bg-white dark:bg-dark-100 rounded-2xl shadow-xl p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400 text-sm text-center">
                {error}
              </div>
            )}

            {/* OTP inputs */}
            <div className="flex justify-center gap-2">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => { inputRefs.current[index] = el; }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={digit}
                  onChange={(e) => handleChange(index, e.target.value.replace(/\D/g, ''))}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  className="w-12 h-14 text-center text-2xl font-semibold bg-gray-100 dark:bg-dark-200 border border-gray-200 dark:border-dark-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent text-gray-900 dark:text-white"
                />
              ))}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={isLoading || !isOtpComplete}
              isLoading={isLoading}
            >
              Verify Phone
            </Button>
          </form>

          {/* Resend */}
          <div className="mt-6 text-center">
            <p className="text-gray-500 text-sm">
              Didn&apos;t receive the code?{' '}
              {resendTimer > 0 ? (
                <span className="text-gray-400">
                  Resend in {resendTimer}s
                </span>
              ) : (
                <button
                  onClick={handleResend}
                  disabled={isLoading}
                  className="text-primary-500 hover:text-primary-600 font-medium"
                >
                  Resend
                </button>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
