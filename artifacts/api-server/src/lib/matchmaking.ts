export interface QueuedUser {
  socketId: string;
  lat: number;
  lng: number;
  mode: "video" | "voice";
  joinedAt: number;
}

const queue: QueuedUser[] = [];

// Default proximity radius in km — broad enough to find matches in most cities
const PROXIMITY_KM = 100;

function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Try to find a nearby match for the given user.
 * If found, removes the match from the queue and returns it.
 * If not found, adds the user to the queue and returns null.
 */
export function addToQueue(user: QueuedUser): QueuedUser | null {
  for (let i = 0; i < queue.length; i++) {
    const candidate = queue[i];
    if (candidate.socketId === user.socketId) continue;
    if (candidate.mode !== user.mode) continue;
    const dist = haversineDistanceKm(
      user.lat,
      user.lng,
      candidate.lat,
      candidate.lng,
    );
    if (dist <= PROXIMITY_KM) {
      queue.splice(i, 1);
      return candidate;
    }
  }
  queue.push(user);
  return null;
}

export function removeFromQueue(socketId: string): void {
  const idx = queue.findIndex((u) => u.socketId === socketId);
  if (idx >= 0) queue.splice(idx, 1);
}

export function getQueueLength(): number {
  return queue.length;
}
