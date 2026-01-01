import SimplePeer from 'simple-peer';
import { socketService } from '../socket';
import type { Call, CallType, User } from '@/types';

const webrtcConfig: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

type CallEventHandler<T> = (data: T) => void;

class CallManager {
  private peer: SimplePeer.Instance | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private currentCall: Call | null = null;
  private eventHandlers: Map<string, Set<CallEventHandler<unknown>>> = new Map();

  async startCall(
    userId: string,
    type: CallType,
    caller: User,
    receiver: User
  ): Promise<{ localStream: MediaStream }> {
    try {
      // Get user media
      this.localStream = await navigator.mediaDevices.getUserMedia({
        video: type === 'video',
        audio: true,
      });

      // Create peer connection (initiator)
      this.peer = new SimplePeer({
        initiator: true,
        trickle: true,
        stream: this.localStream,
        config: webrtcConfig,
      });

      this.setupPeerEvents();

      // Create call object
      this.currentCall = {
        id: '', // Will be set from server response
        type,
        caller,
        receiver,
        status: 'initiating',
        isEncrypted: true,
        createdAt: new Date(),
      };

      // Wait for offer
      return new Promise((resolve, reject) => {
        if (!this.peer) {
          reject(new Error('Peer not initialized'));
          return;
        }

        this.peer.on('signal', (offer) => {
          if (offer.type === 'offer') {
            socketService.initiateCall({
              receiverId: userId,
              type,
              offer: offer as RTCSessionDescriptionInit,
            });
            resolve({ localStream: this.localStream! });
          }
        });

        this.peer.on('error', reject);
      });
    } catch (error) {
      this.cleanup();
      throw error;
    }
  }

  async answerCall(
    callId: string,
    offer: RTCSessionDescriptionInit,
    type: CallType
  ): Promise<{ localStream: MediaStream }> {
    try {
      // Get user media
      this.localStream = await navigator.mediaDevices.getUserMedia({
        video: type === 'video',
        audio: true,
      });

      // Create peer connection (not initiator)
      this.peer = new SimplePeer({
        initiator: false,
        trickle: true,
        stream: this.localStream,
        config: webrtcConfig,
      });

      this.setupPeerEvents();

      // Signal the offer
      this.peer.signal(offer);

      // Wait for answer
      return new Promise((resolve, reject) => {
        if (!this.peer) {
          reject(new Error('Peer not initialized'));
          return;
        }

        this.peer.on('signal', (answer) => {
          if (answer.type === 'answer') {
            socketService.answerCall({
              callId,
              answer: answer as RTCSessionDescriptionInit,
            });
            resolve({ localStream: this.localStream! });
          }
        });

        this.peer.on('error', reject);
      });
    } catch (error) {
      this.cleanup();
      throw error;
    }
  }

  handleAnswer(answer: RTCSessionDescriptionInit): void {
    if (this.peer && !this.peer.destroyed) {
      this.peer.signal(answer);
    }
  }

  handleIceCandidate(candidate: RTCIceCandidateInit): void {
    if (this.peer && !this.peer.destroyed) {
      this.peer.signal({ candidate } as SimplePeer.SignalData);
    }
  }

  rejectCall(callId: string): void {
    socketService.rejectCall(callId);
    this.cleanup();
  }

  endCall(): void {
    if (this.currentCall?.id) {
      socketService.endCall(this.currentCall.id);
    }
    this.cleanup();
    this.emit('call:ended', {});
  }

  toggleMute(): boolean {
    if (this.localStream) {
      const audioTrack = this.localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        return !audioTrack.enabled; // Return mute state
      }
    }
    return false;
  }

  toggleVideo(): boolean {
    if (this.localStream) {
      const videoTrack = this.localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        return !videoTrack.enabled; // Return video off state
      }
    }
    return false;
  }

  private setupPeerEvents(): void {
    if (!this.peer) return;

    this.peer.on('stream', (stream) => {
      this.remoteStream = stream;
      this.emit('stream:remote', { stream });
    });

    this.peer.on('signal', (data) => {
      // Handle ICE candidates
      if ('candidate' in data && data.candidate) {
        if (this.currentCall?.id) {
          socketService.sendIceCandidate({
            callId: this.currentCall.id,
            candidate: data.candidate as RTCIceCandidateInit,
          });
        }
      }
    });

    this.peer.on('connect', () => {
      if (this.currentCall) {
        this.currentCall.status = 'ongoing';
      }
      this.emit('call:connected', {});
    });

    this.peer.on('close', () => {
      this.emit('call:ended', {});
      this.cleanup();
    });

    this.peer.on('error', (err) => {
      console.error('Peer error:', err);
      this.emit('call:error', { error: err.message });
      this.cleanup();
    });
  }

  private cleanup(): void {
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }

    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }

    this.remoteStream = null;
    this.currentCall = null;
  }

  getLocalStream(): MediaStream | null {
    return this.localStream;
  }

  getRemoteStream(): MediaStream | null {
    return this.remoteStream;
  }

  getCurrentCall(): Call | null {
    return this.currentCall;
  }

  setCallId(callId: string): void {
    if (this.currentCall) {
      this.currentCall.id = callId;
    }
  }

  // Generate verification words for E2EE verification
  getVerificationWords(): string[] {
    // This would typically use the encryption keys to generate consistent words
    const words = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'];
    // In production, derive from actual encryption keys
    return words.slice(0, 4);
  }

  // Event subscription
  on<T>(event: string, handler: CallEventHandler<T>): () => void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event)!.add(handler as CallEventHandler<unknown>);

    return () => {
      this.eventHandlers.get(event)?.delete(handler as CallEventHandler<unknown>);
    };
  }

  private emit<T>(event: string, data: T): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.forEach(handler => handler(data));
    }
  }
}

export const callManager = new CallManager();
