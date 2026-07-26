import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'wouter';
import { socket } from '@/lib/socket';
import { createPeerConnection } from '@/lib/webrtc';

export type CallState = 'idle' | 'searching' | 'connecting' | 'connected';

interface UseMatchmakingResult {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  partnerId: string | null;
  callState: CallState;
  startSearch: (lat: number, lng: number, mode: 'video' | 'voice') => void;
  cancelSearch: () => void;
  skip: () => void;
  endCall: () => void;
}

export function useMatchmaking(localStream: MediaStream | null): UseMatchmakingResult {
  const [, setLocation] = useLocation();
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [callState, setCallState] = useState<CallState>('idle');

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const partnerIdRef = useRef<string | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  // Keep localStreamRef in sync
  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  const cleanupPC = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    setRemoteStream(null);
    setPartnerId(null);
    partnerIdRef.current = null;
  }, []);

  const buildPeerConnection = useCallback((pid: string) => {
    if (pcRef.current) {
      pcRef.current.close();
    }
    const pc = createPeerConnection();
    pcRef.current = pc;

    // Add local tracks
    const stream = localStreamRef.current;
    if (stream) {
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('ice-candidate', { to: pid, candidate: event.candidate.toJSON() });
      }
    };

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        setRemoteStream(event.streams[0]);
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setCallState('connected');
        setLocation('/call');
      } else if (
        pc.connectionState === 'failed' ||
        pc.connectionState === 'disconnected' ||
        pc.connectionState === 'closed'
      ) {
        // Partner disconnected
      }
    };

    return pc;
  }, [setLocation]);

  useEffect(() => {
    socket.connect();

    const onMatched = async (data: { partnerId: string; isInitiator: boolean }) => {
      const { partnerId: pid, isInitiator } = data;
      partnerIdRef.current = pid;
      setPartnerId(pid);
      setCallState('connecting');

      const pc = buildPeerConnection(pid);

      if (isInitiator) {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('offer', { to: pid, offer: pc.localDescription });
        } catch (err) {
          console.error('Failed to create offer:', err);
        }
      }
    };

    const onOffer = async (data: { from: string; offer: RTCSessionDescriptionInit }) => {
      const pid = data.from;
      partnerIdRef.current = pid;
      setPartnerId(pid);
      setCallState('connecting');

      let pc = pcRef.current;
      if (!pc) {
        pc = buildPeerConnection(pid);
      }

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('answer', { to: pid, answer: pc.localDescription });
      } catch (err) {
        console.error('Failed to handle offer:', err);
      }
    };

    const onAnswer = async (data: { from: string; answer: RTCSessionDescriptionInit }) => {
      const pc = pcRef.current;
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
      } catch (err) {
        console.error('Failed to set remote description:', err);
      }
    };

    const onIceCandidate = async (data: { from: string; candidate: RTCIceCandidateInit }) => {
      const pc = pcRef.current;
      if (!pc) return;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
      } catch (err) {
        console.error('Failed to add ICE candidate:', err);
      }
    };

    const onPartnerLeft = () => {
      cleanupPC();
      setCallState('idle');
      setLocation('/waiting');
    };

    socket.on('matched', onMatched);
    socket.on('offer', onOffer);
    socket.on('answer', onAnswer);
    socket.on('ice-candidate', onIceCandidate);
    socket.on('partner-left', onPartnerLeft);

    return () => {
      socket.off('matched', onMatched);
      socket.off('offer', onOffer);
      socket.off('answer', onAnswer);
      socket.off('ice-candidate', onIceCandidate);
      socket.off('partner-left', onPartnerLeft);
      socket.disconnect();
      cleanupPC();
    };
  }, [buildPeerConnection, cleanupPC, setLocation]);

  const startSearch = useCallback((lat: number, lng: number, mode: 'video' | 'voice') => {
    setCallState('searching');
    socket.emit('join-queue', { lat, lng, mode });
  }, []);

  const cancelSearch = useCallback(() => {
    socket.emit('skip');
    cleanupPC();
    setCallState('idle');
  }, [cleanupPC]);

  const skip = useCallback(() => {
    socket.emit('skip');
    cleanupPC();
    setCallState('searching');
    setLocation('/waiting');
  }, [cleanupPC, setLocation]);

  const endCall = useCallback(() => {
    socket.emit('skip');
    cleanupPC();
    setCallState('idle');
    setLocation('/');
  }, [cleanupPC, setLocation]);

  return {
    localStream,
    remoteStream,
    partnerId,
    callState,
    startSearch,
    cancelSearch,
    skip,
    endCall,
  };
}
