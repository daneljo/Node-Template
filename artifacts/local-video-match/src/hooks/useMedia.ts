import { useState, useEffect, useRef, useCallback } from 'react';

type FacingMode = 'user' | 'environment';

interface UseMediaResult {
  stream: MediaStream | null;
  error: string | null;
  requesting: boolean;
  facingMode: FacingMode;
  switchCamera: () => Promise<MediaStreamTrack | null>;
}

export function useMedia(mode: 'video' | 'voice'): UseMediaResult {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [facingMode, setFacingMode] = useState<FacingMode>('user');
  const streamRef = useRef<MediaStream | null>(null);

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
          streamRef.current = s;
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
      streamRef.current = null;
      setStream(null);
    };
  }, [mode]);

  const switchCamera = useCallback(async (): Promise<MediaStreamTrack | null> => {
    const currentStream = streamRef.current;
    if (!currentStream || mode !== 'video') return null;

    const nextFacing: FacingMode = facingMode === 'user' ? 'environment' : 'user';

    try {
      const newVideoStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { exact: nextFacing } },
        audio: false,
      });
      const [newVideoTrack] = newVideoStream.getVideoTracks();
      if (!newVideoTrack) return null;

      // Stop and remove the old video track from the stream
      currentStream.getVideoTracks().forEach(t => {
        t.stop();
        currentStream.removeTrack(t);
      });

      // Add the new track to the existing stream (keeps same stream reference)
      currentStream.addTrack(newVideoTrack);
      setFacingMode(nextFacing);
      return newVideoTrack;
    } catch {
      // Some devices don't support exact facingMode — fall back to non-exact
      try {
        const newVideoStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: nextFacing },
          audio: false,
        });
        const [newVideoTrack] = newVideoStream.getVideoTracks();
        if (!newVideoTrack) return null;

        currentStream.getVideoTracks().forEach(t => {
          t.stop();
          currentStream.removeTrack(t);
        });
        currentStream.addTrack(newVideoTrack);
        setFacingMode(nextFacing);
        return newVideoTrack;
      } catch {
        return null;
      }
    }
  }, [facingMode, mode]);

  return { stream, error, requesting, facingMode, switchCamera };
}
