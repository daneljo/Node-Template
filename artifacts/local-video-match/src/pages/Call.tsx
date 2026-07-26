import { useEffect, useRef, useState, useCallback } from 'react';
import { useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic, MicOff, Video, VideoOff, SkipForward, PhoneOff
} from 'lucide-react';
import { useAppContext } from '@/context/AppContext';

function AudioWaveform({ stream }: { stream: MediaStream | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!stream) return;

    const audioCtx = new AudioContext();
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    const source = audioCtx.createMediaStreamSource(stream);
    source.connect(analyser);

    ctxRef.current = audioCtx;
    analyserRef.current = analyser;
    sourceRef.current = source;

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

export default function Call() {
  const [, setLocation] = useLocation();
  const { mode, stream: localStream, remoteStream, callState, skip, endCall } = useAppContext();

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  const [isMuted, setIsMuted] = useState(false);
  const [isCamOff, setIsCamOff] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Redirect if not in a call
  useEffect(() => {
    if (callState === 'idle') {
      setLocation('/');
    }
  }, [callState, setLocation]);

  // Attach local stream
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // Attach remote stream
  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  // Controls auto-hide
  const resetHideTimer = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setControlsVisible(false);
    }, 3000);
  }, []);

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

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      data-testid="call-screen"
      style={{ background: 'hsl(240 15% 3%)' }}
    >
      {/* Remote media */}
      <div className="absolute inset-0">
        {mode === 'voice' ? (
          <AudioWaveform stream={remoteStream} />
        ) : remoteStream ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            data-testid="video-remote"
            className="w-full h-full object-cover"
            style={{
              transform: 'scaleX(-1)',
            }}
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

      {/* Local video PIP */}
      {mode === 'video' && localStream && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          className="absolute bottom-28 right-4 video-pip rounded-2xl overflow-hidden z-20"
          style={{ width: 160, height: 120 }}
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

      {/* Control bar */}
      <AnimatePresence>
        {controlsVisible && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="absolute bottom-6 left-1/2 z-30"
            style={{ transform: 'translateX(-50%)' }}
          >
            <div
              className="control-bar-glass flex items-center gap-5 px-6 py-4 rounded-2xl"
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

      {/* Connection status badge */}
      <div className="absolute top-4 left-1/2 z-20" style={{ transform: 'translateX(-50%)' }}>
        <AnimatePresence>
          {callState === 'connecting' && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium"
              style={{
                background: 'rgba(10, 8, 20, 0.8)',
                border: '1px solid rgba(124, 58, 237, 0.3)',
                color: 'hsl(262 83% 72%)',
                fontFamily: 'Space Mono, monospace',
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
              }}
            >
              <div
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: '#10b981', boxShadow: '0 0 6px rgba(16, 185, 129, 0.8)' }}
              />
              Connected
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
