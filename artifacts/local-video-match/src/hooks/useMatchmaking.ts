import { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'wouter';
import { socket } from '@/lib/socket';
import { createPeerConnection } from '@/lib/webrtc';

export type CallState = 'idle' | 'searching' | 'connecting' | 'connected' | 'reconnecting';

export interface ChatMessage {
  id: string;
  text: string;
  from: 'me' | 'them';
  timestamp: number;
}

interface SearchParams {
  lat: number;
  lng: number;
  mode: 'video' | 'voice';
}

interface UseMatchmakingResult {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  partnerId: string | null;
  callState: CallState;
  messages: ChatMessage[];
  startSearch: (lat: number, lng: number, mode: 'video' | 'voice') => void;
  cancelSearch: () => void;
  skip: () => void;
  endCall: () => void;
  sendMessage: (text: string) => void;
}

export function useMatchmaking(localStream: MediaStream | null): UseMatchmakingResult {
  const [, setLocation] = useLocation();
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [callState, setCallState] = useState<CallState>('idle');
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const partnerIdRef = useRef<string | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const lastSearchRef = useRef<SearchParams | null>(null);
  const isInitiatorRef = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  const cleanupPC = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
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
    setMessages([]);
  }, []);

  const buildPeerConnection = useCallback((pid: string) => {
    if (pcRef.current) {
      pcRef.current.close();
    }
    const pc = createPeerConnection();
    pcRef.current = pc;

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
      const state = pc.connectionState;

      if (state === 'connected') {
        // Clear any pending reconnect timer
        if (reconnectTimerRef.current) {
          clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = null;
        }
        setCallState('connected');
        setLocation('/call');

      } else if (state === 'disconnected') {
        // Transient — wait 5s then attempt ICE restart before giving up
        setCallState('reconnecting');
        if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = setTimeout(async () => {
          if (!pcRef.current || pcRef.current.connectionState !== 'disconnected') return;
          if (isInitiatorRef.current) {
            try {
              const offer = await pcRef.current.createOffer({ iceRestart: true });
              await pcRef.current.setLocalDescription(offer);
              const currentPid = partnerIdRef.current;
              if (currentPid) {
                socket.emit('offer', { to: currentPid, offer: pcRef.current.localDescription });
              }
            } catch (err) {
              console.error('ICE restart failed:', err);
            }
          }
        }, 5000);

      } else if (state === 'failed' || state === 'closed') {
        if (reconnectTimerRef.current) {
          clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = null;
        }
        cleanupPC();
        setCallState('idle');
        setLocation('/');
      }
    };

    return pc;
  }, [setLocation, cleanupPC]);

  useEffect(() => {
    socket.connect();

    const onMatched = async (data: { partnerId: string; isInitiator: boolean }) => {
      const { partnerId: pid, isInitiator } = data;
      isInitiatorRef.current = isInitiator;
      partnerIdRef.current = pid;
      setPartnerId(pid);
      setCallState('connecting');
      setMessages([]);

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
      isInitiatorRef.current = false;
      partnerIdRef.current = pid;
      setPartnerId(pid);
      setCallState('connecting');
      setMessages([]);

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
        // connectionState will fire 'connected' once ICE completes after the restart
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

    const onChatMessage = (data: { from: string; message: string }) => {
      setMessages(prev => [...prev, {
        id: `${Date.now()}-${Math.random()}`,
        text: data.message,
        from: 'them' as const,
        timestamp: Date.now(),
      }]);
    };

    // If socket reconnects (new ID), the server pairing is lost — go back to idle
    const onSocketReconnect = () => {
      cleanupPC();
      setCallState('idle');
      setLocation('/');
    };

    socket.on('matched', onMatched);
    socket.on('offer', onOffer);
    socket.on('answer', onAnswer);
    socket.on('ice-candidate', onIceCandidate);
    socket.on('partner-left', onPartnerLeft);
    socket.on('chat-message', onChatMessage);
    socket.on('reconnect', onSocketReconnect);

    return () => {
      socket.off('matched', onMatched);
      socket.off('offer', onOffer);
      socket.off('answer', onAnswer);
      socket.off('ice-candidate', onIceCandidate);
      socket.off('partner-left', onPartnerLeft);
      socket.off('chat-message', onChatMessage);
      socket.off('reconnect', onSocketReconnect);
      socket.disconnect();
      cleanupPC();
    };
  }, [buildPeerConnection, cleanupPC, setLocation]);

  const startSearch = useCallback((lat: number, lng: number, mode: 'video' | 'voice') => {
    lastSearchRef.current = { lat, lng, mode };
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
    // Immediately re-join queue with saved coordinates so user doesn't wait
    if (lastSearchRef.current) {
      const { lat, lng, mode } = lastSearchRef.current;
      setCallState('searching');
      socket.emit('join-queue', { lat, lng, mode });
    } else {
      setCallState('idle');
    }
    setLocation('/waiting');
  }, [cleanupPC, setLocation]);

  const endCall = useCallback(() => {
    socket.emit('skip');
    cleanupPC();
    setCallState('idle');
    setLocation('/');
  }, [cleanupPC, setLocation]);

  const sendMessage = useCallback((text: string) => {
    const pid = partnerIdRef.current;
    if (!pid || !text.trim()) return;
    socket.emit('chat-message', { to: pid, message: text.trim() });
    setMessages(prev => [...prev, {
      id: `${Date.now()}-${Math.random()}`,
      text: text.trim(),
      from: 'me' as const,
      timestamp: Date.now(),
    }]);
  }, []);

  const replaceVideoTrack = useCallback(async (newTrack: MediaStreamTrack) => {
    const pc = pcRef.current;
    if (!pc) return;
    const sender = pc.getSenders().find(s => s.track?.kind === 'video');
    if (sender) {
      await sender.replaceTrack(newTrack);
    }
  }, []);

  return {
    localStream,
    remoteStream,
    partnerId,
    callState,
    messages,
    startSearch,
    cancelSearch,
    skip,
    endCall,
    sendMessage,
    replaceVideoTrack,
  };
}
