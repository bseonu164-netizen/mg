/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';

const VALID_THEMES = new Set([
  'cobalt',
  'crimson',
  'violet',
  'emerald',
  'amber',
  'abyss',
]);

function safeId(raw: unknown, prefix: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 96);
  return cleaned || `${prefix}-${Date.now()}`;
}

function sanitizeLevelPayload(raw: any, user: User) {
  const title = String(raw?.title || '무제 맵').trim().slice(0, 32) || '무제 맵';
  const author =
    String(raw?.author || user.displayName || '플레이어').trim().slice(0, 20) ||
    '플레이어';
  const theme = VALID_THEMES.has(raw?.theme) ? raw.theme : 'cobalt';
  const beatNum = Math.floor(Number(raw?.beat) || 0);
  const beat = Math.max(0, Math.min(9, beatNum));
  const length = Math.max(60, Math.min(800, Number(raw?.length) || 120));
  const desc = String(raw?.desc || '').trim().slice(0, 120);
  const rawObjs = Array.isArray(raw?.objects) ? raw.objects : [];
  const objects = rawObjs.slice(0, 1500).map((o: any, idx: number) => {
    const clean: Record<string, string | number> = {
      id: Number.isFinite(Number(o?.id)) ? Number(o.id) : idx + 1,
      type: String(o?.type || 'block').slice(0, 32),
      x: Number.isFinite(Number(o?.x)) ? Number(o.x) : 0,
      y: Number.isFinite(Number(o?.y)) ? Number(o.y) : 0,
    };
    if (o?.w !== undefined && Number.isFinite(Number(o.w))) {
      clean.w = Number(o.w);
    }
    if (o?.h !== undefined && Number.isFinite(Number(o.h))) {
      clean.h = Number(o.h);
    }
    return clean;
  });

  const payload: Record<string, unknown> = {
    title,
    author,
    authorUid: user.uid,
    theme,
    beat,
    length,
    objects,
    likes: 0,
    plays: 0,
    clears: 0,
    isPublic: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (desc) {
    payload.desc = desc;
  }
  return payload;
}

function serializeAuthUser(user: User | null) {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName || '플레이어',
    emailVerified: user.emailVerified,
  };
}

