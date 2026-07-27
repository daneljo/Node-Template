import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { motion } from 'framer-motion';
import { Video, Mic, MapPin, Camera, Volume2, LogOut, User } from 'lucide-react';
import { useAppContext } from '@/context/AppContext';
import { useUser, useClerk } from '@clerk/react';

type PermissionState = 'granted' | 'denied' | 'prompt' | 'unknown';

interface Permissions {
  location: PermissionState;
  media: PermissionState;
}

function PermissionDot({ state }: { state: PermissionState }) {
  const cls = {
    granted: 'permission-dot-granted',
    denied: 'permission-dot-denied',
    prompt: 'permission-dot-pending',
    unknown: 'permission-dot-pending',
  }[state];

  return (
    <span
      className={`inline-block w-2 h-2 rounded-full ${cls} shrink-0`}
      data-testid={`dot-${state}`}
    />
  );
}

function PermissionRow({
  icon,
  label,
  state,
  description,
}: {
  icon: React.ReactNode;
  label: string;
  state: PermissionState;
  description: string;
}) {
  return (
    <div className="flex items-center gap-3 py-3 px-4 rounded-xl"
      style={{ background: 'rgba(124, 58, 237, 0.05)', border: '1px solid rgba(124, 58, 237, 0.12)' }}>
      <div style={{ color: 'hsl(262 83% 62%)' }} className="opacity-70">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-white/90">{label}</span>
          <PermissionDot state={state} />
        </div>
        <p className="text-xs mt-0.5" style={{ color: 'hsl(240 10% 55%)' }}>{description}</p>
      </div>
    </div>
  );
}

