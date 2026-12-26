import React, { useEffect, useState } from 'react';
import { X, Copy, Check, Users, Play, RefreshCw, Send, Lock, Globe } from 'lucide-react';
import { ChatMessage, ConnectionState, PublicRoomListing, RoomSettings, WorldStateSnapshot } from '../shared/types';

interface Props {
  initialView: 'browse' | 'create' | 'join' | 'lobby';
  connectionState: ConnectionState;
  connectionError?: string;
  publicRooms: PublicRoomListing[];
  activeSnapshot: WorldStateSnapshot | null;
  selfSocketId: string;
  chat: ChatMessage[];
  onClose: () => void;
  onRefreshRooms: () => void;
  onCreateRoom: (name: string, settings: Partial<RoomSettings>) => Promise<string | null>;
  onJoinRoom: (code: string) => Promise<string | null>;
  onToggleReady: (ready: boolean) => void;
  onStartGame: () => Promise<string | null>;
  onLeaveRoom: () => void;
  onSendChat: (text: string) => void;
}

export const MultiplayerLobbyModal: React.FC<Props> = ({
  initialView,
  connectionState,
  connectionError,
  publicRooms,
  activeSnapshot,
  selfSocketId,
  chat,
  onClose,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onToggleReady,
  onStartGame,
  onLeaveRoom,
  onSendChat,
}) => {
  const [view, setView] = useState<'browse' | 'create' | 'join' | 'lobby'>(activeSnapshot ? 'lobby' : initialView);
  const [roomName, setRoomName] = useState('Expedition Island');
  const [isPrivate, setIsPrivate] = useState(false);
  const [difficulty, setDifficulty] = useState<'normal' | 'hard' | 'nightmare'>('normal');
  const [deathPenalty, setDeathPenalty] = useState<'keep' | 'drop_some' | 'drop_all'>('drop_some');
  const [friendlyFire, setFriendlyFire] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [chatText, setChatText] = useState('');

  useEffect(() => {
    if (activeSnapshot) setView('lobby');
  }, [activeSnapshot]);

  const selfPlayer = activeSnapshot?.players.find((p) => p.id === selfSocketId);
  const isHost = activeSnapshot?.hostId === selfSocketId;

  const connLabel =
    connectionState === 'connected' ? 'Connected to server'
    : connectionState === 'connecting' ? 'Connecting…'
    : connectionState === 'reconnecting' ? 'Reconnecting…'
    : connectionState === 'disconnected' ? 'Disconnected'
    : 'Offline';

  const handleCopyInvite = async () => {
    if (!activeSnapshot) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/?room=${activeSnapshot.roomCode}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(`Room code: ${activeSnapshot.roomCode}`);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3">
      <div className="panel-surface-elevated w-full max-w-3xl max-h-[88vh] rounded-md flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">Multiplayer · Up to 16 Players</h2>
            <div className="text-xs text-[#98a8a4] mt-0.5 flex items-center gap-2">
              <span className={connectionState === 'connected' ? 'text-emerald-400' : connectionState === 'reconnecting' ? 'text-amber-400' : 'text-red-400'}>
                {connLabel}
              </span>
              {connectionError && <span>· {connectionError}</span>}
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation tabs when not in lobby */}
        {!activeSnapshot && (
          <div className="flex items-center gap-1 px-5 py-2 border-b border-white/10">
            {(['browse', 'create', 'join'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => { setError(null); setView(t); }}
                className={`px-3 py-1.5 rounded text-xs font-medium capitalize ${
                  view === t ? 'bg-amber-600 text-white' : 'text-[#98a8a4] hover:text-white'
                }`}
              >
                {t === 'browse' ? 'Public Rooms' : t === 'create' ? 'Create World' : 'Join by Code'}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto game-scroll p-5">
          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded bg-red-950/60 border border-red-500/35 text-xs text-red-200">
              {error}
            </div>
          )}

          {view === 'browse' && !activeSnapshot && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-[#98a8a4]">Live worlds on this authoritative server</span>
                <button type="button" onClick={onRefreshRooms} className="flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300">
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
              </div>
              {publicRooms.length === 0 ? (
                <div className="py-12 text-center border border-white/10 rounded bg-white/[0.02]">
                  <div className="text-sm text-[#c7d3cf]">No public worlds active yet.</div>
                  <button type="button" onClick={() => setView('create')} className="mt-3 px-4 py-2 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold">
                    Create First World
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {publicRooms.map((r) => (
                    <div key={r.code} className="p-3.5 rounded border border-white/10 bg-white/[0.03] flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-white">{r.name}</div>
                        <div className="text-xs text-[#98a8a4] mt-0.5">
                          Code <span className="font-mono-num text-white">{r.code}</span> · Host {r.hostName} · {r.difficulty} · {r.phase === 'playing' ? 'In progress' : 'Lobby'}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono-num text-xs text-[#c7d3cf] flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" /> {r.playerCount}/{r.maxPlayers}
                        </span>
                        <button
                          type="button"
                          disabled={busy || r.playerCount >= r.maxPlayers}
                          onClick={async () => {
                            setBusy(true);
                            const err = await onJoinRoom(r.code);
                            setBusy(false);
                            if (err) setError(err);
                          }}
                          className="px-3.5 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-white/10 text-white text-xs font-semibold"
                        >
                          Join
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {view === 'create' && !activeSnapshot && (
            <div className="max-w-md space-y-4">
              <div>
                <label className="block text-xs text-[#98a8a4] mb-1">World Name</label>
                <input type="text" maxLength={36} value={roomName} onChange={(e) => setRoomName(e.target.value)} className="w-full px-3 py-2 rounded bg-black/40 border border-white/15 text-sm text-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#98a8a4] mb-1">Visibility</label>
                  <button
                    type="button"
                    onClick={() => setIsPrivate(!isPrivate)}
                    className="w-full px-3 py-2 rounded bg-[#141d21] border border-white/15 text-xs text-white flex items-center gap-2"
                  >
                    {isPrivate ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Globe className="w-3.5 h-3.5 text-emerald-400" />}
                    {isPrivate ? 'Private (Code Only)' : 'Public Listing'}
                  </button>
                </div>
                <div>
                  <label className="block text-xs text-[#98a8a4] mb-1">Difficulty</label>
                  <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as any)} className="w-full px-3 py-2 rounded bg-[#141d21] border border-white/15 text-xs text-white">
                    <option value="normal">Normal</option>
                    <option value="hard">Hard</option>
                    <option value="nightmare">Nightmare</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#98a8a4] mb-1">Death Penalty</label>
                  <select value={deathPenalty} onChange={(e) => setDeathPenalty(e.target.value as any)} className="w-full px-3 py-2 rounded bg-[#141d21] border border-white/15 text-xs text-white">
                    <option value="keep">Keep Items</option>
                    <option value="drop_some">Drop Some</option>
                    <option value="drop_all">Drop All</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs text-[#c7d3cf] pt-5 cursor-pointer">
                  <input type="checkbox" checked={friendlyFire} onChange={(e) => setFriendlyFire(e.target.checked)} />
                  Enable Friendly Fire
                </label>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  const err = await onCreateRoom(roomName, { isPrivate, difficulty, deathPenalty, friendlyFire, maxPlayers: 16 });
                  setBusy(false);
                  if (err) setError(err);
                }}
                className="px-5 py-2.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold"
              >
                {busy ? 'Creating World…' : 'Create Multiplayer World'}
              </button>
            </div>
          )}

          {view === 'join' && !activeSnapshot && (
            <div className="max-w-sm space-y-4">
              <div>
                <label className="block text-xs text-[#98a8a4] mb-1">Private or Public Room Code</label>
                <input
                  type="text"
                  maxLength={8}
                  placeholder="E.g. A7K4M2"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2.5 rounded bg-black/40 border border-white/15 text-base font-mono-num tracking-widest text-white uppercase"
                />
              </div>
              <button
                type="button"
                disabled={busy || !joinCode.trim()}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  const err = await onJoinRoom(joinCode.trim());
                  setBusy(false);
                  if (err) setError(err);
                }}
                className="px-5 py-2.5 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-white/10 text-white text-sm font-semibold"
              >
                {busy ? 'Joining…' : 'Join World'}
              </button>
            </div>
          )}

          {view === 'lobby' && activeSnapshot && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="text-xs text-[#98a8a4]">Room Code</div>
                    <div className="font-mono-num text-2xl font-semibold text-amber-400 tracking-widest">{activeSnapshot.roomCode}</div>
                  </div>
                  <button type="button" onClick={handleCopyInvite} className="flex items-center gap-1.5 px-3 py-2 rounded bg-white/10 hover:bg-white/20 text-xs text-white">
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Invite Friends'}
                  </button>
                </div>

                <div className="text-xs text-[#98a8a4] mb-2">
                  Survivors ({activeSnapshot.players.length}/{activeSnapshot.settings.maxPlayers}) · {activeSnapshot.settings.difficulty}
                </div>
                <div className="space-y-1.5 max-h-52 overflow-y-auto game-scroll">
                  {activeSnapshot.players.map((p) => (
                    <div key={p.id} className="px-3 py-2 rounded border border-white/10 bg-white/[0.03] flex items-center justify-between text-xs">
                      <span className="text-white font-medium">
                        {p.nickname} {p.isHost ? '· Host' : ''} {p.id === selfSocketId ? '· You' : ''}
                      </span>
                      <span className={p.ready ? 'text-emerald-400' : 'text-[#98a8a4]'}>
                        {activeSnapshot.phase === 'playing' ? 'In world' : p.ready ? 'Ready' : 'Waiting'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => onToggleReady(!selfPlayer?.ready)}
                    className={`px-4 py-2 rounded text-xs font-semibold ${selfPlayer?.ready ? 'bg-emerald-700 text-white' : 'bg-white/10 hover:bg-white/20 text-white'}`}
                  >
                    {selfPlayer?.ready ? 'Ready ✓' : 'Mark Ready'}
                  </button>
                  {isHost && (
                    <button
                      type="button"
                      onClick={async () => {
                        const err = await onStartGame();
                        if (err) setError(err);
                      }}
                      className="flex items-center gap-1.5 px-5 py-2 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold"
                    >
                      <Play className="w-3.5 h-3.5" /> {activeSnapshot.phase === 'playing' ? 'Enter Island' : 'Start Expedition'}
                    </button>
                  )}
                  <button type="button" onClick={onLeaveRoom} className="px-3 py-2 rounded bg-red-900/40 hover:bg-red-800/60 text-xs text-red-200">
                    Leave
                  </button>
                </div>
              </div>

              {/* Room Chat */}
              <div className="flex flex-col h-72 border border-white/10 rounded bg-black/25">
                <div className="px-3 py-2 border-b border-white/10 text-xs text-[#98a8a4]">Squad Chat</div>
                <div className="flex-1 overflow-y-auto game-scroll p-3 space-y-1.5 text-xs">
                  {chat.length === 0 ? (
                    <div className="text-[#6d7a76]">No messages yet.</div>
                  ) : (
                    chat.map((m) => (
                      <div key={m.id}>
                        <span className={m.system ? 'text-amber-400' : 'text-sky-300 font-medium'}>{m.senderName}: </span>
                        <span className="text-[#e8ecea]">{m.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!chatText.trim()) return;
                    onSendChat(chatText.trim());
                    setChatText('');
                  }}
                  className="p-2 border-t border-white/10 flex gap-2"
                >
                  <input
                    type="text"
                    maxLength={180}
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Message squad…"
                    className="flex-1 px-2.5 py-1.5 rounded bg-black/40 border border-white/10 text-xs text-white"
                  />
                  <button type="submit" className="px-2.5 py-1.5 rounded bg-amber-600 text-white">
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
