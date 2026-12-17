import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { supabase } from '../supabase';
import { TRICKS_DATA, type TrickStatus } from './tricks';

interface AuthUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}

export type TrickStatusMap = Record<number, TrickStatus>;

const STORAGE_PREFIX = 'skuffle_trick_statuses_';

const getStorageKey = (userId: string | null): string =>
  `${STORAGE_PREFIX}${userId ?? 'guest'}`;

const readLocalStatuses = (userId: string | null): TrickStatusMap => {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    const sanitized: TrickStatusMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === 'new' || v === 'planned' || v === 'landed') {
        if (v !== 'new') {
          sanitized[Number(k)] = v;
        }
      }
    }
    return sanitized;
  } catch {
    return {};
  }
};

const writeLocalStatuses = (userId: string | null, map: TrickStatusMap) => {
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
};

const parseMetadataStatuses = (user: AuthUser | null): TrickStatusMap => {
  if (!user) return {};
  const raw = user.user_metadata?.trick_statuses;
  if (!raw || typeof raw !== 'object') return {};
  const result: TrickStatusMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v === 'planned' || v === 'landed') {
      result[Number(k)] = v;
    }
  }
  return result;
};

export function useTrickStatuses() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [statusMap, setStatusMap] = useState<TrickStatusMap>(() => readLocalStatuses(null));
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let mounted = true;

    const loadForUser = (nextUser: AuthUser | null) => {
      if (!mounted) return;
      setUser(nextUser);
      if (!nextUser) {
        setStatusMap(readLocalStatuses(null));
        return;
      }
      const local = readLocalStatuses(nextUser.id);
      const remote = parseMetadataStatuses(nextUser);
      const merged: TrickStatusMap = { ...remote, ...local };
      setStatusMap(merged);
      writeLocalStatuses(nextUser.id, merged);
    };

    supabase.auth.getUser().then(({ data }: { data: { user: AuthUser | null } }) => {
      loadForUser(data.user ?? null);
    }).catch(() => {
      // Fallback to guest local storage if Supabase is unavailable
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event: string, session: { user: AuthUser | null } | null) => {
        loadForUser(session?.user ?? null);
      }
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, []);

  const persist = useCallback(
    (nextMap: TrickStatusMap, currentUser: AuthUser | null) => {
      const uid = currentUser?.id ?? null;
      writeLocalStatuses(uid, nextMap);

      if (currentUser) {
        if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
        syncTimerRef.current = setTimeout(() => {
          supabase.auth
            .updateUser({ data: { trick_statuses: nextMap } })
            .catch(() => {
              // Keep local state even if remote sync fails
            });
        }, 500);
      }
    },
    []
  );

  const getStatus = useCallback(
    (trickId: number): TrickStatus => statusMap[trickId] ?? 'new',
    [statusMap]
  );

  const setStatus = useCallback(
    (trickId: number, status: TrickStatus) => {
      setStatusMap((prev) => {
        const next = { ...prev };
        if (status === 'new') {
          delete next[trickId];
        } else {
          next[trickId] = status;
        }
        persist(next, user);
        return next;
      });
    },
    [persist, user]
  );

  const cycleStatus = useCallback(
    (trickId: number) => {
      const current = statusMap[trickId] ?? 'new';
      const next: TrickStatus =
        current === 'new' ? 'planned' : current === 'planned' ? 'landed' : 'new';
      setStatus(trickId, next);
    },
    [statusMap, setStatus]
  );

  const counts = useMemo(() => {
    let landed = 0;
    let planned = 0;
    for (const v of Object.values(statusMap)) {
      if (v === 'landed') landed++;
      else if (v === 'planned') planned++;
    }
    return {
      landed,
      planned,
      new: TRICKS_DATA.length - landed - planned,
    };
  }, [statusMap]);

  return {
    user,
    statusMap,
    getStatus,
    setStatus,
    cycleStatus,
    counts,
  };
}
