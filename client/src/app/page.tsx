'use client';

import React, { useEffect, useState } from 'react';
import { socketService } from '@/lib/socket';
import {
  RoomState,
  RoundResultPayload,
  Coordinates,
} from '../../../shared/types';
import GuessMap from '@/components/GuessMap';
import StreetViewer from '@/components/StreetViewer';
import { Globe, Copy, Check, Users, Play, Trophy, Timer } from 'lucide-react';

export default function GeoDuelApp() {
  const [username, setUsername] = useState('');

  useEffect(() => {
    const saved = window.localStorage.getItem('geoduel_username');
    if (saved) setUsername(saved);
  }, []);
  const [joinCode, setJoinCode] = useState('');
  const [room, setRoom] = useState<RoomState | null>(null);
  const [roundResults, setRoundResults] = useState<RoundResultPayload | null>(null);
  const [transitionRound, setTransitionRound] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [mySocketId, setMySocketId] = useState<string>('');
  const [selectedCoords, setSelectedCoords] = useState<Coordinates | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(60);

  useEffect(() => {
    const socket = socketService.connect();

    socket.on('connect', () => {
      setMySocketId(socket.id || '');
    });

    socket.on('room_updated', (updatedRoom: RoomState) => {
      setRoom({ ...updatedRoom });
    });

    socket.on('round_started', (updatedRoom: RoomState) => {
      setTransitionRound(null);
      setRoundResults(null);
      setSelectedCoords(null);
      setRoom({ ...updatedRoom });
    });

    socket.on('timer_updated', ({ roundEndTime }: { roundEndTime: number }) => {
      setRoom((prev) => (prev ? { ...prev, roundEndTime } : prev));
    });

    socket.on('round_transition', ({ nextRound }: { nextRound: number }) => {
      setTransitionRound(nextRound);
    });

    socket.on('player_locked_in', ({ playerId }: { playerId: string }) => {
      setRoom((prev) => {
        if (!prev || !prev.players[playerId]) return prev;
        return {
          ...prev,
          players: {
            ...prev.players,
            [playerId]: { ...prev.players[playerId], hasLockedIn: true },
          },
        };
      });
    });

    socket.on('round_results', ({ roomState, results }: { roomState: RoomState; results: RoundResultPayload }) => {
      setRoom({ ...roomState });
      setRoundResults(results);
    });

    socket.on('player_left', ({ roomState }: { roomState: RoomState }) => {
      setRoom({ ...roomState });
    });

    return () => {
      socketService.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!room || room.status !== 'IN_PROGRESS' || !room.roundEndTime) return;

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((room.roundEndTime! - Date.now()) / 1000));
      setTimeLeft(remaining);
    }, 200);

    return () => clearInterval(interval);
  }, [room?.status, room?.roundEndTime]);

  const handleCreateRoom = () => {
    if (!username.trim()) return setError('Please enter a username first!');
    setError('');
    const socket = socketService.connect();
    socket.emit('create_room', { username }, (res: { success: boolean; roomState?: RoomState; error?: string }) => {
      if (res.success && res.roomState) {
        setRoom(res.roomState);
        setMySocketId(socket.id || '');
      } else {
        setError(res.error || 'Failed to create room');
      }
    });
  };

  const handleJoinRoom = () => {
    if (!username.trim()) return setError('Please enter a username first!');
    if (!joinCode.trim()) return setError('Please enter a 6-digit room code!');
    setError('');
    const socket = socketService.connect();
    socket.emit('join_room', { roomId: joinCode, username }, (res: { success: boolean; roomState?: RoomState; error?: string }) => {
      if (res.success && res.roomState) {
        setRoom(res.roomState);
        setMySocketId(socket.id || '');
      } else {
        setError(res.error || 'Failed to join room');
      }
    });
  };

  const handleStartRound = () => {
    if (!room) return;
    socketService.getSocket()?.emit('start_round', { roomId: room.roomId });
  };

  const handleLockGuess = () => {
    if (!room || !selectedCoords) return;
    socketService.getSocket()?.emit('submit_guess', {
      roomId: room.roomId,
      coords: selectedCoords,
    });
  };

  const copyRoomCode = () => {
    if (!room) return;
    navigator.clipboard.writeText(room.roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!room) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
          <div className="flex items-center justify-center gap-3 mb-6">
            <Globe className="w-10 h-10 text-emerald-400 animate-pulse" />
            <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
              GeoDuel 1v1
            </h1>
          </div>

          <p className="text-slate-400 text-center text-sm mb-6">
            Real-time multiplayer street-view location battles.
          </p>

          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm text-center">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1">
                Your Gamer Tag
              </label>
              <input
                type="text"
                placeholder="e.g., Alex"
                value={username}
                onChange={(e) => { setUsername(e.target.value); window.localStorage.setItem('geoduel_username', e.target.value); }}
                className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl focus:outline-none focus:border-emerald-500 text-white"
              />
            </div>

            <button
              onClick={handleCreateRoom}
              className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Create 1v1 Lobby
            </button>

            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-slate-800"></div>
              <span className="flex-shrink mx-4 text-slate-500 text-xs uppercase">or join friend</span>
              <div className="flex-grow border-t border-slate-800"></div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="6-Digit Code"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                className="flex-1 px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl uppercase tracking-widest font-mono text-center focus:outline-none focus:border-cyan-500"
              />
              <button
                onClick={handleJoinRoom}
                className="px-6 py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-xl transition cursor-pointer"
              >
                Join
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const playersList = Object.values(room.players);
  const me = room.players[mySocketId];
  const isHost = room.hostId === mySocketId;

  if (room.status === 'WAITING') {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6">
        <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl text-center">
          <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full text-xs font-semibold uppercase tracking-wider">
            1v1 Waiting Lobby
          </span>

          <h2 className="text-xl text-slate-400 mt-4">Share this invite code with your friend:</h2>

          <div className="my-4 flex items-center justify-center gap-3">
            <span className="text-4xl font-mono font-extrabold tracking-widest bg-slate-950 px-6 py-3 rounded-xl border border-slate-800 text-emerald-400">
              {room.roomId}
            </span>
            <button
              onClick={copyRoomCode}
              className="p-4 bg-slate-800 hover:bg-slate-700 rounded-xl transition cursor-pointer"
              title="Copy Invite Code"
            >
              {copied ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5 text-slate-300" />}
            </button>
          </div>

          <div className="mt-8 space-y-3 text-left">
            <div className="text-xs uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Users className="w-4 h-4" /> Players Connected ({playersList.length}/2)
            </div>

            {playersList.map((p, idx) => (
              <div
                key={p.id}
                className="flex items-center justify-between p-4 bg-slate-950 border border-slate-800 rounded-xl"
              >
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-emerald-400 animate-ping" />
                  <span className="font-semibold">{p.username}</span>
                  {p.id === mySocketId && (
                    <span className="text-xs bg-slate-800 text-slate-300 px-2 py-0.5 rounded">You</span>
                  )}
                  {p.id === room.hostId && (
                    <span className="text-xs bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded">Host</span>
                  )}
                </div>
                <span className="text-xs text-slate-500">Player {idx + 1}</span>
              </div>
            ))}

            {playersList.length < 2 && (
              <div className="p-4 bg-slate-950/50 border border-dashed border-slate-800 rounded-xl text-slate-500 text-center text-sm">
                Waiting for Opponent to join...
              </div>
            )}
          </div>

          {isHost ? (
            <button
              onClick={handleStartRound}
              disabled={playersList.length < 2}
              className="mt-8 w-full py-4 bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl transition cursor-pointer disabled:cursor-not-allowed"
            >
              {playersList.length < 2 ? 'Waiting for 2nd Player...' : 'Start 1v1 Duel!'}
            </button>
          ) : (
            <div className="mt-8 w-full py-4 bg-slate-950 border border-slate-800 text-slate-400 text-sm font-medium rounded-xl text-center">
              Waiting for host to start the game...
            </div>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen bg-slate-950 text-white flex flex-col p-4 md:p-6">
      {/* Automatic Between-Round Popup Overlay */}
      {transitionRound && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex flex-col items-center justify-center">
          <p className="text-sm uppercase tracking-widest text-emerald-400 font-semibold mb-2">
            Get Ready
          </p>
          <h2 className="text-6xl font-extrabold tracking-tight animate-bounce">
            Round {transitionRound}
          </h2>
          <p className="text-slate-400 text-sm mt-3">Starting automatically...</p>
        </div>
      )}

      <header className="flex flex-wrap items-center justify-between bg-slate-900 border border-slate-800 rounded-xl px-6 py-3.5 mb-4 gap-4">
        <div className="flex items-center gap-3">
          <Globe className="w-6 h-6 text-emerald-400" />
          <span className="font-bold text-lg">Room: {room.roomId}</span>
          <span className="px-3 py-1 bg-slate-800 rounded-lg text-sm font-mono text-emerald-400">
            Round {room.currentRound} / {room.maxRounds}
          </span>
        </div>

        {room.status === 'IN_PROGRESS' && (
          <div className={`flex items-center gap-2 px-4 py-1.5 rounded-full font-mono font-bold text-sm border ${
            timeLeft <= 10
              ? 'bg-red-500/20 text-red-400 border-red-500/40 animate-pulse'
              : 'bg-slate-950 text-amber-400 border-slate-800'
          }`}>
            <Timer className="w-4 h-4" />
            <span>{timeLeft}s</span>
          </div>
        )}

        <div className="flex items-center gap-6">
          {playersList.map((p) => (
            <div key={p.id} className="flex items-center gap-2">
              <span className="text-sm text-slate-300 font-medium">{p.username}:</span>
              <span className="font-mono font-bold text-emerald-400">{p.score} pts</span>
              {p.hasLockedIn && room.status === 'IN_PROGRESS' && (
                <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded">
                  Locked In ✓
                </span>
              )}
            </div>
          ))}
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 flex flex-col">
          {room.status === 'IN_PROGRESS' ? (
            <StreetViewer imageId={room.currentImageId} embedUrl={room.currentEmbedUrl} roundNumber={room.currentRound} />
          ) : (
            roundResults && (
              <div className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <Trophy className="w-8 h-8 text-amber-400" />
                    <div>
                      <h2 className="text-2xl font-extrabold">Round {roundResults.roundNumber} Breakdown</h2>
                      <p className="text-slate-400 text-xs font-mono">
                        🎯 True Coordinates: {roundResults.actualCoords.lat}, {roundResults.actualCoords.lng}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 my-6">
                    {roundResults.playerResults.map((res) => (
                      <div
                        key={res.playerId}
                        className="flex items-center justify-between p-4 bg-slate-950 border border-slate-800 rounded-xl"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-3.5 h-3.5 rounded-full ${
                              res.playerId === mySocketId ? 'bg-emerald-400' : 'bg-cyan-400'
                            }`}
                          />
                          <div>
                            <div className="font-bold text-base">
                              {res.username} {res.playerId === mySocketId && '(You)'}
                            </div>
                            <div className="text-xs text-slate-400">
                              Distance from target:{' '}
                              <span className="text-amber-400 font-mono">{res.distanceKm ?? 'No guess'} km</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-emerald-400 font-mono font-bold text-lg">
                            +{res.pointsEarned} pts
                          </div>
                          <div className="text-xs text-slate-500 font-mono">Total: {res.totalScore} pts</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {room.currentRound < room.maxRounds ? (
                  <div className="w-full py-4 bg-slate-950 border border-slate-800 text-slate-300 text-sm font-medium rounded-xl text-center">
                    Next round starting automatically...
                  </div>
                ) : (
                  <div className="text-center pt-3 border-t border-slate-800">
                    <div className="text-xl font-extrabold text-amber-400 mb-3">
                      🏆 Final Winner:{' '}
                      {[...roundResults.playerResults].sort((a, b) => b.totalScore - a.totalScore)[0]?.username}!
                    </div>
                    <button
                      onClick={() => window.location.reload()}
                      className="w-full py-3.5 bg-slate-800 hover:bg-slate-700 rounded-xl font-bold cursor-pointer"
                    >
                      Play Another 1v1 Duel
                    </button>
                  </div>
                )}
              </div>
            )
          )}
        </div>

        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex-1 flex flex-col">
            <GuessMap
              selectedCoords={selectedCoords}
              onSelectCoords={setSelectedCoords}
              disabled={me?.hasLockedIn || room.status !== 'IN_PROGRESS'}
              roundResults={roundResults}
              mySocketId={mySocketId}
            />
          </div>

          {room.status === 'IN_PROGRESS' && (
            <button
              onClick={handleLockGuess}
              disabled={!selectedCoords || me?.hasLockedIn}
              className="mt-4 w-full py-4 bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl transition cursor-pointer"
            >
              {me?.hasLockedIn
                ? 'Locked In! Waiting for Opponent...'
                : selectedCoords
                ? 'Lock In Guess Pin'
                : 'Click on the Map to Drop Pin'}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
