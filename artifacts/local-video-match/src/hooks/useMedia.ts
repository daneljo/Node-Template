import { useState, useEffect } from 'react';

interface UseMediaResult {
  stream: MediaStream | null;
  error: string | null;
  requesting: boolean;
}

export function useMedia(mode: 'video' | 'voice'): UseMediaResult {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    let active = true;
    let acquiredStream: MediaStream | null = null;

    const acquire = async () => {
      setRequesting(true);
      setError(null);
      try {
        const constraints: MediaStreamConstraints = {
          audio: true,
          video: mode === 'video'
            ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }
            : false,
        };
        const s = await navigator.mediaDevices.getUserMedia(constraints);
        acquiredStream = s;
        if (active) {
          setStream(s);
        } else {
          s.getTracks().forEach(t => t.stop());
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof DOMException) {
          if (err.name === 'NotAllowedError') {
            setError('Permission denied. Please allow access in your browser settings.');
          } else if (err.name === 'NotFoundError') {
            setError('No camera or microphone found. Please connect a device.');
          } else {
            setError(`Media error: ${err.message}`);
          }
        } else {
          setError('Could not access camera/microphone.');
        }
      } finally {
        if (active) setRequesting(false);
      }
    };

    acquire();

    return () => {
      active = false;
      if (acquiredStream) {
        acquiredStream.getTracks().forEach(t => t.stop());
      }
      setStream(null);
    };
  }, [mode]);

  return { stream, error, requesting };
}