export default function App() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const latestUserRef = useRef<User | null>(null);
  const latestLevelsRef = useRef<any[]>([]);
  const latestDuelsRef = useRef<any[]>([]);
  const latestOnlineRef = useRef<any[]>([]);
  const latestIncomingInvitesRef = useRef<any[]>([]);
  const presenceMetaRef = useRef<{
    nick: string;
    status: 'lobby' | 'playing' | 'duel';
    levelTitle: string;
    color: string;
  }>({ nick: '플레이어', status: 'lobby', levelTitle: '', color: '#7dff00' });
  const activeMatchIdRef = useRef<string | null>(null);
  const lastMatchWriteRef = useRef<number>(0);
  const startedMatchIdsRef = useRef<Set<string>>(new Set());

  const postToGame = (msg: Record<string, unknown>) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(msg, window.location.origin);
  };

  useEffect(() => {
    // Dynamic user-scoped listeners (presence, invites, active match)
    let unsubPresenceList: Unsubscribe | null = null;
    let unsubIncomingInvites: Unsubscribe | null = null;
    let unsubOutgoingInvites: Unsubscribe | null = null;
    let unsubOutgoingWatch: Unsubscribe | null = null;
    let unsubMatchDoc: Unsubscribe | null = null;
    let unsubMatchPlayers: Unsubscribe | null = null;
    let heartbeatTimer: number | null = null;
    let presenceFilterTimer: number | null = null;
    let rawOnlineDocs: any[] = [];

    const emitFilteredOnline = () => {
      const now = Date.now();
      const fresh = rawOnlineDocs
        .filter((p) => p.isOnline && (p.lastSeenAtMs === 0 || now - p.lastSeenAtMs < 80_000))
        .sort((a, b) => {
          const me = latestUserRef.current?.uid;
          if (a.uid === me) return -1;
          if (b.uid === me) return 1;
          return (b.lastSeenAtMs || 0) - (a.lastSeenAtMs || 0);
        });
      latestOnlineRef.current = fresh;
      postToGame({ type: 'GD_CLOUD_ONLINE_LIST', players: fresh });
    };

    const stopMatchListeners = () => {
      if (unsubMatchDoc) {
        unsubMatchDoc();
        unsubMatchDoc = null;
      }
      if (unsubMatchPlayers) {
        unsubMatchPlayers();
        unsubMatchPlayers = null;
      }
      activeMatchIdRef.current = null;
    };

    const stopUserRealtime = () => {
      if (unsubPresenceList) {
        unsubPresenceList();
        unsubPresenceList = null;
      }
      if (unsubIncomingInvites) {
        unsubIncomingInvites();
        unsubIncomingInvites = null;
      }
      if (unsubOutgoingInvites) {
        unsubOutgoingInvites();
        unsubOutgoingInvites = null;
      }
      if (unsubOutgoingWatch) {
        unsubOutgoingWatch();
        unsubOutgoingWatch = null;
      }
      stopMatchListeners();
      if (heartbeatTimer !== null) {
        window.clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      if (presenceFilterTimer !== null) {
        window.clearInterval(presenceFilterTimer);
        presenceFilterTimer = null;
      }
      rawOnlineDocs = [];
      latestOnlineRef.current = [];
      latestIncomingInvitesRef.current = [];
      postToGame({ type: 'GD_CLOUD_ONLINE_LIST', players: [] });
      postToGame({ type: 'GD_CLOUD_INCOMING_INVITES', invites: [] });
      postToGame({ type: 'GD_CLOUD_OUTGOING_INVITES', invites: [] });
    };

    const writePresence = async (user: User | null, isOnline: boolean) => {
      if (!user || !user.emailVerified) return;
      const meta = presenceMetaRef.current;
      const nick =
        String(meta.nick || user.displayName || '플레이어').trim().slice(0, 20) ||
        '플레이어';
      const status =
        meta.status === 'playing' || meta.status === 'duel' ? meta.status : 'lobby';
      const levelTitle = String(meta.levelTitle || '').trim().slice(0, 32);
      const color = String(meta.color || '#7dff00').trim().slice(0, 16) || '#7dff00';
      try {
        await setDoc(doc(db, 'presence', user.uid), {
          uid: user.uid,
          nick,
          status,
          levelTitle,
          color,
          isOnline,
          lastSeenAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Presence update failed:', err);
      }
    };

    const enterMatch = (matchId: string) => {
      const user = latestUserRef.current;
      if (!user || !matchId) return;
      if (activeMatchIdRef.current === matchId) return;
      stopMatchListeners();
      activeMatchIdRef.current = matchId;

      const matchRef = doc(db, 'matches', matchId);
      unsubMatchDoc = onSnapshot(
        matchRef,
        (snap) => {
          if (!snap.exists()) return;
          const m = snap.data() as Record<string, any>;
          const matchData = {
            id: snap.id,
            levelId: m.levelId,
            levelTitle: m.levelTitle,
            hostUid: m.hostUid,
            hostNick: m.hostNick,
            guestUid: m.guestUid,
            guestNick: m.guestNick,
            status: m.status,
            winnerUid: m.winnerUid || null,
            startAtMs: Number(m.startAtMs) || Date.now(),
          };
          if (!startedMatchIdsRef.current.has(matchId) && m.status !== 'finished') {
            startedMatchIdsRef.current.add(matchId);
            postToGame({ type: 'GD_CLOUD_MATCH_START', match: matchData });
          } else {
            postToGame({ type: 'GD_CLOUD_MATCH_META', match: matchData });
          }
          if (m.status === 'finished') {
            postToGame({ type: 'GD_CLOUD_MATCH_END', match: matchData });
          }
        },
        (err) => {
          console.warn('Match doc listener error:', err);
        },
      );

      const playersRef = query(collection(db, 'matches', matchId, 'players'), limit(2));
      unsubMatchPlayers = onSnapshot(
        playersRef,
        (snap) => {
          const players: Record<string, any> = {};
          snap.docs.forEach((d) => {
            const p = d.data() as Record<string, any>;
            players[d.id] = {
              uid: p.uid,
              nick: p.nick,
              x: Number(p.x) || 0,
              y: Number(p.y) || 0,
              mode: Number(p.mode) || 0,
              gravDir: p.gravDir === -1 ? -1 : 1,
              pct: Number(p.pct) || 0,
              dead: !!p.dead,
              finished: !!p.finished,
              finishTime: Number(p.finishTime) || 0,
              color: String(p.color || '#fb923c'),
            };
          });
          postToGame({
            type: 'GD_CLOUD_MATCH_PLAYERS',
            matchId,
            players,
          });
        },
        (err) => {
          console.warn('Match players listener error:', err);
        },
      );
    };

    const watchOutgoingInvite = (inviteId: string) => {
      if (unsubOutgoingWatch) {
        unsubOutgoingWatch();
        unsubOutgoingWatch = null;
      }
      unsubOutgoingWatch = onSnapshot(
        doc(db, 'invites', inviteId),
        (snap) => {
          if (!snap.exists()) return;
          const inv = snap.data() as Record<string, any>;
          if (inv.status === 'accepted' && inv.matchId) {
            postToGame({
              type: 'GD_CLOUD_TOAST',
              text: `⚔ ${inv.toNick}님이 대결을 수락했습니다! 바로 시작합니다!`,
            });
            if (unsubOutgoingWatch) {
              unsubOutgoingWatch();
              unsubOutgoingWatch = null;
            }
            enterMatch(String(inv.matchId));
          } else if (inv.status === 'declined') {
            postToGame({
              type: 'GD_CLOUD_TOAST',
              text: `${inv.toNick}님이 초대를 거절했습니다.`,
            });
            if (unsubOutgoingWatch) {
              unsubOutgoingWatch();
              unsubOutgoingWatch = null;
            }
          } else if (inv.status === 'cancelled') {
            if (unsubOutgoingWatch) {
              unsubOutgoingWatch();
              unsubOutgoingWatch = null;
            }
          }
        },
        (err) => {
          console.warn('Outgoing invite watch error:', err);
        },
      );
    };

    const startUserRealtime = (user: User) => {
      stopUserRealtime();
      if (!user.emailVerified) return;

      // Publish online presence immediately + keep alive every 25s
      void writePresence(user, true);
      heartbeatTimer = window.setInterval(() => {
        if (latestUserRef.current && latestUserRef.current.emailVerified) {
          void writePresence(latestUserRef.current, true);
        }
      }, 25_000);
      presenceFilterTimer = window.setInterval(emitFilteredOnline, 20_000);

      // Online players list
      const presenceQuery = query(
        collection(db, 'presence'),
        where('isOnline', '==', true),
        limit(30),
      );
      unsubPresenceList = onSnapshot(
        presenceQuery,
        (snap) => {
          rawOnlineDocs = snap.docs.map((d) => {
            const p = d.data() as Record<string, any>;
            return {
              uid: p.uid || d.id,
              nick: p.nick || '플레이어',
              status: p.status || 'lobby',
              levelTitle: p.levelTitle || '',
              color: p.color || '#7dff00',
              isOnline: !!p.isOnline,
              lastSeenAtMs: p.lastSeenAt?.toMillis?.() || Date.now(),
            };
          });
          emitFilteredOnline();
        },
        (err) => {
          console.warn('Presence list error:', err);
        },
      );

      // Incoming pending invites
      const incomingQuery = query(
        collection(db, 'invites'),
        where('toUid', '==', user.uid),
        where('status', '==', 'pending'),
        limit(10),
      );
      unsubIncomingInvites = onSnapshot(
        incomingQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => {
              const inv = d.data() as Record<string, any>;
              return {
                id: d.id,
                fromUid: inv.fromUid,
                fromNick: inv.fromNick,
                toUid: inv.toUid,
                toNick: inv.toNick,
                levelId: inv.levelId,
                levelTitle: inv.levelTitle,
                status: inv.status,
                createdAtMs: inv.createdAt?.toMillis?.() || 0,
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          latestIncomingInvitesRef.current = list;
          postToGame({ type: 'GD_CLOUD_INCOMING_INVITES', invites: list });
        },
        (err) => {
          console.warn('Incoming invites listener error:', err);
        },
      );

      // Outgoing pending invites (for sender banner + watching accepts)
      const outgoingQuery = query(
        collection(db, 'invites'),
        where('fromUid', '==', user.uid),
        where('status', '==', 'pending'),
        limit(5),
      );
      unsubOutgoingInvites = onSnapshot(
        outgoingQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => {
              const inv = d.data() as Record<string, any>;
              return {
                id: d.id,
                fromUid: inv.fromUid,
                fromNick: inv.fromNick,
                toUid: inv.toUid,
                toNick: inv.toNick,
                levelId: inv.levelId,
                levelTitle: inv.levelTitle,
                status: inv.status,
                createdAtMs: inv.createdAt?.toMillis?.() || 0,
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          postToGame({ type: 'GD_CLOUD_OUTGOING_INVITES', invites: list });
          if (list.length > 0 && !unsubOutgoingWatch) {
            watchOutgoingInvite(list[0].id);
          }
        },
        (err) => {
          console.warn('Outgoing invites listener error:', err);
        },
      );
    };

    const handleBeforeUnload = () => {
      const user = latestUserRef.current;
      if (user && user.emailVerified) {
        void writePresence(user, false);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);

    // 1. Auth state sync
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      latestUserRef.current = user;
      postToGame({ type: 'GD_CLOUD_AUTH', user: serializeAuthUser(user) });
      if (user && user.emailVerified) {
        startUserRealtime(user);
      } else {
        stopUserRealtime();
      }
    });

    // 2. Public Community Levels real-time listener (visible to friends instantly!)
    const levelsPath = 'communityLevels';
    const levelsQuery = query(
      collection(db, levelsPath),
      where('isPublic', '==', true),
      limit(50),
    );
    const unsubLevels = onSnapshot(
      levelsQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const data = d.data() as Record<string, any>;
            return {
              id: d.id,
              title: data.title,
              author: data.author,
              authorUid: data.authorUid,
              theme: data.theme,
              beat: data.beat,
              length: data.length,
              desc: data.desc || '',
              objects: Array.isArray(data.objects) ? data.objects : [],
              likes: Number(data.likes) || 0,
              plays: Number(data.plays) || 0,
              clears: Number(data.clears) || 0,
              isCloud: true,
              createdAtMs: data.createdAt?.toMillis?.() || 0,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        latestLevelsRef.current = list;
        postToGame({ type: 'GD_CLOUD_LEVELS', levels: list });
      },
      (err) => {
        console.warn('Community levels sync error:', err);
        try {
          handleFirestoreError(err, OperationType.LIST, levelsPath);
        } catch {
          postToGame({
            type: 'GD_CLOUD_TOAST',
            text: '클라우드 맵 목록을 불러오지 못했습니다.',
          });
        }
      },
    );

    // 3. Public Ghost Duels real-time listener
    const duelsPath = 'duels';
    const duelsQuery = query(
      collection(db, duelsPath),
      where('isPublic', '==', true),
      limit(30),
    );
    const unsubDuels = onSnapshot(
      duelsQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const data = d.data() as Record<string, any>;
            const rawPts = Array.isArray(data.pts) ? data.pts : [];
            const pts = rawPts.map((p: any) =>
              Array.isArray(p)
                ? p
                : [Number(p?.x) || 0, Number(p?.y) || 0, Number(p?.m) || 0, p?.g === -1 ? -1 : 1],
            );
            return {
              id: d.id,
              levelId: data.levelId,
              levelTitle: data.levelTitle,
              nick: data.authorNick,
              authorUid: data.authorUid,
              pct: Number(data.pct) || 0,
              time: Number(data.time) || 0,
              pts,
              updatedAtMs: data.updatedAt?.toMillis?.() || 0,
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        latestDuelsRef.current = list;
        postToGame({ type: 'GD_CLOUD_DUELS', duels: list });
      },
      (err) => {
        console.warn('Public duels sync error:', err);
        try {
          handleFirestoreError(err, OperationType.LIST, duelsPath);
        } catch {
          // keep game usable offline
        }
      },
    );

    // Helper: ensure signed in with Google before cloud mutations
    const requireSignedInUser = async (): Promise<User | null> => {
      if (latestUserRef.current && latestUserRef.current.emailVerified) {
        return latestUserRef.current;
      }
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        latestUserRef.current = cred.user;
        postToGame({
          type: 'GD_CLOUD_AUTH',
          user: serializeAuthUser(cred.user),
        });
        return cred.user;
      } catch (err) {
        postToGame({
          type: 'GD_CLOUD_TOAST',
          text: 'Google 로그인을 완료해야 클라우드에 저장됩니다.',
        });
        console.warn('Google sign-in failed:', err);
        return null;
      }
    };

    // 4. Message bridge from iframe
    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'GD_CLOUD_READY') {
        postToGame({
          type: 'GD_CLOUD_AUTH',
          user: serializeAuthUser(latestUserRef.current),
        });
        postToGame({ type: 'GD_CLOUD_LEVELS', levels: latestLevelsRef.current });
        postToGame({ type: 'GD_CLOUD_DUELS', duels: latestDuelsRef.current });
        postToGame({ type: 'GD_CLOUD_ONLINE_LIST', players: latestOnlineRef.current });
        postToGame({
          type: 'GD_CLOUD_INCOMING_INVITES',
          invites: latestIncomingInvitesRef.current,
        });
        return;
      }

      if (msg.type === 'GD_CLOUD_PRESENCE_STATUS') {
        const nextNick = String(msg.nick || '').trim().slice(0, 20);
        const nextStatus: 'lobby' | 'playing' | 'duel' =
          msg.status === 'playing' || msg.status === 'duel' ? msg.status : 'lobby';
        const nextLevelTitle = String(msg.levelTitle || '').trim().slice(0, 32);
        const nextColor = String(msg.color || '#7dff00').trim().slice(0, 16) || '#7dff00';
        const prev = presenceMetaRef.current;
        const changed =
          (nextNick && nextNick !== prev.nick) ||
          nextStatus !== prev.status ||
          nextLevelTitle !== prev.levelTitle ||
          nextColor !== prev.color;
        presenceMetaRef.current = {
          nick: nextNick || prev.nick,
          status: nextStatus,
          levelTitle: nextLevelTitle,
          color: nextColor,
        };
        if (changed && latestUserRef.current && latestUserRef.current.emailVerified) {
          void writePresence(latestUserRef.current, true);
        }
        return;
      }

      if (msg.type === 'GD_CLOUD_SIGNIN') {
        const user = await requireSignedInUser();
        if (user) {
          postToGame({
            type: 'GD_CLOUD_TOAST',
            text: `클라우드 연결됨: ${user.displayName || 'Google 계정'}`,
          });
        }
        return;
      }

      if (msg.type === 'GD_CLOUD_SIGNOUT') {
        if (latestUserRef.current) {
          await writePresence(latestUserRef.current, false).catch(() => {});
        }
        stopUserRealtime();
        await signOut(auth).catch(() => {});
        postToGame({ type: 'GD_CLOUD_TOAST', text: '클라우드 로그인 해제됨' });
        return;
      }

      if (msg.type === 'GD_CLOUD_INVITE_SEND') {
        const user = await requireSignedInUser();
        if (!user) return;
        const toUid = safeId(msg.toUid, '');
        if (!toUid || toUid === user.uid) {
          postToGame({ type: 'GD_CLOUD_TOAST', text: '본인에게는 초대할 수 없습니다.' });
          return;
        }
        const inviteId = safeId(`inv_${Date.now()}_${user.uid.slice(0, 6)}`, `inv_${Date.now()}`);
        const fromNick =
          String(presenceMetaRef.current.nick || user.displayName || '플레이어')
            .trim()
            .slice(0, 20) || '플레이어';
        const toNick = String(msg.toNick || '플레이어').trim().slice(0, 20) || '플레이어';
        const levelId = safeId(msg.levelId, 'off-1');
        const levelTitle = String(msg.levelTitle || 'Stage').trim().slice(0, 32) || 'Stage';
        try {
          await setDoc(doc(db, 'invites', inviteId), {
            fromUid: user.uid,
            fromNick,
            toUid,
            toNick,
            levelId,
            levelTitle,
            status: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          watchOutgoingInvite(inviteId);
          postToGame({
            type: 'GD_CLOUD_TOAST',
            text: `📨 ${toNick}님에게 [${levelTitle}] 대결 초대를 보냈습니다!`,
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.CREATE, `invites/${inviteId}`);
          } catch {
            postToGame({
              type: 'GD_CLOUD_TOAST',
              text: '초대 전송 실패. 잠시 후 다시 시도하세요.',
            });
          }
        }
        return;
      }

      if (msg.type === 'GD_CLOUD_INVITE_ACCEPT') {
        const user = await requireSignedInUser();
        if (!user) return;
        const inviteId = safeId(msg.inviteId, '');
        if (!inviteId) return;
        try {
          const inviteRef = doc(db, 'invites', inviteId);
          const snap = await getDoc(inviteRef);
          if (!snap.exists()) {
            postToGame({ type: 'GD_CLOUD_TOAST', text: '이미 사라진 초대입니다.' });
            return;
          }
          const inv = snap.data() as Record<string, any>;
          if (inv.status !== 'pending' || inv.toUid !== user.uid) {
            postToGame({ type: 'GD_CLOUD_TOAST', text: '이미 처리된 초대입니다.' });
            return;
          }
          const matchId = safeId(`match_${Date.now()}_${user.uid.slice(0, 6)}`, `match_${Date.now()}`);
          const matchRef = doc(db, 'matches', matchId);
          const guestNick =
            String(presenceMetaRef.current.nick || inv.toNick || user.displayName || '플레이어')
              .trim()
              .slice(0, 20) || '플레이어';
          const batch = writeBatch(db);
          batch.set(matchRef, {
            levelId: safeId(inv.levelId, 'off-1'),
            levelTitle: String(inv.levelTitle || 'Stage').trim().slice(0, 32) || 'Stage',
            hostUid: safeId(inv.fromUid, ''),
            hostNick: String(inv.fromNick || '플레이어').trim().slice(0, 20) || '플레이어',
            guestUid: user.uid,
            guestNick,
            status: 'countdown',
            startAtMs: Date.now() + 3000,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(inviteRef, {
            status: 'accepted',
            matchId,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          enterMatch(matchId);
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.WRITE, `invites/${inviteId}`);
          } catch {
            postToGame({
              type: 'GD_CLOUD_TOAST',
              text: '초대 수락 처리에 실패했습니다.',
            });
          }
        }
        return;
      }

      if (msg.type === 'GD_CLOUD_INVITE_DECLINE') {
        const user = latestUserRef.current;
        if (!user || !user.emailVerified) return;
        const inviteId = safeId(msg.inviteId, '');
        if (!inviteId) return;
        try {
          await updateDoc(doc(db, 'invites', inviteId), {
            status: 'declined',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.warn('Decline invite failed:', err);
        }
        return;
      }

      if (msg.type === 'GD_CLOUD_INVITE_CANCEL') {
        const user = latestUserRef.current;
        if (!user || !user.emailVerified) return;
        const inviteId = safeId(msg.inviteId, '');
        if (!inviteId) return;
        try {
          await updateDoc(doc(db, 'invites', inviteId), {
            status: 'cancelled',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.warn('Cancel invite failed:', err);
        }
        return;
      }

      if (msg.type === 'GD_CLOUD_MATCH_STATE') {
        const user = latestUserRef.current;
        const matchId = activeMatchIdRef.current;
        if (!user || !user.emailVerified || !matchId) return;
        const now = Date.now();
        const force = !!msg.force;
        if (!force && now - lastMatchWriteRef.current < 240) return;
        lastMatchWriteRef.current = now;
        const st = msg.state || {};
        try {
          await setDoc(doc(db, 'matches', matchId, 'players', user.uid), {
            uid: user.uid,
            nick:
              String(st.nick || presenceMetaRef.current.nick || user.displayName || '플레이어')
                .trim()
                .slice(0, 20) || '플레이어',
            x: Math.max(-10, Math.min(1000, Math.round((Number(st.x) || 0) * 10) / 10)),
            y: Math.max(-5, Math.min(20, Math.round((Number(st.y) || 0) * 10) / 10)),
            mode: Math.max(0, Math.min(7, Math.floor(Number(st.mode) || 0))),
            gravDir: st.gravDir === -1 ? -1 : 1,
            pct: Math.max(0, Math.min(100, Math.round((Number(st.pct) || 0) * 10) / 10)),
            dead: !!st.dead,
            finished: !!st.finished,
            finishTime: Math.max(0, Math.min(600, Math.round((Number(st.finishTime) || 0) * 10) / 10)),
            color: String(st.color || presenceMetaRef.current.color || '#7dff00').slice(0, 16),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-critical live frame update
        }
        return;
      }

      if (msg.type === 'GD_CLOUD_MATCH_FINISH') {
        const user = latestUserRef.current;
        const matchId = activeMatchIdRef.current || safeId(msg.matchId, '');
        if (!user || !user.emailVerified || !matchId) return;
        const winnerUid = msg.winnerUid ? safeId(msg.winnerUid, '') : '';
        try {
          const payload: Record<string, unknown> = {
            status: 'finished',
            updatedAt: serverTimestamp(),
          };
          if (winnerUid) payload.winnerUid = winnerUid;
          await updateDoc(doc(db, 'matches', matchId), payload);
        } catch (err) {
          console.warn('Finish match error:', err);
        }
        return;
      }

      if (msg.type === 'GD_CLOUD_MATCH_LEAVE') {
        stopMatchListeners();
        return;
      }

      if (msg.type === 'GD_CLOUD_PUBLISH') {
        const user = await requireSignedInUser();
        if (!user) return;
        const levelId = safeId(msg.level?.id, `lvl-${Date.now()}`);
        const docPath = `communityLevels/${levelId}`;
        try {
          const payload = sanitizeLevelPayload(msg.level, user);
          await setDoc(doc(db, 'communityLevels', levelId), payload);
          postToGame({
            type: 'GD_CLOUD_PUBLISH_OK',
            localId: msg.level?.id,
            cloudId: levelId,
          });
          postToGame({
            type: 'GD_CLOUD_TOAST',
            text: '🌍 클라우드에 게시 완료! 이제 친구 기기에도 바로 보입니다!',
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.CREATE, docPath);
          } catch {
            postToGame({
              type: 'GD_CLOUD_TOAST',
              text: '클라우드 게시 실패 (맵 크기나 로그인 상태를 확인하세요).',
            });
          }
        }
        return;
      }

      if (msg.type === 'GD_CLOUD_UPLOAD_LEGACY') {
        const user = await requireSignedInUser();
        if (!user) return;
        const list = Array.isArray(msg.levels) ? msg.levels.slice(0, 20) : [];
        let okCount = 0;
        const uploadedIds: string[] = [];
        for (const lvl of list) {
          const levelId = safeId(lvl?.id, `lvl-${Date.now()}-${okCount}`);
          try {
            const payload = sanitizeLevelPayload(lvl, user);
            await setDoc(doc(db, 'communityLevels', levelId), payload);
            uploadedIds.push(String(lvl?.id || levelId));
            okCount += 1;
          } catch (err) {
            console.warn('Legacy upload failed for', levelId, err);
          }
        }
        postToGame({ type: 'GD_CLOUD_LEGACY_DONE', uploadedIds });
        postToGame({
          type: 'GD_CLOUD_TOAST',
          text:
            okCount > 0
              ? `기존 맵 ${okCount}개를 클라우드에 올렸습니다! 친구 기기에도 표시됩니다!`
              : '올릴 수 있는 기존 맵이 없거나 실패했습니다.',
        });
        return;
      }

      if (msg.type === 'GD_CLOUD_DELETE') {
        const user = await requireSignedInUser();
        if (!user) return;
        const levelId = safeId(msg.levelId, '');
        if (!levelId) return;
        try {
          await deleteDoc(doc(db, 'communityLevels', levelId));
          postToGame({ type: 'GD_CLOUD_TOAST', text: '클라우드 맵 삭제됨' });
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.DELETE,
              `communityLevels/${levelId}`,
            );
          } catch {
            postToGame({
              type: 'GD_CLOUD_TOAST',
              text: '본인이 만든 맵만 삭제할 수 있습니다.',
            });
          }
        }
        return;
      }

      if (msg.type === 'GD_CLOUD_LIKE') {
        const user = await requireSignedInUser();
        if (!user) return;
        const levelId = safeId(msg.levelId, '');
        if (!levelId) return;
        const likeRef = doc(db, 'communityLevels', levelId, 'likes', user.uid);
        const levelRef = doc(db, 'communityLevels', levelId);
        try {
          const existingLike = await getDoc(likeRef);
          const batch = writeBatch(db);
          if (existingLike.exists()) {
            batch.delete(likeRef);
            batch.update(levelRef, {
              likes: increment(-1),
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(likeRef, {
              userId: user.uid,
              createdAt: serverTimestamp(),
            });
            batch.update(levelRef, {
              likes: increment(1),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              OperationType.UPDATE,
              `communityLevels/${levelId}/likes/${user.uid}`,
            );
          } catch {
            postToGame({
              type: 'GD_CLOUD_TOAST',
              text: '좋아요 반영 실패',
            });
          }
        }
        return;
      }

      if (msg.type === 'GD_CLOUD_COUNTER') {
        const user = latestUserRef.current;
        if (!user || !user.emailVerified) return;
        const levelId = safeId(msg.levelId, '');
        const field = msg.field === 'clears' ? 'clears' : 'plays';
        if (!levelId) return;
        try {
          await updateDoc(doc(db, 'communityLevels', levelId), {
            [field]: increment(1),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-critical counter update
        }
        return;
      }

      if (msg.type === 'GD_CLOUD_DUEL_SAVE') {
        const user = await requireSignedInUser();
        if (!user) return;
        const d = msg.duel;
        const levelId = safeId(d?.levelId, 'off-1');
        const duelId = safeId(`${levelId}_${user.uid.slice(0, 12)}`, `duel-${Date.now()}`);
        const rawPts = Array.isArray(d?.pts) ? d.pts : [];
        if (rawPts.length < 2) {
          postToGame({
            type: 'GD_CLOUD_TOAST',
            text: '먼저 해당 스테이지를 플레이해 기록을 만드세요!',
          });
          return;
        }
        const pts = rawPts.slice(0, 360).map((p: any) => ({
          x: Math.round((Number(p?.[0] ?? p?.x) || 0) * 10) / 10,
          y: Math.round((Number(p?.[1] ?? p?.y) || 0) * 10) / 10,
          m: Math.max(0, Math.min(7, Math.floor(Number(p?.[2] ?? p?.m) || 0))),
          g: (p?.[3] ?? p?.g) === -1 ? -1 : 1,
        }));
        try {
          await setDoc(doc(db, 'duels', duelId), {
            levelId,
            levelTitle: String(d?.levelTitle || 'Stage').slice(0, 32),
            authorNick: String(d?.nick || user.displayName || '플레이어').slice(0, 20),
            authorUid: user.uid,
            pct: Math.max(0, Math.min(100, Math.round(Number(d?.pct) || 0))),
            time: Math.max(0, Math.min(600, Math.round((Number(d?.time) || 0) * 10) / 10)),
            pts,
            isPublic: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          postToGame({
            type: 'GD_CLOUD_TOAST',
            text: '⚔ 내 고스트 도전장을 클라우드에 공개했습니다! 친구가 바로 대결할 수 있어요!',
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.WRITE, `duels/${duelId}`);
          } catch {
            postToGame({
              type: 'GD_CLOUD_TOAST',
              text: '도전장 클라우드 등록 실패',
            });
          }
        }
        return;
      }

      if (msg.type === 'GD_COPY_SHARE_LINK') {
        try {
          const url = new URL(window.location.href);
          url.search = '';
          if (msg.daily) {
            url.searchParams.set('daily', '1');
          } else if (msg.levelId) {
            url.searchParams.set('stage', String(msg.levelId).slice(0, 64));
          }
          if (msg.fromNick) {
            url.searchParams.set('from', String(msg.fromNick).slice(0, 20));
          }
          if (msg.target && Number(msg.target) > 0) {
            url.searchParams.set('target', String(Math.min(100, Math.round(Number(msg.target)))));
          }
          const shareUrl = url.toString();
          await navigator.clipboard.writeText(shareUrl);
          postToGame({
            type: 'GD_CLOUD_TOAST',
            text: String(msg.toastText || '🔗 친구 초대 링크 복사 완료! 단톡방·디스코드에 공유하세요!'),
          });
        } catch {
          postToGame({
            type: 'GD_CLOUD_TOAST',
            text: '링크 복사 실패 — 브라우저 권한을 확인하세요.',
          });
        }
      }
    };

    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
      stopUserRealtime();
      unsubAuth();
      unsubLevels();
      unsubDuels();
    };
  }, []);

  const iframeSrc = `./geometry-dash-2.2.html${
    typeof window !== 'undefined' ? window.location.search : ''
  }`;

  return (
    <iframe
      ref={iframeRef}
      src={iframeSrc}
      title="Geometry Dash 2.2"
      className="fixed inset-0 w-full h-dvh border-0 block bg-[#070d1f]"
      allow="clipboard-write"
    />
  );
}
