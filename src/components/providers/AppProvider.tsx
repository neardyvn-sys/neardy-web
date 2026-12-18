"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { AuthUser, MatchItem, NearbyFilters, NearbyUser, PermissionState } from "@/lib/types";
import { initialsFromName } from "@/lib/types";
import { haversineKm } from "@/lib/geo";
import {
  FALLBACK_LOCATION,
  loadLocationSharing,
  saveLocationSharing,
} from "@/lib/locationPrefs";
import {
  authApi,
  clearTokens,
  feedApi,
  getAccessToken,
  getRefreshToken,
  likesApi,
  meApi,
  nearbyApi,
  refreshAccess,
  setTokens,
  wsUrl,
  type ForgotPasswordResult,
  type MeProfile,
  type RegisterPendingResult,
} from "@/lib/api";

/** Only re-query nearby when GPS moves enough — avoids list flicker on tiny fixes. */
const NEARBY_MOVE_REFRESH_KM = 0.3;

type ChatWsPayload = Record<string, unknown>;
type ChatWsListener = (msg: ChatWsPayload) => void;

interface AppContextValue {
  user: AuthUser | null;
  ready: boolean;
  users: NearbyUser[];
  matches: MatchItem[];
  permissionState: PermissionState;
  locationSharing: boolean;
  locationBusy: boolean;
  setLocationSharing: (on: boolean) => Promise<void>;
  requestLocation: () => Promise<void>;
  friends: Set<string>;
  chatWsReady: boolean;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  sendChatWs: (payload: ChatWsPayload) => boolean;
  subscribeChatWs: (listener: ChatWsListener) => () => void;
  refreshNearby: (filters?: NearbyFilters) => Promise<void>;
  refreshMatches: () => Promise<void>;
  refreshUser: () => Promise<void>;
  loginWithPassword: (email: string, password: string) => Promise<void>;
  registerWithPassword: (
    email: string,
    password: string,
    displayName: string,
  ) => Promise<RegisterPendingResult>;
  verifyEmail: (email: string, code: string) => Promise<void>;
  resendOtp: (email: string) => Promise<{ ok: boolean; message: string }>;
  forgotPassword: (email: string) => Promise<ForgotPasswordResult>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<{ ok: boolean; message: string }>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
  toggleFriend: (id: string) => Promise<{ conversationId?: string; matched: boolean }>;
  passUser: (id: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function profileToAuth(p: MeProfile): AuthUser {
  const primary = p.photos?.find((x) => x.is_primary)?.url || p.photos?.[0]?.url || null;
  return {
    id: p.id,
    name: p.display_name,
    email: p.email,
    avatar: initialsFromName(p.display_name),
    bio: p.bio || undefined,
    primaryPhoto: primary,
    coverUrl: p.cover_url || null,
    onboardingCompleted: p.onboarding_completed,
  };
}

async function ensureOnboarded(profile: MeProfile) {
  if (profile.onboarding_completed && profile.birth_date && profile.gender) return profile;
  return meApi.patch({
    birth_date: profile.birth_date || "1998-01-01",
    gender: profile.gender || "nonbinary",
    looking_for:
      profile.looking_for?.length > 0 ? profile.looking_for : ["woman", "man", "nonbinary"],
    onboarding_completed: true,
    bio: profile.bio || "Xin chào, mình mới tham gia Neardy!",
  });
}

function previewFromWsMessage(m: {
  type?: string;
  body?: string | null;
  deleted_at?: string | null;
  recalled?: boolean;
}) {
  if (m.recalled || m.deleted_at) return "Tin nhắn đã được thu hồi";
  switch (m.type) {
    case "image":
      return "📷 Ảnh";
    case "video":
      return "🎬 Video";
    case "emoji":
      return m.body || "Emoji";
    default:
      return m.body || "Tin nhắn mới";
  }
}

function mapMatches(
  data: Awaited<ReturnType<typeof likesApi.matches>>,
): MatchItem[] {
  return data.matches.map((m) => ({
    matchId: m.match_id,
    conversationId: m.conversation_id,
    userId: m.user_id,
    displayName: m.display_name,
    primaryPhoto: m.primary_photo,
    lastMessage: m.last_message || undefined,
    lastMessageAt: m.last_message_at || undefined,
    unread: m.unread_count || 0,
    online: m.online === true,
    isFriend: m.is_friend ?? true,
  }));
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);
  const [users, setUsers] = useState<NearbyUser[]>([]);
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [permissionState, setPermissionState] = useState<PermissionState>("loading");
  const [locationSharing, setLocationSharingState] = useState(true);
  const [locationBusy, setLocationBusy] = useState(false);
  const lastLocRef = useRef<{ lat: number; lng: number } | null>(null);
  const [friends, setFriends] = useState<Set<string>>(new Set());
  const [chatWsReady, setChatWsReady] = useState(false);
  const [activeConversationId, setActiveConversationIdState] = useState<string | null>(null);
  const router = useRouter();

  const wsRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef(new Set<ChatWsListener>());
  const userIdRef = useRef<string | null>(null);
  const activeConvRef = useRef<string | null>(null);
  const refreshMatchesRef = useRef<() => Promise<void>>(async () => {});

  userIdRef.current = user?.id ?? null;
  activeConvRef.current = activeConversationId;

  const setActiveConversationId = useCallback((id: string | null) => {
    activeConvRef.current = id;
    setActiveConversationIdState(id);
    if (id) {
      setMatches((prev) =>
        prev.map((m) => (m.conversationId === id ? { ...m, unread: 0 } : m)),
      );
    }
  }, []);

  const refreshMatches = useCallback(async () => {
    const data = await likesApi.matches();
    const items = mapMatches(data);
    setMatches(items);
    setFriends(new Set(items.filter((m) => m.isFriend !== false).map((m) => m.userId)));
  }, []);

  refreshMatchesRef.current = refreshMatches;

  const refreshNearby = useCallback(async (filters?: NearbyFilters) => {
    try {
      const data = await nearbyApi.list(
        filters
          ? {
              min_age: filters.minAge,
              max_age: filters.maxAge,
              max_distance_km: filters.maxDistanceKm,
              gender: filters.genders?.length ? filters.genders.join(",") : undefined,
            }
          : undefined,
      );
      setUsers(
        data.users.map((u) => ({
          id: u.id,
          name: u.display_name,
          avatar: initialsFromName(u.display_name),
          status: u.bio || "Đang ở gần bạn",
          distanceKm: u.distance_km,
          online: u.online === true,
          bio: u.bio || "",
          age: u.age ?? undefined,
          gender: u.gender,
          photoUrl: u.primary_photo,
        })),
      );
    } catch (e) {
      setUsers([]);
      console.warn("nearby", e);
    }
  }, []);

  useEffect(() => {
    setLocationSharingState(loadLocationSharing());
  }, []);

  const applyLoc = useCallback(
    async (lat: number, lng: number, opts?: { forceNearbyRefresh?: boolean }) => {
      const prev = lastLocRef.current;
      const movedEnough =
        !prev || haversineKm(prev.lat, prev.lng, lat, lng) >= NEARBY_MOVE_REFRESH_KM;
      await meApi.setLocation(lat, lng);
      lastLocRef.current = { lat, lng };
      if (opts?.forceNearbyRefresh || movedEnough) {
        await refreshNearby();
      }
      await refreshMatches();
    },
    [refreshMatches, refreshNearby],
  );

  const syncLocation = useCallback(
    async (sharingOverride?: boolean, highAccuracy = false) => {
      const sharing = sharingOverride ?? loadLocationSharing();

      if (!sharing) {
        try {
          if (typeof navigator !== "undefined" && navigator.permissions?.query) {
            const status = await navigator.permissions.query({ name: "geolocation" });
            setPermissionState(status.state === "granted" ? "granted" : "denied");
          } else {
            setPermissionState((prev) => (prev === "loading" ? "denied" : prev));
          }
        } catch {
          setPermissionState((prev) => (prev === "loading" ? "denied" : prev));
        }
        await applyLoc(FALLBACK_LOCATION.lat, FALLBACK_LOCATION.lng, { forceNearbyRefresh: true });
        return;
      }
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setPermissionState("denied");
        // Keep last known DB location for nearby — don't jump to Hanoi fallback.
        if (!lastLocRef.current) {
          await applyLoc(FALLBACK_LOCATION.lat, FALLBACK_LOCATION.lng, { forceNearbyRefresh: true });
        }
        return;
      }
      await new Promise<void>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            setPermissionState("granted");
            try {
              await applyLoc(pos.coords.latitude, pos.coords.longitude);
            } catch (err) {
              console.warn(err);
            }
            resolve();
          },
          async (err) => {
            const denied = err?.code === 1; // PERMISSION_DENIED
            if (denied) setPermissionState("denied");
            try {
              // Timeout / unavailable: keep previous location so nearby list doesn't
              // suddenly switch to FALLBACK (Hanoi) then jump again on reload.
              if (!lastLocRef.current && denied) {
                await applyLoc(FALLBACK_LOCATION.lat, FALLBACK_LOCATION.lng, {
                  forceNearbyRefresh: true,
                });
              } else if (!lastLocRef.current) {
                // First session, geo timed out — one longer retry before giving up.
                await new Promise<void>((resolveRetry) => {
                  navigator.geolocation.getCurrentPosition(
                    async (pos) => {
                      setPermissionState("granted");
                      try {
                        await applyLoc(pos.coords.latitude, pos.coords.longitude, {
                          forceNearbyRefresh: true,
                        });
                      } catch (e) {
                        console.warn(e);
                      }
                      resolveRetry();
                    },
                    async () => {
                      setPermissionState("denied");
                      try {
                        await applyLoc(FALLBACK_LOCATION.lat, FALLBACK_LOCATION.lng, {
                          forceNearbyRefresh: true,
                        });
                      } catch (e) {
                        console.warn(e);
                      }
                      resolveRetry();
                    },
                    { enableHighAccuracy: false, timeout: 10000, maximumAge: 60_000 },
                  );
                });
              }
            } catch (e) {
              console.warn(e);
            }
            resolve();
          },
          highAccuracy
            ? { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
            : { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
        );
      });
    },
    [applyLoc],
  );

  const startSessionLocation = useCallback(
    (profile: MeProfile) => {
      if (profile.location) {
        lastLocRef.current = {
          lat: profile.location.lat,
          lng: profile.location.lng,
        };
        void refreshNearby();
        void refreshMatches();
      }
      void syncLocation();
    },
    [refreshMatches, refreshNearby, syncLocation],
  );

  const requestLocation = useCallback(async () => {
    setLocationBusy(true);
    try {
      await syncLocation(true, true);
    } finally {
      setLocationBusy(false);
    }
  }, [syncLocation]);

  const setLocationSharing = useCallback(
    async (on: boolean) => {
      saveLocationSharing(on);
      setLocationSharingState(on);
      setLocationBusy(true);
      try {
        // User-initiated toggle: prefer a quicker fix; manual refresh uses high accuracy.
        await syncLocation(on, false);
      } finally {
        setLocationBusy(false);
      }
    },
    [syncLocation],
  );

  const applyInboxEvent = useCallback((msg: ChatWsPayload) => {
    const type = String(msg.type || "");
    if (type === "message.new") {
      const m = (msg.message as Record<string, unknown>) || msg;
      const conversationId = String(m.conversation_id || "");
      if (!conversationId) return;
      const senderId = String(m.sender_id || "");
      const fromMe = senderId === userIdRef.current;
      const isActive = activeConvRef.current === conversationId;
      const preview = previewFromWsMessage({
        type: String(m.type || "text"),
        body: (m.body as string) || null,
      });
      const createdAt = String(m.created_at || new Date().toISOString());

      setMatches((prev) => {
        const idx = prev.findIndex((x) => x.conversationId === conversationId);
        if (idx < 0) {
          void refreshMatchesRef.current();
          return prev;
        }
        const next = [...prev];
        const item = { ...next[idx] };
        item.lastMessage = preview;
        item.lastMessageAt = createdAt;
        if (!fromMe && !isActive) {
          item.unread = (item.unread || 0) + 1;
        } else if (isActive) {
          item.unread = 0;
        }
        next.splice(idx, 1);
        next.unshift(item);
        return next;
      });
      return;
    }

    if (type === "message.read") {
      const conversationId = String(msg.conversation_id || "");
      const readerId = String(msg.user_id || "");
      if (!conversationId || readerId !== userIdRef.current) return;
      setMatches((prev) =>
        prev.map((m) => (m.conversationId === conversationId ? { ...m, unread: 0 } : m)),
      );
      return;
    }

    if (type === "presence.update") {
      const updateUserId = String(msg.user_id || "");
      const isOnline = Boolean(msg.online);
      const lastSeenAt = (msg.last_seen_at as string) || (isOnline ? null : new Date().toISOString());
      if (updateUserId) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === updateUserId
              ? { ...u, online: isOnline, lastSeenAt: isOnline ? null : (lastSeenAt || u.lastSeenAt) }
              : u,
          ),
        );
        setMatches((prev) =>
          prev.map((m) => (m.userId === updateUserId ? { ...m, online: isOnline } : m)),
        );
      }
      return;
    }

    if (type === "message.recalled" || type === "message.hidden") {
      void refreshMatchesRef.current();
    }
  }, []);

  const sendChatWs = useCallback((payload: ChatWsPayload) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(payload));
    return true;
  }, []);

  const subscribeChatWs = useCallback((listener: ChatWsListener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  // Proactively refresh access token every 10 minutes to stay fresh
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(async () => {
      if (getRefreshToken()) {
        try {
          await refreshAccess();
        } catch (e) {
          console.warn("Silent token refresh failed", e);
        }
      }
    }, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [user]);

  useEffect(() => {
    if (!user) {
      setChatWsReady(false);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.onerror = null;
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    let closed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = async () => {
      if (closed) return;
      let token = getAccessToken();
      if (!token && getRefreshToken()) {
        token = await refreshAccess();
      }
      if (!token || closed) return;

      const ws = new WebSocket(wsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        if (closed) return;
        setChatWsReady(true);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as ChatWsPayload;
          applyInboxEvent(msg);
          listenersRef.current.forEach((fn) => fn(msg));
        } catch {
          // ignore malformed
        }
      };

      ws.onclose = () => {
        setChatWsReady(false);
        wsRef.current = null;
        if (!closed && getAccessToken()) {
          reconnectTimer = setTimeout(async () => {
            if (getRefreshToken()) {
              await refreshAccess();
            }
            void connect();
          }, 2000);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    void connect();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      setChatWsReady(false);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.onerror = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [user?.id, applyInboxEvent]);

  const bootstrapSession = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setReady(true);
      return;
    }
    try {
      let profile = await meApi.get();
      profile = await ensureOnboarded(profile);
      setUser(profileToAuth(profile));
      startSessionLocation(profile);
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setReady(true);
    }
  }, [startSessionLocation]);

  useEffect(() => {
    void bootstrapSession();
  }, [bootstrapSession]);

  const loginWithPassword = useCallback(
    async (email: string, password: string) => {
      const tokens = await authApi.login({ email, password });
      setTokens(tokens.access_token, tokens.refresh_token);
      let profile = await meApi.get();
      profile = await ensureOnboarded(profile);
      setUser(profileToAuth(profile));
      setReady(true);
      router.push("/nearby");
      startSessionLocation(profile);
    },
    [router, startSessionLocation],
  );

  const registerWithPassword = useCallback(
    async (email: string, password: string, displayName: string) => {
      return await authApi.register({ email, password, display_name: displayName });
    },
    [],
  );

  const verifyEmail = useCallback(
    async (email: string, code: string) => {
      const tokens = await authApi.verifyEmail({ email, code });
      setTokens(tokens.access_token, tokens.refresh_token);
      let profile = await meApi.get();
      profile = await ensureOnboarded(profile);
      setUser(profileToAuth(profile));
      setReady(true);
      router.push("/nearby");
      startSessionLocation(profile);
    },
    [router, startSessionLocation],
  );

  const resendOtp = useCallback(async (email: string) => {
    return await authApi.resendOtp({ email });
  }, []);

  const forgotPassword = useCallback(async (email: string) => {
    return await authApi.forgotPassword({ email });
  }, []);

  const resetPassword = useCallback(async (email: string, code: string, newPassword: string) => {
    return await authApi.resetPassword({ email, code, new_password: newPassword });
  }, []);

  const loginWithGoogle = useCallback(
    async (idToken: string) => {
      const tokens = await authApi.google({ id_token: idToken });
      setTokens(tokens.access_token, tokens.refresh_token);
      let profile = await meApi.get();
      profile = await ensureOnboarded(profile);
      setUser(profileToAuth(profile));
      setReady(true);
      router.push("/nearby");
      startSessionLocation(profile);
    },
    [router, startSessionLocation],
  );

  const logout = useCallback(async () => {
    await authApi.logout();
    lastLocRef.current = null;
    setUser(null);
    setUsers([]);
    setMatches([]);
    setFriends(new Set());
    setActiveConversationId(null);
    router.push("/");
  }, [router, setActiveConversationId]);

  const toggleFriend = useCallback(
    async (id: string) => {
      if (friends.has(id)) {
        return { matched: true, conversationId: matches.find((m) => m.userId === id)?.conversationId };
      }
      const res = await likesApi.like(id, "like");
      await refreshMatches();
      return { matched: res.matched, conversationId: res.conversation_id };
    },
    [friends, matches, refreshMatches],
  );

  const passUser = useCallback(async (id: string) => {
    await likesApi.like(id, "pass");
    setUsers((prev) => prev.filter((u) => u.id !== id));
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const profile = await meApi.get();
      setUser(profileToAuth(profile));
    } catch (err) {
      console.warn("refreshUser error", err);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      users,
      matches,
      permissionState,
      locationSharing,
      locationBusy,
      setLocationSharing,
      requestLocation,
      friends,
      chatWsReady,
      activeConversationId,
      setActiveConversationId,
      sendChatWs,
      subscribeChatWs,
      refreshNearby,
      refreshMatches,
      refreshUser,
      loginWithPassword,
      registerWithPassword,
      verifyEmail,
      resendOtp,
      forgotPassword,
      resetPassword,
      loginWithGoogle,
      logout,
      toggleFriend,
      passUser,
    }),
    [
      user,
      ready,
      users,
      matches,
      permissionState,
      locationSharing,
      locationBusy,
      setLocationSharing,
      requestLocation,
      friends,
      chatWsReady,
      activeConversationId,
      setActiveConversationId,
      sendChatWs,
      subscribeChatWs,
      refreshNearby,
      refreshMatches,
      refreshUser,
      loginWithPassword,
      registerWithPassword,
      verifyEmail,
      resendOtp,
      forgotPassword,
      resetPassword,
      loginWithGoogle,
      logout,
      toggleFriend,
      passUser,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

export { feedApi };
