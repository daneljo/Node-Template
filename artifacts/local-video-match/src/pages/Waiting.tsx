import { useEffect, useRef } from 'react';
import { useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { X, MapPin, Radio } from 'lucide-react';
import { useAppContext } from '@/context/AppContext';
import { useGeolocation } from '@/hooks/useGeolocation';

function RadarRing({ delay, size }: { delay: number; size: number }) {
  return (
    <motion.div
      className="absolute rounded-full border"
      style={{
        width: size,
        height: size,
        borderColor: `rgba(124, 58, 237, 0.6)`,
        left: '50%',
        top: '50%',
        marginLeft: -size / 2,
        marginTop: -size / 2,
      }}
      animate={{
        scale: [0.15, 1.8],
        opacity: [0.9, 0],
      }}
      transition={{
        duration: 2.8,
        delay,
        repeat: Infinity,
        ease: 'easeOut',
      }}
    />
  );
}

function RadarSweep() {
  return (
    <motion.div
      className="absolute rounded-full overflow-hidden"
      style={{
        width: 280,
        height: 280,
        left: '50%',
        top: '50%',
        marginLeft: -140,
        marginTop: -140,
      }}
    >
      <motion.div
        className="absolute inset-0"
        style={{
          background: 'conic-gradient(from 0deg, transparent 60%, rgba(124, 58, 237, 0.25) 100%)',
          borderRadius: '50%',
        }}
        animate={{ rotate: 360 }}
        transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
      />
    </motion.div>
  );
}

function RadarCenter() {
  return (
    <div className="absolute" style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}>
      {[180, 240, 300].map((size, i) => (
        <RadarRing key={i} delay={i * 0.9} size={size} />
      ))}

      {[80, 140, 200, 260].map(size => (
        <div
          key={size}
          className="absolute rounded-full"
          style={{
            width: size,
            height: size,
            left: '50%',
            top: '50%',
            marginLeft: -size / 2,
            marginTop: -size / 2,
            border: '1px solid rgba(124, 58, 237, 0.08)',
          }}
        />
      ))}

      <div className="absolute" style={{
        width: 260, height: 1,
        background: 'rgba(124, 58, 237, 0.08)',
        left: '50%', top: '50%',
        marginLeft: -130, marginTop: 0,
      }} />
      <div className="absolute" style={{
        width: 1, height: 260,
        background: 'rgba(124, 58, 237, 0.08)',
        left: '50%', top: '50%',
        marginLeft: 0, marginTop: -130,
      }} />

      <RadarSweep />

      <motion.div
        className="absolute"
        style={{
          width: 12,
          height: 12,
          borderRadius: '50%',
          background: 'hsl(262 83% 62%)',
          left: '50%',
          top: '50%',
          marginLeft: -6,
          marginTop: -6,
          boxShadow: '0 0 20px rgba(124, 58, 237, 0.8)',
        }}
        animate={{
          boxShadow: [
            '0 0 10px rgba(124, 58, 237, 0.6)',
            '0 0 30px rgba(124, 58, 237, 1)',
            '0 0 10px rgba(124, 58, 237, 0.6)',
          ],
        }}
        transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
      />

      {[
        { angle: 45, dist: 70 },
        { angle: 150, dist: 90 },
        { angle: 270, dist: 50 },
      ].map((blip, i) => {
        const rad = (blip.angle * Math.PI) / 180;
        const x = Math.cos(rad) * blip.dist;
        const y = Math.sin(rad) * blip.dist;
        return (
          <motion.div
            key={i}
            className="absolute"
            style={{
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: 'hsl(262 83% 72%)',
              left: '50%',
              top: '50%',
              marginLeft: x - 2.5,
              marginTop: y - 2.5,
            }}
            animate={{ opacity: [0, 1, 0.3, 1, 0] }}
            transition={{
              duration: 3,
              delay: i * 0.7 + 0.5,
              repeat: Infinity,
              repeatDelay: 1,
            }}
          />
        );
      })}
    </div>
  );
}

