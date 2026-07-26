import { createContext, useContext, useState, ReactNode } from 'react';
import { useMedia } from '@/hooks/useMedia';
import { useMatchmaking } from '@/hooks/useMatchmaking';

type Mode = 'video' | 'voice';

interface AppContextValue {
  mode: Mode;
  setMode: (m: Mode) => void;
  stream: ReturnType<typeof useMedia>['stream'];
  mediaError: ReturnType<typeof useMedia>['error'];
  requesting: ReturnType<typeof useMedia>['requesting'];
  remoteStream: ReturnType<typeof useMatchmaking>['remoteStream'];
  partnerId: ReturnType<typeof useMatchmaking>['partnerId'];
  callState: ReturnType<typeof useMatchmaking>['callState'];
  startSearch: ReturnType<typeof useMatchmaking>['startSearch'];
  cancelSearch: ReturnType<typeof useMatchmaking>['cancelSearch'];
  skip: ReturnType<typeof useMatchmaking>['skip'];
  endCall: ReturnType<typeof useMatchmaking>['endCall'];
}

const AppContext = createContext<AppContextValue | null>(null);

function InnerProvider({ mode, setMode, children }: { mode: Mode; setMode: (m: Mode) => void; children: ReactNode }) {
  const { stream, error: mediaError, requesting } = useMedia(mode);
  const { remoteStream, partnerId, callState, startSearch, cancelSearch, skip, endCall } = useMatchmaking(stream);

  return (
    <AppContext.Provider value={{
      mode, setMode,
      stream, mediaError, requesting,
      remoteStream, partnerId, callState,
      startSearch, cancelSearch, skip, endCall,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>('video');
  return <InnerProvider mode={mode} setMode={setMode}>{children}</InnerProvider>;
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used within AppProvider');
  return ctx;
}
