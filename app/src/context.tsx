import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { defaultServer, emptyDay, request, type Language, type Personal } from './data';
import { type Notification, type Place, type User } from './types';
import catalog from './campus.json';
export type Settings = { base: string; user: string; lang: Language; tracking: boolean };
function launchRole() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const profile = params.get('profile');
  if (profile && catalog.users.some(u => u.id === profile)) window.sessionStorage.setItem('refind/role', profile);
  const choice = params.get('role');
  if (choice === 'finder' || choice === 'owner')
    window.sessionStorage.setItem('refind/role', choice === 'finder' ? 'u_can' : 'u_elif');
  return window.sessionStorage.getItem('refind/role');
}
const defaults: Settings = { base: defaultServer(), user: 'u_elif', lang: 'tr', tracking: false };
function useModel() {
  const lostPhotoDraft = useRef<{
    userId: string;
    description: string;
    itemId?: string | null;
    placeId?: string;
    at?: string;
    likely?: string[];
  } | null>(null);
  const [settings, update] = useState(defaults),
    [ready, setReady] = useState(false),
    [day, setDay] = useState<Personal>(emptyDay),
    [places, setPlaces] = useState<Place[]>(catalog.places),
    [placesLang, setPlacesLang] = useState<Language | null>(null),
    [users, setUsers] = useState<User[]>(catalog.users as User[]),
    [notes, setNotes] = useState<Notification[]>([]),
    [revision, setRevision] = useState(0),
    [trackingProblem, setTrackingProblem] = useState(false);
  const personal = useRef(day),
    active = useRef(settings.user);
  active.current = settings.user;
  const lastNote = useRef('');
  useEffect(() => { lastNote.current = ''; setNotes([]); }, [settings.user, settings.base]);
  const t = useCallback((tr: string, en: string) => (settings.lang === 'tr' ? tr : en), [settings.lang]);
  const api = useCallback(
    <T,>(path: string, body?: unknown) =>
      request<T>(settings.base, settings.user, settings.lang, path, body),
    [settings.base, settings.user, settings.lang],
  );
  const place = (id: string | null | undefined) => {
    if (!id) return '—';
    const row = places.find((p) => p.id === id),
      cached = catalog.places.find((p) => p.id === id);
    if (settings.lang === 'tr' && (row?.shortTr || cached?.shortTr))
      return row?.shortTr || cached!.shortTr;
    if (row && placesLang === settings.lang) return row.short || row.name;
    return cached ? (settings.lang === 'tr' ? cached.name : cached.short) : id;
  };
  const saveSettings = (changes: Partial<Settings>) => {
    if (changes.user && Platform.OS === 'web' && typeof window !== 'undefined')
      window.sessionStorage.setItem('refind/role', changes.user);
    update((s) => ({ ...s, ...changes }));
  };
  const saveDay = useCallback(
    async (value: Personal) => {
      const user = settings.user;
      if (active.current !== user) return;
      personal.current = value;
      setDay(value);
      await AsyncStorage.setItem('refind/day/' + user, JSON.stringify(value));
    },
    [settings.user],
  );
  const loadDay = useCallback(async () => {
    const data = await request<Personal>(
      settings.base,
      settings.user,
      'en',
      '/demo/personal/' + settings.user,
    );
    const extraItems = personal.current.items.filter(
      (i) => !data.items.some((seeded) => seeded.id === i.id),
    );
    const extraVisits = personal.current.trail.filter(
      (v) => !data.trail.some((seed) => seed.placeId === v.placeId && seed.note === v.note),
    );
    const extraSignals = personal.current.signals.filter(
      (v) =>
        !data.signals.some(
          (seed) => seed.placeId === v.placeId && seed.kind === v.kind && seed.itemId === v.itemId,
        ),
    );
    const merged = {
      ...data,
      items: [...data.items, ...extraItems],
      trail: [...data.trail, ...extraVisits].sort((a, b) => a.start.localeCompare(b.start)),
      signals: [...data.signals, ...extraSignals].sort((a, b) => a.at.localeCompare(b.at)),
    };
    await saveDay(merged);
    return merged;
  }, [api, saveDay, settings.user]);
  useEffect(() => {
    AsyncStorage.getItem('refind/settings')
      .then((raw) => {
        const s = raw ? JSON.parse(raw) : {};
        update({ ...defaults, ...s, user: launchRole() || s.user || defaults.user });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (ready)
      AsyncStorage.setItem(
        'refind/settings',
        JSON.stringify({ ...settings, user: Platform.OS === 'web' ? defaults.user : settings.user }),
      ).catch(() => {});
  }, [ready, settings]);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    const user = settings.user;
    personal.current = emptyDay;
    setDay(emptyDay);
    AsyncStorage.getItem('refind/day/' + user)
      .then(async (raw) => {
        if (!live) return;
        if (raw) {
          personal.current = JSON.parse(raw);
          setDay(personal.current);
          // Early demo builds stored today's scripted afternoon before those visits had happened.
          if (
            user === 'u_elif' &&
            !personal.current.demoDate &&
            personal.current.items.some((item) => item.id === 'it_airpods') &&
            personal.current.trail.length
          ) {
            await loadDay();
          }
        } else if (user === 'u_elif') {
          const data = await request<Personal>(settings.base, user, 'en', '/demo/personal/' + user);
          if (live) await saveDay(data);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [settings.user, ready, settings.base]);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    api<Place[]>('/places')
      .then((x) => {
        if (live) {
          setPlaces(x);
          setPlacesLang(settings.lang);
        }
      })
      .catch(() => {});
    api<User[]>('/users')
      .then((x) => {
        if (live) setUsers(x);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [api, ready, revision]);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    let polling = false;
    async function poll() {
      if (polling) return;
      polling = true;
      try {
        const all = await api<Notification[]>('/notifications');
        if (!live) return;
        setNotes(all);
        const n = all.find((v) => !v.read);
        if (n && lastNote.current !== n.id) {
          lastNote.current = n.id;
          if (Platform.OS !== 'web')
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      } catch {} finally { polling = false; }
    }
    void poll();
    const timer = setInterval(poll, 2500);
    const foreground = AppState.addEventListener('change', (s) => { if (s === 'active') void poll(); });
    return () => {
      live = false;
      clearInterval(timer);
      foreground.remove();
    };
  }, [ready, api, revision]);
  useEffect(() => {
    if (!ready || !settings.tracking) return;
    let stopped = false,
      watch: Location.LocationSubscription | undefined;
    async function start() {
      setTrackingProblem(false);
      if ((await Location.requestForegroundPermissionsAsync()).status !== 'granted') throw Error();
      const sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 25, timeInterval: 60000 },
        (pos) => {
          if (stopped) return;
          const meters = (p: Place) =>
            Math.hypot((p.lat - pos.coords.latitude) * 111000, (p.lng - pos.coords.longitude) * 88000);
          const near = [...places].sort((a, b) => meters(a) - meters(b))[0];
          if (!near || meters(near) > 180) return;
          const prev = personal.current,
            trail = [...prev.trail],
            when = new Date(pos.timestamp).toISOString(),
            last = trail.at(-1);
          if (last?.placeId === near.id && Math.abs(pos.timestamp - Date.parse(last.end)) < 20 * 60000)
            trail[trail.length - 1] = { ...last, end: when };
          else trail.push({ placeId: near.id, start: when, end: when });
          void saveDay({ ...prev, trail });
        },
      );
      if (stopped) sub.remove();
      else watch = sub;
    }
    start().catch(() => {
      if (!stopped) {
        setTrackingProblem(true);
        saveSettings({ tracking: false });
      }
    });
    return () => {
      stopped = true;
      watch?.remove();
    };
  }, [ready, settings.tracking, places, settings.user]);
  const refresh = () => setRevision((i) => i + 1);
  const user = users.find((u) => u.id === settings.user) || (catalog.users[0] as User);
  const error = t(
    'Sunucuya ulaşılamadı. Profildeki sunucu adresini kontrol edip yeniden deneyin.',
    'Could not reach the server. Check the address in Profile and try again.',
  );
  return {
    lostPhotoDraft,
    settings,
    saveSettings,
    ready,
    day,
    saveDay,
    loadDay,
    places,
    users,
    user,
    place,
    t,
    api,
    notes,
    refresh,
    revision,
    error,
    trackingProblem,
  };
}
const Context = createContext<ReturnType<typeof useModel> | null>(null);
export function Provider({ children }: { children: React.ReactNode }) {
  const value = useModel();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useApp() {
  const value = useContext(Context);
  if (!value) throw Error('Missing context');
  return value;
}
