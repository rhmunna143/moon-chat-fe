import { create } from 'zustand';
import { callsApi } from '@/services/api/calls';
import { callManager } from '@/services/webrtc';
import { socketService } from '@/services/socket';
import type { Call, CallType, User } from '@/types';

interface CallState {
  activeCall: Call | null;
  incomingCall: (Call & { offer: RTCSessionDescriptionInit }) | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isMuted: boolean;
  isVideoOff: boolean;
  callHistory: Call[];
  isLoading: boolean;
  error: string | null;

  // Actions
  initiateCall: (userId: string, type: CallType, caller: User, receiver: User) => Promise<void>;
  answerCall: () => Promise<void>;
  rejectCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  toggleVideo: () => void;
  setIncomingCall: (call: Call & { offer: RTCSessionDescriptionInit }) => void;
  handleCallAccepted: (answer: RTCSessionDescriptionInit) => void;
  handleCallRejected: () => void;
  handleCallEnded: (duration?: number) => void;
  handleIceCandidate: (candidate: RTCIceCandidateInit) => void;
  fetchCallHistory: () => Promise<void>;
  clearIncomingCall: () => void;
}

export const useCallStore = create<CallState>((set, get) => ({
  activeCall: null,
  incomingCall: null,
  localStream: null,
  remoteStream: null,
  isMuted: false,
  isVideoOff: false,
  callHistory: [],
  isLoading: false,
  error: null,

  initiateCall: async (userId: string, type: CallType, caller: User, receiver: User) => {
    set({ isLoading: true, error: null });
    try {
      // Start WebRTC call
      const { localStream } = await callManager.startCall(userId, type, caller, receiver);

      // Create call record on server
      const response = await callsApi.initiate({
        receiverId: userId,
        type,
      });

      callManager.setCallId(response.data.id);

      set({
        activeCall: response.data,
        localStream,
        isMuted: false,
        isVideoOff: type === 'audio',
        isLoading: false,
      });

      // Set up event handlers
      callManager.on('stream:remote', ({ stream }: { stream: MediaStream }) => {
        set({ remoteStream: stream });
      });

      callManager.on('call:ended', () => {
        get().handleCallEnded();
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to start call';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  answerCall: async () => {
    const { incomingCall } = get();
    if (!incomingCall) return;

    set({ isLoading: true, error: null });
    try {
      const { localStream } = await callManager.answerCall(
        incomingCall.id,
        incomingCall.offer,
        incomingCall.type
      );

      set({
        activeCall: incomingCall,
        incomingCall: null,
        localStream,
        isMuted: false,
        isVideoOff: incomingCall.type === 'audio',
        isLoading: false,
      });

      // Set up event handlers
      callManager.on('stream:remote', ({ stream }: { stream: MediaStream }) => {
        set({ remoteStream: stream });
      });

      callManager.on('call:ended', () => {
        get().handleCallEnded();
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to answer call';
      set({ error: message, isLoading: false, incomingCall: null });
      throw error;
    }
  },

  rejectCall: () => {
    const { incomingCall } = get();
    if (incomingCall) {
      callManager.rejectCall(incomingCall.id);
      set({ incomingCall: null });
    }
  },

  endCall: () => {
    callManager.endCall();
    set({
      activeCall: null,
      localStream: null,
      remoteStream: null,
      isMuted: false,
      isVideoOff: false,
    });
  },

  toggleMute: () => {
    const isMuted = callManager.toggleMute();
    set({ isMuted });
  },

  toggleVideo: () => {
    const isVideoOff = callManager.toggleVideo();
    set({ isVideoOff });
  },

  setIncomingCall: (call: Call & { offer: RTCSessionDescriptionInit }) => {
    set({ incomingCall: call });
  },

  handleCallAccepted: (answer: RTCSessionDescriptionInit) => {
    callManager.handleAnswer(answer);
    set((state) => ({
      activeCall: state.activeCall 
        ? { ...state.activeCall, status: 'ongoing' } 
        : null,
    }));
  },

  handleCallRejected: () => {
    callManager.endCall();
    set({
      activeCall: null,
      localStream: null,
      remoteStream: null,
    });
  },

  handleCallEnded: (duration?: number) => {
    const { activeCall } = get();
    if (activeCall && duration !== undefined) {
      // Update call history
      set((state) => ({
        callHistory: state.callHistory.map((c) =>
          c.id === activeCall.id ? { ...c, status: 'ended', duration } : c
        ),
      }));
    }
    
    set({
      activeCall: null,
      localStream: null,
      remoteStream: null,
      isMuted: false,
      isVideoOff: false,
    });
  },

  handleIceCandidate: (candidate: RTCIceCandidateInit) => {
    callManager.handleIceCandidate(candidate);
  },

  fetchCallHistory: async () => {
    set({ isLoading: true });
    try {
      const response = await callsApi.getHistory();
      set({ callHistory: response.data, isLoading: false });
    } catch (error) {
      set({ isLoading: false });
    }
  },

  clearIncomingCall: () => {
    set({ incomingCall: null });
  },
}));
