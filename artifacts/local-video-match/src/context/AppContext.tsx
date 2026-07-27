import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { useMedia } from '@/hooks/useMedia';
import { useMatchmaking, type ChatMessage } from '@/hooks/useMatchmaking';

type Mode = 'video' | 'voice';

interface AppContextValue {
  mode: Mode;
  setMode: (m: Mode) => void;
  coords: { lat: number; lng: number } | null;
  setCoords: (c: { lat: number; lng: number }) => void;
  stream: ReturnType<typeof useMedia>['stream'];
  mediaError: ReturnType<typeof useMedia>['error'];
  requesting: ReturnType<typeof useMedia>['requesting'];
  facingMode: ReturnType<typeof useMedia>['facingMode'];
  switchCamera: () => Promise<void>;
  remoteStream: ReturnType<typeof useMatchmaking>['remoteStream'];
  partnerId: ReturnType<typeof useMatchmaking>['partnerId'];
  callState: ReturnType<typeof useMatchmaking>['callState'];
  messages: ChatMessage[];
  startSearch: ReturnType<typeof useMatchmaking>['startSearch'];
  cancelSearch: ReturnType<typeof useMatchmaking>['cancelSearch'];
  skip: ReturnType<typeof useMatchmaking>['skip'];
  endCall: ReturnType<typeof useMatchmaking>['endCall'];
  sendMessage: ReturnType<typeof useMatchmaking>['sendMessage'];
}

const AppContext = createContext<AppContextValue | null>(null);

function InnerProvider({
  mode,
  setMode,
  coords,
  setCoords,
  children,
}: {
  mode: Mode;
  setMode: (m: Mode) => void;
  coords: { lat: number; lng: number } | null;
  setCoords: (c: { lat: number; lng: number }) => void;
  children: ReactNode;
}) {
  const { stream, error: mediaError, requesting, facingMode, switchCamera: switchCameraTrack } = useMedia(mode);
  const {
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
  } = useMatchmaking(stream);

  const switchCamera = useCallback(async () => {
    const newTrack = await switchCameraTrack();
    if (newTrack) {
      await replaceVideoTrack(newTrack);
    }
  }, [switchCameraTrack, replaceVideoTrack]);

  return (
    <AppContext.Provider
      value={{
        mode,
        setMode,
        coords,
        setCoords,
        stream,
        mediaError,
        requesting,
        facingMode,
        switchCamera,
        remoteStream,
        partnerId,
        callState,
        messages,
        startSearch,
        cancelSearch,
        skip,
        endCall,
        sendMessage,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>('video');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  return (
    <InnerProvider mode={mode} setMode={setMode} coords={coords} setCoords={setCoords}>
      {children}
    </InnerProvider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used within AppProvider');
  return ctx;
}
