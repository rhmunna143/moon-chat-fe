'use client';

import { Suspense, useEffect, useState, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { 
  Phone, 
  PhoneOff, 
  Video, 
  VideoOff, 
  Mic, 
  MicOff,
  Volume2,
  VolumeX,
  ScreenShare,
  ScreenShareOff,
  X
} from 'lucide-react';
import { Avatar, Button } from '@/components/ui';
import { useCallStore, useAuthStore, useChatStore } from '@/stores';
import { cn } from '@/utils/cn';

function CallContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const conversationId = searchParams.get('conversationId');
  const callType = searchParams.get('type') as 'audio' | 'video';

  const { user } = useAuthStore();
  const { conversations } = useChatStore();
  const { 
    activeCall, 
    isMuted,
    isVideoOff,
    localStream,
    remoteStream,
    initiateCall,
    endCall,
    toggleMute,
    toggleVideo,
  } = useCallStore();

  const [callDuration, setCallDuration] = useState(0);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  const conversation = conversations.find(c => c.id === conversationId);
  const otherParticipant = conversation?.participants.find(p => p.id !== user?.id);

  const isCallActive = activeCall !== null && activeCall.status === 'ongoing';
  const isVideoEnabled = !isVideoOff;

  useEffect(() => {
    if (conversationId && otherParticipant && callType && user) {
      initiateCall(otherParticipant.id, callType, user, otherParticipant);
    }
  }, [conversationId, otherParticipant, callType, user, initiateCall]);

  // Attach streams to video elements
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isCallActive) {
      timer = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isCallActive]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleEndCall = () => {
    endCall();
    router.back();
  };

  const handleToggleScreenShare = () => {
    setIsScreenSharing(!isScreenSharing);
    // TODO: Implement screen sharing
  };

  if (!conversation || !otherParticipant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-300">
        <p className="text-white">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-dark-300 flex flex-col">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 p-4 z-10">
        <button
          onClick={handleEndCall}
          className="p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors"
        >
          <X className="w-6 h-6 text-white" />
        </button>
      </div>

      {/* Main content */}
      <div className="flex-1 flex items-center justify-center relative">
        {callType === 'video' ? (
          <>
            {/* Remote video (full screen) */}
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="absolute inset-0 w-full h-full object-cover"
            />
            
            {/* Local video (picture in picture) */}
            <div className="absolute top-20 right-4 w-32 h-48 bg-dark-200 rounded-xl overflow-hidden shadow-lg">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {!isVideoEnabled && (
                <div className="absolute inset-0 flex items-center justify-center bg-dark-100">
                  <Avatar
                    src={user?.avatar}
                    name={user?.name || user?.phoneNumber}
                    size="lg"
                  />
                </div>
              )}
            </div>
          </>
        ) : (
          /* Audio call - show avatar */
          <div className="text-center">
            <Avatar
              src={otherParticipant.avatar}
              name={otherParticipant.name || otherParticipant.phoneNumber}
              size="xl"
              className="w-32 h-32 mx-auto"
            />
            <h2 className="mt-6 text-2xl font-bold text-white">
              {otherParticipant.name || otherParticipant.phoneNumber}
            </h2>
            <p className="mt-2 text-gray-400">
              {isCallActive ? formatDuration(callDuration) : 'Calling...'}
            </p>
          </div>
        )}
      </div>

      {/* Call status */}
      {callType === 'video' && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
          {!isCallActive && (
            <>
              <Avatar
                src={otherParticipant.avatar}
                name={otherParticipant.name || otherParticipant.phoneNumber}
                size="xl"
                className="w-24 h-24 mx-auto"
              />
              <h2 className="mt-4 text-xl font-bold text-white">
                {otherParticipant.name || otherParticipant.phoneNumber}
              </h2>
              <p className="mt-2 text-gray-400">Calling...</p>
            </>
          )}
        </div>
      )}

      {/* Controls */}
      <div className="p-8">
        <div className="flex items-center justify-center gap-4">
          {/* Mute */}
          <button
            onClick={toggleMute}
            className={cn(
              'p-4 rounded-full transition-colors',
              isMuted
                ? 'bg-red-500 hover:bg-red-600'
                : 'bg-white/10 hover:bg-white/20'
            )}
          >
            {isMuted ? (
              <MicOff className="w-6 h-6 text-white" />
            ) : (
              <Mic className="w-6 h-6 text-white" />
            )}
          </button>

          {/* Video toggle (only for video calls) */}
          {callType === 'video' && (
            <button
              onClick={toggleVideo}
              className={cn(
                'p-4 rounded-full transition-colors',
                !isVideoEnabled
                  ? 'bg-red-500 hover:bg-red-600'
                  : 'bg-white/10 hover:bg-white/20'
              )}
            >
              {isVideoEnabled ? (
                <Video className="w-6 h-6 text-white" />
              ) : (
                <VideoOff className="w-6 h-6 text-white" />
              )}
            </button>
          )}

          {/* Speaker */}
          <button
            onClick={() => setIsSpeakerOn(!isSpeakerOn)}
            className={cn(
              'p-4 rounded-full transition-colors',
              !isSpeakerOn
                ? 'bg-red-500 hover:bg-red-600'
                : 'bg-white/10 hover:bg-white/20'
            )}
          >
            {isSpeakerOn ? (
              <Volume2 className="w-6 h-6 text-white" />
            ) : (
              <VolumeX className="w-6 h-6 text-white" />
            )}
          </button>

          {/* Screen share (only for video calls) */}
          {callType === 'video' && (
            <button
              onClick={handleToggleScreenShare}
              className={cn(
                'p-4 rounded-full transition-colors',
                isScreenSharing
                  ? 'bg-primary-500 hover:bg-primary-600'
                  : 'bg-white/10 hover:bg-white/20'
              )}
            >
              {isScreenSharing ? (
                <ScreenShareOff className="w-6 h-6 text-white" />
              ) : (
                <ScreenShare className="w-6 h-6 text-white" />
              )}
            </button>
          )}

          {/* End call */}
          <button
            onClick={handleEndCall}
            className="p-4 bg-red-500 hover:bg-red-600 rounded-full transition-colors"
          >
            <PhoneOff className="w-6 h-6 text-white" />
          </button>
        </div>
      </div>
    </div>
  );
}

function CallLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-300">
      <div className="animate-pulse text-white">Loading call...</div>
    </div>
  );
}

export default function CallPage() {
  return (
    <Suspense fallback={<CallLoading />}>
      <CallContent />
    </Suspense>
  );
}