import { useState, useEffect } from 'react';

interface GeolocationResult {
  lat: number | null;
  lng: number | null;
  city: string | null;
  error: string | null;
  requesting: boolean;
}

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
      { headers: { 'Accept-Language': 'en' } }
    );
    if (!res.ok) return 'Unknown Location';
    const data = await res.json();
    const addr = data.address;
    return (
      addr.city ||
      addr.town ||
      addr.village ||
      addr.suburb ||
      addr.county ||
      addr.state ||
      'Unknown Location'
    );
  } catch {
    return 'Unknown Location';
  }
}

export function useGeolocation(): GeolocationResult {
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }

    setRequesting(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        setLat(latitude);
        setLng(longitude);
        setRequesting(false);
        const name = await reverseGeocode(latitude, longitude);
        setCity(name);
      },
      (err) => {
        setRequesting(false);
        if (err.code === 1) {
          setError('Location access denied. NearMatch needs your location to find nearby people.');
        } else if (err.code === 2) {
          setError('Location unavailable. Please check your device settings.');
        } else {
          setError('Could not get your location. Please try again.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  return { lat, lng, city, error, requesting };
}