export default function Landing() {
  const [, setLocation] = useLocation();
  const { mode, setMode, mediaError, requesting, setCoords } = useAppContext();
  const { isSignedIn, user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const [permissions, setPermissions] = useState<Permissions>({ location: 'unknown', media: 'unknown' });
  const [isRequesting, setIsRequesting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const checkPerms = async () => {
      const updated: Permissions = { location: 'unknown', media: 'unknown' };

      if (navigator.permissions) {
        try {
          const locPerm = await navigator.permissions.query({ name: 'geolocation' });
          updated.location = locPerm.state as PermissionState;
        } catch {}

        try {
          const camPerm = await navigator.permissions.query({ name: 'camera' as PermissionName });
          const micPerm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          if (camPerm.state === 'granted' && micPerm.state === 'granted') {
            updated.media = 'granted';
          } else if (camPerm.state === 'denied' || micPerm.state === 'denied') {
            updated.media = 'denied';
          } else {
            updated.media = 'prompt';
          }
        } catch {}
      }

      setPermissions(updated);
    };
    checkPerms();
  }, []);

  useEffect(() => {
    if (mediaError) {
      setPermissions(p => ({ ...p, media: 'denied' }));
    } else if (!requesting) {
      setPermissions(p => ({ ...p, media: p.media === 'unknown' ? 'prompt' : p.media }));
    }
  }, [mediaError, requesting]);

  const handleMatchNearby = async () => {
    // Require sign-in before matching
    if (!isSignedIn) {
      setLocation('/sign-in');
      return;
    }

    setIsRequesting(true);
    setErrorMsg(null);

    if (!navigator.geolocation) {
      setErrorMsg('Your browser does not support geolocation.');
      setIsRequesting(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
        setPermissions(p => ({ ...p, location: 'granted' }));
        setIsRequesting(false);
        setLocation('/waiting');
      },
      (err) => {
        setIsRequesting(false);
        if (err.code === 1) {
          setPermissions(p => ({ ...p, location: 'denied' }));
          setErrorMsg('Location access is required to match with nearby people. Please allow it in your browser.');
        } else {
          setErrorMsg('Could not determine your location. Please try again.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const canMatch = permissions.media !== 'denied' && !mediaError;

  const displayName = user?.firstName || user?.username || user?.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 'You';

  return (
    <div
      className="min-h-[100dvh] w-full flex flex-col items-center justify-center relative overflow-hidden"
      style={{ background: 'hsl(240 15% 4%)' }}
    >
      {/* Background glow orb */}
      <div
        className="absolute pointer-events-none"
        style={{
          width: '600px',
          height: '600px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(124, 58, 237, 0.08) 0%, transparent 70%)',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -60%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-sm mx-auto px-6 flex flex-col gap-8"
      >
        {/* Wordmark */}
        <div className="text-center">
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.5 }}
          >
            <p
              className="text-xs font-medium tracking-widest uppercase mb-3"
              style={{ color: 'rgba(255,255,255,0.35)', fontFamily: 'Space Mono, monospace', letterSpacing: '0.2em' }}
            >
              DANELJO presents
            </p>
            <div className="inline-flex items-center gap-2 mb-6">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{
                  background: 'linear-gradient(135deg, hsl(262 83% 58%), hsl(280 70% 60%))',
                  boxShadow: '0 0 20px rgba(124, 58, 237, 0.4)',
                }}
              >
                <MapPin size={16} color="white" strokeWidth={2.5} />
              </div>
              <span
                className="text-xl font-bold tracking-tight"
                style={{ fontFamily: 'Space Mono, monospace', color: 'white' }}
              >
                WAG<span style={{ color: 'hsl(262 83% 62%)' }}>WAN</span>
              </span>
            </div>
            <h1
              className="text-4xl font-bold leading-tight tracking-tight"
              style={{ color: 'white', letterSpacing: '-0.02em' }}
            >
              Someone nearby
              <br />
              <span style={{ color: 'hsl(262 83% 62%)' }}>is waiting.</span>
            </h1>
            <p className="mt-3 text-base" style={{ color: 'hsl(240 10% 55%)' }}>
              Random video and voice calls — within 1,500km of you.
            </p>
          </motion.div>
        </div>

        {/* Mode toggle */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="flex gap-2 p-1 rounded-xl mode-toggle-track"
        >
          <button
            data-testid="mode-video"
            onClick={() => setMode('video')}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-200"
            style={{
              background: mode === 'video' ? 'hsl(262 83% 58%)' : 'transparent',
              color: mode === 'video' ? 'white' : 'hsl(240 10% 55%)',
              boxShadow: mode === 'video' ? '0 0 16px rgba(124, 58, 237, 0.4)' : 'none',
            }}
          >
            <Video size={16} strokeWidth={2} />
            Video
          </button>
          <button
            data-testid="mode-voice"
            onClick={() => setMode('voice')}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-200"
            style={{
              background: mode === 'voice' ? 'hsl(262 83% 58%)' : 'transparent',
              color: mode === 'voice' ? 'white' : 'hsl(240 10% 55%)',
              boxShadow: mode === 'voice' ? '0 0 16px rgba(124, 58, 237, 0.4)' : 'none',
            }}
          >
            <Mic size={16} strokeWidth={2} />
            Voice
          </button>
        </motion.div>

        {/* Permission indicators */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col gap-2"
        >
          <PermissionRow
            icon={<MapPin size={16} />}
            label="Location"
            state={permissions.location}
            description="Used to find people within 1,500km"
          />
          <PermissionRow
            icon={mode === 'video' ? <Camera size={16} /> : <Volume2 size={16} />}
            label={mode === 'video' ? 'Camera + Microphone' : 'Microphone'}
            state={mediaError ? 'denied' : requesting ? 'prompt' : permissions.media}
            description={mode === 'video' ? 'For video calling' : 'For voice calling'}
          />
        </motion.div>

        {/* Error message */}
        {(errorMsg || mediaError) && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl p-4 text-sm"
            style={{
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              color: 'hsl(0 72% 70%)',
            }}
          >
            {errorMsg || mediaError}
          </motion.div>
        )}

        {/* CTA — signed in: Match Nearby | signed out: Sign in / Sign up */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.4, duration: 0.4 }}
          className="flex flex-col gap-3"
        >
          {isLoaded && !isSignedIn ? (
            <>
              <button
                onClick={() => setLocation('/sign-in')}
                className="w-full py-4 rounded-2xl text-base font-bold tracking-wide transition-all duration-200 glow-button"
                style={{
                  background: 'linear-gradient(135deg, hsl(262 83% 52%), hsl(280 70% 55%))',
                  color: 'white',
                  letterSpacing: '0.08em',
                  fontSize: '0.95rem',
                }}
              >
                SIGN IN TO MATCH
              </button>
              <button
                onClick={() => setLocation('/sign-up')}
                className="w-full py-3 rounded-2xl text-sm font-medium transition-all duration-200"
                style={{
                  background: 'rgba(124, 58, 237, 0.08)',
                  border: '1px solid rgba(124, 58, 237, 0.2)',
                  color: 'hsl(262 83% 72%)',
                }}
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              <button
                data-testid="btn-match-nearby"
                onClick={handleMatchNearby}
                disabled={!canMatch || isRequesting}
                className="w-full py-4 rounded-2xl text-base font-bold tracking-wide transition-all duration-200 relative overflow-hidden glow-button"
                style={{
                  background: canMatch && !isRequesting
                    ? 'linear-gradient(135deg, hsl(262 83% 52%), hsl(280 70% 55%))'
                    : 'rgba(124, 58, 237, 0.2)',
                  color: canMatch && !isRequesting ? 'white' : 'rgba(255,255,255,0.3)',
                  cursor: canMatch && !isRequesting ? 'pointer' : 'not-allowed',
                  letterSpacing: '0.08em',
                  fontSize: '0.95rem',
                }}
              >
                {isRequesting ? (
                  <span className="shimmer">LOCATING YOU...</span>
                ) : (
                  'MATCH NEARBY'
                )}
              </button>

              {/* Signed-in user info */}
              {isLoaded && isSignedIn && (
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                      style={{ background: 'rgba(124, 58, 237, 0.2)', border: '1px solid rgba(124, 58, 237, 0.3)' }}
                    >
                      <User size={12} style={{ color: 'hsl(262 83% 62%)' }} />
                    </div>
                    <span className="text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>
                      {displayName}
                    </span>
                  </div>
                  <button
                    onClick={() => signOut()}
                    className="flex items-center gap-1.5 text-xs transition-colors"
                    style={{ color: 'rgba(255,255,255,0.25)' }}
                    onMouseEnter={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.55)')}
                    onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.25)')}
                  >
                    <LogOut size={11} />
                    Sign out
                  </button>
                </div>
              )}
            </>
          )}
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="text-center text-xs"
          style={{ color: 'hsl(240 10% 35%)' }}
        >
          Your location is never stored. Connections are end-to-end encrypted.
        </motion.p>
      </motion.div>
    </div>
  );
}
