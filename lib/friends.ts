import { FriendEntry, FriendInvitePayload, UserProfile } from './types';
import { AVATAR_CATALOG } from './premade-sets';

const FRIENDS_KEY = 'isee_upper_sm_friends_v1';

/**
 * Generates a clean, readable 6-char friend code like VM-7K4P
 */
export function generateFriendCode(seed?: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  if (seed) {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    }
    for (let i = 0; i < 6; i++) {
      out += chars[(hash + i * 7) % chars.length];
      hash = Math.floor(hash / 3) ^ (hash * 13);
      hash = hash >>> 0;
    }
    return `VM-${out}`;
  }
  for (let i = 0; i < 6; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `VM-${out}`;
}

export function normalizeFriendCode(code: string): string {
  const cleaned = code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('VM-')) return cleaned;
  const stripped = cleaned.replace(/-/g, '');
  if (stripped.startsWith('VM') && stripped.length === 8) {
    return `VM-${stripped.slice(2)}`;
  }
  return `VM-${stripped}`;
}

export function isValidFriendCode(code: string): boolean {
  const normalized = normalizeFriendCode(code);
  return /^VM-[A-Z0-9]{4,8}$/.test(normalized);
}

/**
 * Load all friends from localStorage. Starts strictly empty — no mock friends.
 */
export function loadFriends(): FriendEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FRIENDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveFriends(friends: FriendEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FRIENDS_KEY, JSON.stringify(friends));
  } catch {
    // Ignore storage quota errors
  }
}

export function addFriend(entry: Omit<FriendEntry, 'addedAt'>): {
  friends: FriendEntry[];
  added: boolean;
  reason?: string;
} {
  const existing = loadFriends();
  const normalizedCode = normalizeFriendCode(entry.friendCode);

  if (!normalizedCode || !isValidFriendCode(normalizedCode)) {
    return { friends: existing, added: false, reason: 'Please enter a valid friend code (e.g. VM-7K4P).' };
  }

  const alreadyExists = existing.some(
    (f) => f.id === entry.id || f.friendCode.toUpperCase() === normalizedCode
  );
  if (alreadyExists) {
    return { friends: existing, added: false, reason: 'This friend is already on your list.' };
  }

  const newFriend: FriendEntry = {
    ...entry,
    friendCode: normalizedCode,
    addedAt: Date.now(),
  };

  const updated = [newFriend, ...existing];
  saveFriends(updated);
  return { friends: updated, added: true };
}

export function removeFriend(friendId: string): FriendEntry[] {
  const updated = loadFriends().filter((f) => f.id !== friendId);
  saveFriends(updated);
  return updated;
}

export function toggleCheerFriend(friendId: string): FriendEntry[] {
  const updated = loadFriends().map((f) => {
    if (f.id !== friendId) return f;
    return {
      ...f,
      cheered: true,
      lastCheerAt: Date.now(),
    };
  });
  saveFriends(updated);
  return updated;
}

/**
 * Encodes your real profile into a shareable invite token so a friend can add you
 * with your actual stats without needing a centralized database.
 */
export function createFriendInvitePayload(profile: UserProfile): FriendInvitePayload {
  const avatarObj = AVATAR_CATALOG.find((a) => a.id === profile.avatarId);
  return {
    id: profile.id,
    friendCode: profile.friendCode || generateFriendCode(profile.id),
    name: profile.name,
    avatarId: profile.avatarId,
    avatarEmoji: avatarObj?.emoji || '🎓',
    title: profile.title,
    level: profile.level,
    points: profile.points,
    streakDays: profile.streakDays,
    wordsMasteredCount: profile.wordsMastered.length,
    highScores: {
      synonymPop: profile.highScores.synonymPop,
      tileMatchBestTime: profile.highScores.tileMatchBestTime,
      timedBlitz: profile.highScores.timedBlitz,
      showdown: profile.highScores.showdown,
    },
  };
}

export function encodeFriendInvite(profile: UserProfile): string {
  try {
    const payload = createFriendInvitePayload(profile);
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

export function decodeFriendInvite(token: string): FriendInvitePayload | null {
  try {
    const padded = token.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<FriendInvitePayload>;
    if (!parsed || !parsed.id || !parsed.friendCode || !parsed.name) {
      return null;
    }
    return {
      id: String(parsed.id),
      friendCode: normalizeFriendCode(String(parsed.friendCode)),
      name: String(parsed.name).slice(0, 40),
      avatarId: String(parsed.avatarId || 'default-student'),
      avatarEmoji: String(parsed.avatarEmoji || '🎓'),
      title: String(parsed.title || 'Vocab Novice').slice(0, 40),
      level: Number(parsed.level) || 1,
      points: Number(parsed.points) || 0,
      streakDays: Number(parsed.streakDays) || 0,
      wordsMasteredCount: Number(parsed.wordsMasteredCount) || 0,
      highScores: parsed.highScores,
    };
  } catch {
    return null;
  }
}

export function buildFriendInviteUrl(profile: UserProfile): string {
  if (typeof window === 'undefined') return '';
  const token = encodeFriendInvite(profile);
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set('addFriend', token);
  return url.toString();
}