export default function Waiting() {
  const [, setLocation] = useLocation();
  const { mode, callState, startSearch, cancelSearch, coords: savedCoords, setCoords } = useAppContext();
  const { lat: geoLat, lng: geoLng, city, error: geoError, requesting: geoRequesting } = useGeolocation();
  const searchStartedRef = useRef(false);

  // Use saved coords from Landing (instant) and also update them when fresh GPS arrives
  const lat = savedCoords?.lat ?? geoLat;
  const lng = savedCoords?.lng ?? geoLng;

  // Keep saved coords up-to-date with fresh GPS fix
  useEffect(() => {
    if (geoLat !== null && geoLng !== null) {
      setCoords({ lat: geoLat, lng: geoLng });
    }
  }, [geoLat, geoLng, setCoords]);

  useEffect(() => {
    if (callState === 'connected') {
      setLocation('/call');
    }
  }, [callState, setLocation]);

  useEffect(() => {
    // If already in queue (e.g. skip re-joined immediately), don't start another search
    if (callState === 'searching') {
      searchStartedRef.current = true;
      return;
    }
    // Start a fresh search once we have location
    if (!searchStartedRef.current && lat !== null && lng !== null) {
      searchStartedRef.current = true;
      startSearch(lat, lng, mode);
    }
  }, [lat, lng, mode, startSearch, callState]);

  const handleCancel = () => {
    cancelSearch();
    setLocation('/');
  };

  return (
    <div
      className="min-h-[100dvh] w-full flex flex-col items-center justify-center relative overflow-hidden"
      style={{ background: 'hsl(240 15% 4%)' }}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 60% 50% at 50% 50%, rgba(124, 58, 237, 0.06) 0%, transparent 70%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 flex flex-col items-center gap-12"
      >
        {/* Radar */}
        <div className="relative" style={{ width: 300, height: 300 }}>
          <RadarCenter />
        </div>

        {/* Status text */}
        <div className="flex flex-col items-center gap-3 text-center px-6">
          <motion.div
            className="flex items-center gap-2"
            animate={{ opacity: [1, 0.5, 1] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Radio size={14} style={{ color: 'hsl(262 83% 62%)' }} />
            <span
              className="text-sm font-medium tracking-widest uppercase"
              style={{
                color: 'hsl(262 83% 62%)',
                fontFamily: 'Space Mono, monospace',
                letterSpacing: '0.15em',
              }}
            >
              Scanning nearby
            </span>
          </motion.div>

          <AnimatePresence mode="wait">
            {geoRequesting ? (
              <motion.p
                key="locating"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="text-3xl font-bold"
                style={{ color: 'hsl(240 10% 55%)', letterSpacing: '-0.02em' }}
              >
                Getting location...
              </motion.p>
            ) : geoError ? (
              <motion.p
                key="error"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="text-lg text-center max-w-xs"
                style={{ color: 'hsl(0 72% 65%)' }}
              >
                {geoError}
              </motion.p>
            ) : city ? (
              <motion.div
                key="city"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center gap-1"
              >
                <p
                  className="text-4xl font-bold tracking-tight"
                  style={{ color: 'white', letterSpacing: '-0.03em' }}
                  data-testid="text-city"
                >
                  {city}
                </p>
                <div className="flex items-center gap-1.5">
                  <MapPin size={12} style={{ color: 'hsl(240 10% 40%)' }} />
                  <span className="text-sm" style={{ color: 'hsl(240 10% 40%)' }}>
                    {lat?.toFixed(4)}, {lng?.toFixed(4)}
                  </span>
                </div>
              </motion.div>
            ) : (
              <motion.p
                key="searching"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-3xl font-bold"
                style={{ color: 'hsl(240 10% 55%)', letterSpacing: '-0.02em' }}
              >
                Searching...
              </motion.p>
            )}
          </AnimatePresence>

          <p className="text-sm" style={{ color: 'hsl(240 10% 35%)' }}>
            Looking for {mode === 'video' ? 'video' : 'voice'} calls within 1,500km
          </p>
        </div>

        {/* Cancel button */}
        <motion.button
          data-testid="btn-cancel"
          onClick={handleCancel}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium transition-colors"
          style={{
            background: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            color: 'hsl(240 10% 55%)',
          }}
        >
          <X size={16} />
          Cancel
        </motion.button>
      </motion.div>
    </div>
  );
}
