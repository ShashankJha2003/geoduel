export type GameStatus = 'WAITING' | 'IN_PROGRESS' | 'ROUND_END' | 'FINISHED';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface Player {
  id: string;
  username: string;
  score: number;
  currentGuess: Coordinates | null;
  hasLockedIn: boolean;
}

export interface RoundLocation {
  imageId: string;
  actualCoords: Coordinates;
}

export interface RoomState {
  roomId: string;
  hostId: string;
  status: GameStatus;
  currentRound: number;
  maxRounds: number;
  roundEndTime: number | null;
  players: Record<string, Player>;
  currentImageId: string | null;
  currentEmbedUrl?: string | null;
}

export interface RoundResultPayload {
  roundNumber: number;
  actualCoords: Coordinates;
  playerResults: {
    playerId: string;
    username: string;
    guessCoords: Coordinates | null;
    distanceKm: number | null;
    pointsEarned: number;
    totalScore: number;
  }[];
}
