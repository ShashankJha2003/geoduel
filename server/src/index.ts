import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import {
  RoomState,
  Coordinates,
  RoundLocation,
  RoundResultPayload,
} from '../../shared/types';
import {
  calculateHaversineDistance,
  calculateScore,
  generateRoomCode,
  STARTER_LOCATIONS,
  fetchMatchPanoramas,
} from './gameUtils';

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const rooms = new Map<string, RoomState>();
const roomSecrets = new Map<string, RoundLocation[]>();
const roomTimers = new Map<string, NodeJS.Timeout>();

function clearRoomTimer(roomId: string) {
  const existing = roomTimers.get(roomId);
  if (existing) {
    clearTimeout(existing);
    roomTimers.delete(roomId);
  }
}

function startNextRound(roomId: string) {
  const room = rooms.get(roomId);
  const locations = roomSecrets.get(roomId);
  if (!room || !locations) return;

  clearRoomTimer(roomId);

  room.currentRound += 1;
  room.status = 'IN_PROGRESS';
  room.roundEndTime = Date.now() + 60 * 1000;

  Object.values(room.players).forEach((p) => {
    p.currentGuess = null;
    p.hasLockedIn = false;
  });

  const roundLocation = locations[room.currentRound - 1];
  room.currentImageId = roundLocation.imageId;
  room.currentEmbedUrl = `https://maps.google.com/maps?layer=c&cbll=${roundLocation.actualCoords.lat},${roundLocation.actualCoords.lng}&cbp=12,0,0,0,0&output=svembed`;

  io.to(roomId).emit('round_started', room);

  // Authoritative server-side round expiration timer
  roomTimers.set(
    roomId,
    setTimeout(() => finalizeRound(roomId), 60 * 1000)
  );
}

function finalizeRound(roomId: string) {
  const room = rooms.get(roomId);
  const locations = roomSecrets.get(roomId);
  if (!room || !locations || room.status !== 'IN_PROGRESS') return;

  clearRoomTimer(roomId);
  room.status = 'ROUND_END';
  const actualCoords = locations[room.currentRound - 1].actualCoords;

  const playerResults = Object.values(room.players).map((p) => {
    if (!p.currentGuess) {
      return {
        playerId: p.id,
        username: p.username,
        guessCoords: null,
        distanceKm: null,
        pointsEarned: 0,
        totalScore: p.score,
      };
    }
    const distanceKm = calculateHaversineDistance(actualCoords, p.currentGuess);
    const pointsEarned = calculateScore(distanceKm);
    p.score += pointsEarned;

    return {
      playerId: p.id,
      username: p.username,
      guessCoords: p.currentGuess,
      distanceKm,
      pointsEarned,
      totalScore: p.score,
    };
  });

  const resultPayload: RoundResultPayload = {
    roundNumber: room.currentRound,
    actualCoords,
    playerResults,
  };

  io.to(roomId).emit('round_results', { roomState: room, results: resultPayload });

  // Automatically advance to the next round after showing breakdown (5s) + popup (3s)
  if (room.currentRound < room.maxRounds) {
    roomTimers.set(
      roomId,
      setTimeout(() => {
        if (!rooms.has(roomId)) return;
        io.to(roomId).emit('round_transition', { nextRound: room.currentRound + 1 });

        roomTimers.set(
          roomId,
          setTimeout(() => {
            if (rooms.has(roomId)) startNextRound(roomId);
          }, 3000)
        );
      }, 5000)
    );
  }
}

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', activeRooms: rooms.size });
});

io.on('connection', (socket) => {
  console.log(`⚡ Client connected: ${socket.id}`);

  socket.on('create_room', async ({ username }: { username: string }, callback) => {
    const roomId = generateRoomCode();

    const initialRoomState: RoomState = {
      roomId,
      hostId: socket.id,
      status: 'WAITING',
      currentRound: 0,
      maxRounds: 5,
      roundEndTime: null,
      currentImageId: null,
      players: {
        [socket.id]: {
          id: socket.id,
          username: username || 'Player 1',
          score: 0,
          currentGuess: null,
          hasLockedIn: false,
        },
      },
    };

    rooms.set(roomId, initialRoomState);
    const locations = await fetchMatchPanoramas(5);
    roomSecrets.set(roomId, locations.length ? locations : [...STARTER_LOCATIONS]);
    socket.join(roomId);

    console.log(`🏠 Room ${roomId} created by ${username} (host: ${socket.id})`);
    callback({ success: true, roomId, roomState: initialRoomState });
  });

  socket.on('join_room', ({ roomId, username }: { roomId: string; username: string }, callback) => {
    const cleanCode = roomId.trim().toUpperCase();
    const room = rooms.get(cleanCode);

    if (!room) return callback({ success: false, error: 'Lobby not found.' });
    if (Object.keys(room.players).length >= 2) {
      return callback({ success: false, error: 'Lobby is already full (1v1 max).' });
    }
    if (room.status !== 'WAITING') {
      return callback({ success: false, error: 'Match already in progress.' });
    }

    room.players[socket.id] = {
      id: socket.id,
      username: username || 'Player 2',
      score: 0,
      currentGuess: null,
      hasLockedIn: false,
    };

    socket.join(cleanCode);
    io.to(cleanCode).emit('room_updated', room);
    console.log(`🤝 ${username} joined room ${cleanCode}`);
    callback({ success: true, roomState: room });
  });

  // Only the host can start the initial duel (subsequent rounds auto-advance)
  socket.on('start_round', ({ roomId }: { roomId: string }) => {
    const room = rooms.get(roomId);
    if (!room || room.hostId !== socket.id || room.currentRound !== 0) return;
    startNextRound(roomId);
  });

  socket.on('submit_guess', ({ roomId, coords }: { roomId: string; coords: Coordinates }) => {
    const room = rooms.get(roomId);
    if (!room || room.status !== 'IN_PROGRESS') return;

    const player = room.players[socket.id];
    if (!player || player.hasLockedIn) return;

    player.currentGuess = coords;
    player.hasLockedIn = true;

    io.to(roomId).emit('player_locked_in', { playerId: socket.id });

    const allLocked = Object.values(room.players).every((p) => p.hasLockedIn);
    if (allLocked) {
      finalizeRound(roomId);
      return;
    }

    // Cut remaining round timer to 10s if more than 10s left
    const timeRemainingMs = (room.roundEndTime ?? 0) - Date.now();
    if (timeRemainingMs > 10 * 1000) {
      room.roundEndTime = Date.now() + 10 * 1000;
      clearRoomTimer(roomId);
      roomTimers.set(
        roomId,
        setTimeout(() => finalizeRound(roomId), 10 * 1000)
      );
      io.to(roomId).emit('timer_updated', { roundEndTime: room.roundEndTime });
    }
  });

  socket.on('disconnect', () => {
    rooms.forEach((room, roomId) => {
      if (room.players[socket.id]) {
        delete room.players[socket.id];
        const remainingIds = Object.keys(room.players);
        if (remainingIds.length === 0) {
          clearRoomTimer(roomId);
          rooms.delete(roomId);
          roomSecrets.delete(roomId);
        } else {
          if (room.hostId === socket.id) {
            room.hostId = remainingIds[0];
          }
          io.to(roomId).emit('player_left', { playerId: socket.id, roomState: room });
        }
      }
    });
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`🚀 GeoDuel WebSocket Server running on http://localhost:${PORT}`);
});
