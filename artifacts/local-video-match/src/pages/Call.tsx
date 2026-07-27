import { useEffect, useRef, useState, useCallback } from 'react';
import { useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic, MicOff, Video, VideoOff, SkipForward, PhoneOff,
  MessageSquare, X, Send, SmilePlus, WifiOff, RefreshCw,
} from 'lucide-react';
import { useAppContext } from '@/context/AppContext';
import type { ChatMessage } from '@/hooks/useMatchmaking';

// ─── Mobile breakpoint hook ───────────────────────────────────────────────────
function useIsMobile(breakpoint = 640) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < breakpoint : false,
  );
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < breakpoint);
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, [breakpoint]);
  return isMobile;
}

// ─── Audio waveform visualizer (voice mode) ──────────────────────────────────
function AudioWaveform({ stream }: { stream: MediaStream | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  useEffect(() => {
    if (!stream) return;

    const audioCtx = new AudioContext();
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    const source = audioCtx.createMediaStreamSource(stream);
    // Connect to analyser AND destination so audio is both visualized and heard
    source.connect(analyser);
    analyser.connect(audioCtx.destination);

    const buffer = new Uint8Array(analyser.frequencyBinCount);

    const draw = () => {
      animRef.current = requestAnimationFrame(draw);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      analyser.getByteFrequencyData(buffer);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const barCount = 32;
      const barWidth = canvas.width / (barCount * 2);
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;

      for (let i = 0; i < barCount; i++) {
        const val = buffer[i] / 255;
        const barHeight = val * (canvas.height * 0.4) + 2;

        const grad = ctx.createLinearGradient(0, centerY - barHeight, 0, centerY + barHeight);
        grad.addColorStop(0, `rgba(124, 58, 237, ${val * 0.8 + 0.1})`);
        grad.addColorStop(1, `rgba(167, 100, 255, ${val * 0.5})`);
        ctx.fillStyle = grad;

        const x = centerX + i * (barWidth + 2);
        ctx.fillRect(x, centerY - barHeight, barWidth, barHeight * 2);

        const x2 = centerX - (i + 1) * (barWidth + 2);
        ctx.fillRect(x2, centerY - barHeight, barWidth, barHeight * 2);
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(animRef.current);
      source.disconnect();
      audioCtx.close();
    };
  }, [stream]);

  return (
    <div
      className="absolute inset-0 flex items-center justify-center"
      style={{ background: 'hsl(240 15% 5%)' }}
    >
      <div className="flex flex-col items-center gap-8">
        <div
          className="w-24 h-24 rounded-full flex items-center justify-center"
          style={{
            background: 'rgba(124, 58, 237, 0.12)',
            border: '2px solid rgba(124, 58, 237, 0.3)',
          }}
        >
          <Mic size={36} style={{ color: 'hsl(262 83% 62%)' }} />
        </div>
        <canvas
          ref={canvasRef}
          width={400}
          height={120}
          style={{ maxWidth: '80vw' }}
        />
        <motion.p
          animate={{ opacity: [1, 0.4, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="text-sm font-medium tracking-widest uppercase"
          style={{ color: 'hsl(262 83% 62%)', fontFamily: 'Space Mono, monospace' }}
        >
          Voice call
        </motion.p>
      </div>
    </div>
  );
}

// ─── Control button ───────────────────────────────────────────────────────────
function ControlButton({
  onClick,
  active,
  danger,
  children,
  label,
  testId,
}: {
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
  children: React.ReactNode;
  label: string;
  testId?: string;
}) {
  return (
    <button
      data-testid={testId}
      onClick={onClick}
      aria-label={label}
      className="flex flex-col items-center gap-1.5 group"
    >
      <div
        className="w-12 h-12 rounded-full flex items-center justify-center transition-all duration-150"
        style={{
          background: danger
            ? 'rgba(239, 68, 68, 0.85)'
            : active
            ? 'rgba(124, 58, 237, 0.85)'
            : 'rgba(255, 255, 255, 0.1)',
          border: danger
            ? '1px solid rgba(239, 68, 68, 0.4)'
            : active
            ? '1px solid rgba(124, 58, 237, 0.5)'
            : '1px solid rgba(255, 255, 255, 0.12)',
        }}
      >
        {children}
      </div>
      <span className="text-xs" style={{ color: 'rgba(255,255,255,0.45)' }}>
        {label}
      </span>
    </button>
  );
}

// ─── Emoji picker ─────────────────────────────────────────────────────────────
const EMOJIS = [
  '😂','❤️','🔥','👍','🙏','😍','😭','🥰','😎','🤣',
  '💀','✨','🎉','👏','🤝','😢','😅','🫡','💯','😤',
  '😏','👀','💪','🌙','⭐','🙌','😊','🤔','🫶','🤯',
];

function EmojiPicker({ onSelect, alignBottom }: { onSelect: (emoji: string) => void; alignBottom?: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.95 }}
      transition={{ duration: 0.15 }}
      className="absolute mb-2 rounded-2xl p-3 grid gap-1"
      style={{
        gridTemplateColumns: 'repeat(6, 1fr)',
        background: 'rgba(18, 14, 35, 0.97)',
        border: '1px solid rgba(124, 58, 237, 0.2)',
        backdropFilter: 'blur(20px)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
        width: 220,
        bottom: alignBottom ? '100%' : undefined,
        top: alignBottom ? undefined : '100%',
        left: 0,
        zIndex: 50,
      }}
    >
      {EMOJIS.map(emoji => (
        <button
          key={emoji}
          onClick={() => onSelect(emoji)}
          className="text-xl w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
          aria-label={emoji}
        >
          {emoji}
        </button>
      ))}
    </motion.div>
  );
}

// ─── Chat panel ───────────────────────────────────────────────────────────────
function ChatPanel({
  messages,
  onSend,
  onClose,
  isMobile,
}: {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  onClose: () => void;
  isMobile: boolean;
}) {
  const [input, setInput] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;
    onSend(input);
    setInput('');
    setEmojiOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const appendEmoji = (emoji: string) => {
    setInput(prev => prev + emoji);
    setEmojiOpen(false);
  };

  // Mobile: bottom sheet sliding up from the bottom
  if (isMobile) {
    return (
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="absolute left-0 right-0 bottom-0 z-40 flex flex-col"
        style={{
          height: '65%',
          background: 'rgba(10, 8, 20, 0.97)',
          borderTop: '1px solid rgba(124, 58, 237, 0.25)',
          borderRadius: '20px 20px 0 0',
          backdropFilter: 'blur(24px)',
        }}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1 shrink-0">
          <div
            className="w-10 h-1 rounded-full"
            style={{ background: 'rgba(255,255,255,0.15)' }}
          />
        </div>

        {/* Header */}
        <div
          className="flex items-center justify-between px-4 py-2 shrink-0"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}
        >
          <div className="flex items-center gap-2">
            <MessageSquare size={15} style={{ color: 'hsl(262 83% 62%)' }} />
            <span
              className="text-sm font-semibold text-white/90"
              style={{ fontFamily: 'Space Mono, monospace' }}
            >
              Chat
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close chat"
            data-testid="btn-close-chat"
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
          >
            <X size={15} style={{ color: 'rgba(255,255,255,0.5)' }} />
          </button>
        </div>

        {/* Message list */}
        <div
          ref={listRef}
          className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-2"
          style={{ scrollbarWidth: 'none' }}
        >
          {messages.length === 0 && (
            <div className="flex-1 flex items-center justify-center">
              <p
                className="text-xs text-center"
                style={{ color: 'rgba(255,255,255,0.2)', fontFamily: 'Space Mono, monospace' }}
              >
                Say hi
              </p>
            </div>
          )}
          {messages.map(msg => (
            <div
              key={msg.id}
              className="flex"
              style={{ justifyContent: msg.from === 'me' ? 'flex-end' : 'flex-start' }}
            >
              <div
                className="max-w-[80%] px-3 py-2 text-sm break-words"
                style={{
                  background: msg.from === 'me'
                    ? 'hsl(262 83% 52%)'
                    : 'rgba(255,255,255,0.08)',
                  color: 'white',
                  borderRadius: msg.from === 'me'
                    ? '18px 18px 4px 18px'
                    : '18px 18px 18px 4px',
                }}
                data-testid={`msg-${msg.from}`}
              >
                {msg.text}
              </div>
            </div>
          ))}
        </div>

        {/* Input area */}
        <div
          className="px-3 py-3 shrink-0 relative"
          style={{
            borderTop: '1px solid rgba(255,255,255,0.06)',
            paddingBottom: 'max(12px, env(safe-area-inset-bottom, 12px))',
          }}
        >
          <div
            className="flex items-center gap-2 px-3 rounded-2xl"
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            <div className="relative shrink-0">
              <button
                onClick={() => setEmojiOpen(o => !o)}
                aria-label="Emoji picker"
                data-testid="btn-emoji"
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
              >
                <SmilePlus size={17} style={{ color: 'rgba(255,255,255,0.4)' }} />
              </button>
              <AnimatePresence>
                {emojiOpen && <EmojiPicker onSelect={appendEmoji} alignBottom />}
              </AnimatePresence>
            </div>

            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Message..."
              data-testid="input-chat"
              className="flex-1 bg-transparent text-sm text-white placeholder-white/25 outline-none py-2.5"
              maxLength={500}
            />

            <button
              onClick={handleSend}
              disabled={!input.trim()}
              aria-label="Send message"
              data-testid="btn-send"
              className="w-8 h-8 flex items-center justify-center rounded-full transition-all duration-150 shrink-0"
              style={{
                background: input.trim() ? 'hsl(262 83% 58%)' : 'transparent',
                color: input.trim() ? 'white' : 'rgba(255,255,255,0.2)',
              }}
            >
              <Send size={14} />
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  // Desktop: slide in from right
  return (
    <motion.div
      initial={{ x: '100%', opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: '100%', opacity: 0 }}
      transition={{ type: 'spring', damping: 28, stiffness: 300 }}
      className="absolute right-0 top-0 bottom-0 z-40 flex flex-col"
      style={{
        width: 'clamp(280px, 30vw, 340px)',
        background: 'rgba(10, 8, 20, 0.92)',
        borderLeft: '1px solid rgba(124, 58, 237, 0.15)',
        backdropFilter: 'blur(24px)',
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 shrink-0"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}
      >
        <div className="flex items-center gap-2">
          <MessageSquare size={15} style={{ color: 'hsl(262 83% 62%)' }} />
          <span
            className="text-sm font-semibold text-white/90"
            style={{ fontFamily: 'Space Mono, monospace' }}
          >
            Chat
          </span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close chat"
          data-testid="btn-close-chat"
          className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
        >
          <X size={15} style={{ color: 'rgba(255,255,255,0.5)' }} />
        </button>
      </div>

      {/* Message list */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-2"
        style={{ scrollbarWidth: 'none' }}
      >
        {messages.length === 0 && (
          <div className="flex-1 flex items-center justify-center">
            <p
              className="text-xs text-center"
              style={{ color: 'rgba(255,255,255,0.2)', fontFamily: 'Space Mono, monospace' }}
            >
              Say hi
            </p>
          </div>
        )}
        {messages.map(msg => (
          <div
            key={msg.id}
            className="flex"
            style={{ justifyContent: msg.from === 'me' ? 'flex-end' : 'flex-start' }}
          >
            <div
              className="max-w-[80%] px-3 py-2 rounded-2xl text-sm break-words"
              style={{
                background: msg.from === 'me'
                  ? 'hsl(262 83% 52%)'
                  : 'rgba(255,255,255,0.08)',
                color: 'white',
                borderRadius: msg.from === 'me'
                  ? '18px 18px 4px 18px'
                  : '18px 18px 18px 4px',
              }}
              data-testid={`msg-${msg.from}`}
            >
              {msg.text}
            </div>
          </div>
        ))}
      </div>

      {/* Input area */}
      <div
        className="px-3 py-3 shrink-0 relative"
        style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
      >
        <div
          className="flex items-center gap-2 px-3 rounded-2xl"
          style={{
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          {/* Emoji button */}
          <div className="relative shrink-0">
            <button
              onClick={() => setEmojiOpen(o => !o)}
              aria-label="Emoji picker"
              data-testid="btn-emoji"
              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
            >
              <SmilePlus size={17} style={{ color: 'rgba(255,255,255,0.4)' }} />
            </button>
            <AnimatePresence>
              {emojiOpen && <EmojiPicker onSelect={appendEmoji} alignBottom />}
            </AnimatePresence>
          </div>

          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message..."
            data-testid="input-chat"
            className="flex-1 bg-transparent text-sm text-white placeholder-white/25 outline-none py-2.5"
            maxLength={500}
          />

          <button
            onClick={handleSend}
            disabled={!input.trim()}
            aria-label="Send message"
            data-testid="btn-send"
            className="w-8 h-8 flex items-center justify-center rounded-full transition-all duration-150 shrink-0"
            style={{
              background: input.trim() ? 'hsl(262 83% 58%)' : 'transparent',
              color: input.trim() ? 'white' : 'rgba(255,255,255,0.2)',
            }}
          >
            <Send size={14} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Main Call page ───────────────────────────────────────────────────────────
export default function Call() {
  const [, setLocation] = useLocation();
  const {
    mode,
    stream: localStream,
    remoteStream,
    callState,
    messages,
    skip,
    endCall,
    sendMessage,
    switchCamera,
    facingMode,
  } = useAppContext();

  const isMobile = useIsMobile();

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);

  const [isMuted, setIsMuted] = useState(false);
  const [isCamOff, setIsCamOff] = useState(false);
  const [isFlipping, setIsFlipping] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevMsgCountRef = useRef(0);

  // Redirect if not in a call
  useEffect(() => {
    if (callState === 'idle') {
      setLocation('/');
    }
  }, [callState, setLocation]);

  // Attach local stream to video element
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // Attach remote video stream
  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  // Attach remote audio for voice mode (ensures audio plays)
  useEffect(() => {
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  // Track unread messages when chat is closed
  useEffect(() => {
    const newCount = messages.length;
    if (!chatOpen && newCount > prevMsgCountRef.current) {
      setUnreadCount(u => u + (newCount - prevMsgCountRef.current));
    }
    prevMsgCountRef.current = newCount;
  }, [messages, chatOpen]);

  // Clear unread count when chat opens
  useEffect(() => {
    if (chatOpen) setUnreadCount(0);
  }, [chatOpen]);

  // Controls auto-hide — longer on mobile (touch users don't move mouse)
  const resetHideTimer = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setControlsVisible(false);
    }, isMobile ? 5000 : 3000);
  }, [isMobile]);

  useEffect(() => {
    resetHideTimer();
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [resetHideTimer]);

  useEffect(() => {
    const handleActivity = () => resetHideTimer();
    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('touchstart', handleActivity);
    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
    };
  }, [resetHideTimer]);

  const toggleMute = () => {
    if (localStream) {
      localStream.getAudioTracks().forEach(t => {
        t.enabled = isMuted;
      });
      setIsMuted(m => !m);
    }
  };

  const toggleCamera = () => {
    if (localStream) {
      localStream.getVideoTracks().forEach(t => {
        t.enabled = isCamOff;
      });
      setIsCamOff(c => !c);
    }
  };

  const handleFlipCamera = async () => {
    if (isFlipping) return;
    setIsFlipping(true);
    try {
      await switchCamera();
    } finally {
      setIsFlipping(false);
    }
  };

  // On mobile the chat is a bottom sheet overlay — it doesn't push the video area
  const desktopChatWidth = !isMobile && chatOpen ? 'clamp(280px, 30vw, 340px)' : '0px';

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      data-testid="call-screen"
      style={{ background: 'hsl(240 15% 3%)' }}
    >
      {/* Hidden audio element for voice mode remote stream */}
      {mode === 'voice' && (
        <audio
          ref={remoteAudioRef}
          autoPlay
          playsInline
          data-testid="audio-remote"
          style={{ display: 'none' }}
        />
      )}

      {/* Remote media area — only shrink right on desktop when chat open */}
      <div
        className="absolute inset-0 transition-all duration-300"
        style={{ right: desktopChatWidth }}
      >
        {mode === 'voice' ? (
          <AudioWaveform stream={remoteStream} />
        ) : remoteStream ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            data-testid="video-remote"
            className="w-full h-full object-cover"
            style={{ transform: 'scaleX(-1)' }}
          />
        ) : (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-4"
            style={{ background: 'hsl(240 15% 5%)' }}
          >
            <motion.div
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="w-16 h-16 rounded-full"
              style={{
                background: 'rgba(124, 58, 237, 0.15)',
                border: '2px solid rgba(124, 58, 237, 0.3)',
              }}
            />
            <p className="text-sm" style={{ color: 'hsl(240 10% 40%)' }}>
              Connecting...
            </p>
          </div>
        )}
      </div>

      {/* Local video PIP — only shift on desktop when chat open */}
      {mode === 'video' && localStream && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          className="absolute rounded-2xl overflow-hidden z-20 transition-all duration-300"
          style={{
            width: isMobile ? 140 : 240,
            height: isMobile ? 190 : 320,
            bottom: isMobile
              ? 'calc(max(5.5rem, env(safe-area-inset-bottom, 5.5rem)) + 72px)'
              : '7rem',
            right: `calc(${desktopChatWidth === '0px' ? '0px' : desktopChatWidth} + 16px)`,
          }}
        >
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            data-testid="video-local"
            className="w-full h-full object-cover"
            style={{ transform: 'scaleX(-1)' }}
          />
          {isCamOff && (
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{ background: 'rgba(10, 8, 20, 0.9)' }}
            >
              <VideoOff size={20} style={{ color: 'hsl(240 10% 40%)' }} />
            </div>
          )}
        </motion.div>
      )}

      {/* ── Control bar ───────────────────────────────────────────────────── */}
      {/* Always uses left-0 right-0 flex justify-center for reliable centering.
          On desktop when chat is open, we add right padding equal to chat width
          so the bar visually centers in the remaining video area. */}
      <AnimatePresence>
        {controlsVisible && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="absolute left-0 z-30 flex justify-center"
            style={{
              bottom: 0,
              right: desktopChatWidth,
              paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom, 1.5rem))',
              transition: 'right 0.3s ease',
            }}
          >
            <div
              className="control-bar-glass flex items-center gap-4 px-5 py-4 rounded-2xl"
              data-testid="control-bar"
            >
              {/* Mute */}
              <ControlButton
                onClick={toggleMute}
                active={!isMuted}
                label={isMuted ? 'Unmute' : 'Mute'}
                testId="btn-mute"
              >
                {isMuted ? (
                  <MicOff size={20} color="white" />
                ) : (
                  <Mic size={20} color="white" />
                )}
              </ControlButton>

              {/* Camera (video mode only) */}
              {mode === 'video' && (
                <ControlButton
                  onClick={toggleCamera}
                  active={!isCamOff}
                  label={isCamOff ? 'Camera on' : 'Camera off'}
                  testId="btn-camera"
                >
                  {isCamOff ? (
                    <VideoOff size={20} color="white" />
                  ) : (
                    <Video size={20} color="white" />
                  )}
                </ControlButton>
              )}

              {/* Flip camera (video mode only) */}
              {mode === 'video' && (
                <ControlButton
                  onClick={handleFlipCamera}
                  label={facingMode === 'user' ? 'Back cam' : 'Front cam'}
                  testId="btn-flip-camera"
                >
                  <motion.div
                    animate={isFlipping ? { rotate: 180 } : { rotate: 0 }}
                    transition={{ duration: 0.35, ease: 'easeInOut' }}
                  >
                    <RefreshCw size={20} color="white" />
                  </motion.div>
                </ControlButton>
              )}

              {/* Chat toggle */}
              <ControlButton
                onClick={() => setChatOpen(o => !o)}
                active={chatOpen}
                label="Chat"
                testId="btn-chat"
              >
                <div className="relative">
                  <MessageSquare size={20} color="white" />
                  {unreadCount > 0 && !chatOpen && (
                    <span
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center"
                      style={{ background: 'hsl(262 83% 62%)', color: 'white' }}
                    >
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </div>
              </ControlButton>

              {/* Divider */}
              <div
                style={{
                  width: 1,
                  height: 32,
                  background: 'rgba(255, 255, 255, 0.1)',
                }}
              />

              {/* Skip */}
              <ControlButton
                onClick={skip}
                label="Skip"
                testId="btn-skip"
              >
                <SkipForward size={20} color="white" />
              </ControlButton>

              {/* End call */}
              <ControlButton
                onClick={endCall}
                danger
                label="End"
                testId="btn-end"
              >
                <PhoneOff size={20} color="white" />
              </ControlButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Status badges ─────────────────────────────────────────────────── */}
      <div className="absolute top-4 left-1/2 z-20" style={{ transform: 'translateX(-50%)' }}>
        <AnimatePresence mode="wait">
          {callState === 'connecting' && (
            <motion.div
              key="connecting"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium"
              style={{
                background: 'rgba(10, 8, 20, 0.8)',
                border: '1px solid rgba(124, 58, 237, 0.3)',
                color: 'hsl(262 83% 72%)',
                fontFamily: 'Space Mono, monospace',
                whiteSpace: 'nowrap',
              }}
            >
              <motion.div
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: 'hsl(262 83% 62%)' }}
                animate={{ opacity: [1, 0, 1] }}
                transition={{ duration: 0.8, repeat: Infinity }}
              />
              Connecting...
            </motion.div>
          )}
          {callState === 'connected' && (
            <motion.div
              key="connected"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
              className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium"
              style={{
                background: 'rgba(10, 8, 20, 0.8)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                color: 'hsl(160 72% 60%)',
                fontFamily: 'Space Mono, monospace',
                whiteSpace: 'nowrap',
              }}
            >
              <div
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: '#10b981', boxShadow: '0 0 6px rgba(16, 185, 129, 0.8)' }}
              />
              Connected
            </motion.div>
          )}
          {callState === 'reconnecting' && (
            <motion.div
              key="reconnecting"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium"
              style={{
                background: 'rgba(10, 8, 20, 0.8)',
                border: '1px solid rgba(251, 146, 60, 0.4)',
                color: 'rgb(251 146 60)',
                fontFamily: 'Space Mono, monospace',
                whiteSpace: 'nowrap',
              }}
            >
              <WifiOff size={12} />
              <motion.span
                animate={{ opacity: [1, 0.4, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
              >
                Reconnecting...
              </motion.span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Chat panel */}
      <AnimatePresence>
        {chatOpen && (
          <ChatPanel
            messages={messages}
            onSend={sendMessage}
            onClose={() => setChatOpen(false)}
            isMobile={isMobile}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
