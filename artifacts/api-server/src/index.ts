import { createServer } from "http";
import { Server } from "socket.io";
import app from "./app";
import { logger } from "./lib/logger";
import { addToQueue, removeFromQueue } from "./lib/matchmaking";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const server = createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

// Active pairs: socketId → partnerId
const pairs = new Map<string, string>();

function disconnectPair(socketId: string): void {
  const partnerId = pairs.get(socketId);
  if (partnerId) {
    io.to(partnerId).emit("partner-left");
    pairs.delete(partnerId);
  }
  pairs.delete(socketId);
  removeFromQueue(socketId);
}

io.on("connection", (socket) => {
  logger.info({ socketId: socket.id }, "Socket connected");

  socket.on(
    "join-queue",
    ({
      lat,
      lng,
      mode,
    }: {
      lat: number;
      lng: number;
      mode: "video" | "voice";
    }) => {
      disconnectPair(socket.id);

      logger.info({ socketId: socket.id, lat, lng, mode }, 'join-queue received');

      const match = addToQueue({
        socketId: socket.id,
        lat,
        lng,
        mode,
        joinedAt: Date.now(),
      });

      if (match) {
        pairs.set(socket.id, match.socketId);
        pairs.set(match.socketId, socket.id);
        socket.emit("matched", {
          partnerId: match.socketId,
          isInitiator: true,
        });
        io.to(match.socketId).emit("matched", {
          partnerId: socket.id,
          isInitiator: false,
        });
        logger.info({ a: socket.id, b: match.socketId }, "Matched pair");
      }
    },
  );

  // WebRTC signaling relay
  socket.on("offer", ({ to, offer }: { to: string; offer: unknown }) => {
    io.to(to).emit("offer", { from: socket.id, offer });
  });

  socket.on("answer", ({ to, answer }: { to: string; answer: unknown }) => {
    io.to(to).emit("answer", { from: socket.id, answer });
  });

  socket.on(
    "ice-candidate",
    ({ to, candidate }: { to: string; candidate: unknown }) => {
      io.to(to).emit("ice-candidate", { from: socket.id, candidate });
    },
  );

  // Chat message relay
  socket.on(
    "chat-message",
    ({ to, message }: { to: string; message: string }) => {
      if (typeof message !== "string" || message.length > 500) return;
      io.to(to).emit("chat-message", { from: socket.id, message });
    },
  );

  socket.on("skip", () => {
    disconnectPair(socket.id);
  });

  socket.on("disconnect", () => {
    disconnectPair(socket.id);
    logger.info({ socketId: socket.id }, "Socket disconnected");
  });
});

server.listen(port, () => {
  logger.info({ port }, "Server listening");
});
