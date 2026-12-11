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
import CallOverlay from "@/components/call/CallOverlay";
import { useApp } from "@/components/providers/AppProvider";
import { callsApi, presenceApi, usersApi, webrtcApi, type MeProfile } from "@/lib/api";
import {
  canMediaSignaling,
  tryApplyCallEvent,
  uiPhaseFromState,
  type CallEvent,
  type CallState,
} from "@/lib/callStateMachine";
import {
  classifyMediaError,
  mediaErrorMessage,
  mediaPermissionSteps,
  prefetchMedia,
  type MediaDeviceKind,
  type MediaErrorKind,
} from "@/lib/microphone";
import { MediaCallSession } from "@/lib/webrtcAudio";
import type { VideoFilterId } from "@/lib/videoFilters";
import type { CallPhase, CallRole, CallType, CallPeer } from "@/lib/types";
import { initialsFromName } from "@/lib/types";

const RING_MS = 30_000;
const DISCONNECT_GRACE_MS = 4_000;
/** Last-resort STUN only (never TURN credentials — those come from the API). */
const FALLBACK_STUN_SERVERS: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

type ChatWsPayload = Record<string, unknown>;

interface ActiveCall {
  phase: CallPhase;
  fsmState: CallState;
  callId: string;
  conversationId: string;
  callType: CallType;
  role: CallRole;
  peer: CallPeer;
  startedAt: number;
}

type ConnStatus = "idle" | "connecting" | "connected" | "reconnecting" | "failed";

interface CallContextValue {
  phase: CallPhase;
  callType: CallType | null;
  peer: CallPeer | null;
  role: CallRole | null;
  muted: boolean;
  cameraOff: boolean;
  connStatus: ConnStatus;
  notice: string | null;
  clearNotice: () => void;
  startCall: (params: {
    conversationId: string;
    targetUserId: string;
    callType: CallType;
    peer: CallPeer;
  }) => Promise<boolean>;
  acceptCall: () => void;
  rejectCall: () => void;
  cancelCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  toggleCamera: () => void;
  switchCamera: () => void;
  videoFilter: VideoFilterId;
  setVideoFilter: (id: VideoFilterId) => void;
  mediaError: MediaErrorKind | null;
  retryMedia: () => void;
}

const CallContext = createContext<CallContextValue | null>(null);

function profileToPeer(profile: MeProfile): CallPeer {
  const photo = profile.photos?.find((p) => p.is_primary) || profile.photos?.[0];
  return {
    id: profile.id,
    name: profile.display_name,
    avatar: initialsFromName(profile.display_name),
    photoUrl: photo?.url ?? null,
  };
}

function parseCallType(raw: unknown): CallType {
  return raw === "video" ? "video" : "audio";
}

function devicesForCall(callType: CallType | null | undefined): MediaDeviceKind {
  return callType === "video" ? "both" : "microphone";
}

function toRtcIceServers(servers: { urls: string | string[]; username?: string; credential?: string }[]): RTCIceServer[] {
  return servers
    .filter((s) => s.urls && (Array.isArray(s.urls) ? s.urls.length > 0 : true))
    .map((s) => ({
      urls: s.urls,
      username: s.username,
      credential: s.credential,
    }));
}

export function CallProvider({ children }: { children: ReactNode }) {
  const { user, chatWsReady, sendChatWs, subscribeChatWs } = useApp();
  const [call, setCall] = useState<ActiveCall | null>(null);
  const [pendingOutgoing, setPendingOutgoing] = useState<{
    conversationId: string;
    targetUserId: string;
    callType: CallType;
    peer: CallPeer;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [videoFilter, setVideoFilterState] = useState<VideoFilterId>("none");
  const [connStatus, setConnStatus] = useState<ConnStatus>("idle");
  const [mediaError, setMediaError] = useState<MediaErrorKind | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const callRef = useRef<ActiveCall | null>(null);
  const pendingRef = useRef(pendingOutgoing);
  const ringTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const disconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionRef = useRef<MediaCallSession | null>(null);
  const sessionReadyRef = useRef<Promise<MediaCallSession | null> | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const endingRef = useRef(false);

  callRef.current = call;
  pendingRef.current = pendingOutgoing;

  const applyLocalEvent = useCallback((event: CallEvent): CallState | null => {
    const current = callRef.current;
    if (!current) return null;
    const res = tryApplyCallEvent(current.fsmState, event);
    if (!res.ok) {
      if (res.error.code === "duplicate") return current.fsmState;
      return null;
    }
    const nextState = res.result.to;
    const ui = uiPhaseFromState(nextState, current.role);
    const next: ActiveCall = {
      ...current,
      fsmState: nextState,
      phase: ui === "idle" ? current.phase : ui,
    };
    callRef.current = next;
    setCall(next);
    if (nextState === "connecting") setConnStatus("connecting");
    if (nextState === "connected") setConnStatus("connected");
    if (nextState === "failed") setConnStatus("failed");
    return nextState;
  }, []);

  const clearRingTimer = useCallback(() => {
    if (ringTimerRef.current) {
      clearTimeout(ringTimerRef.current);
      ringTimerRef.current = null;
    }
  }, []);

  const clearTick = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    setElapsedSec(0);
  }, []);

  const clearDisconnectTimer = useCallback(() => {
    if (disconnectTimerRef.current) {
      clearTimeout(disconnectTimerRef.current);
      disconnectTimerRef.current = null;
    }
  }, []);

  const cleanupWebRTC = useCallback(() => {
    clearDisconnectTimer();
    sessionReadyRef.current = null;
    if (sessionRef.current) {
      sessionRef.current.cleanup();
      sessionRef.current = null;
    }
    setLocalStream(null);
    setRemoteStream(null);
    setMuted(false);
    setCameraOff(false);
    setVideoFilterState("none");
    setConnStatus("idle");
    setMediaError(null);
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
  }, [clearDisconnectTimer]);

  const resetCall = useCallback(
    (message?: string) => {
      endingRef.current = false;
      clearRingTimer();
      clearTick();
      cleanupWebRTC();
      setPendingOutgoing(null);
      setCall(null);
      if (message) setNotice(message);
    },
    [clearRingTimer, clearTick, cleanupWebRTC],
  );

  const sendSignaling = useCallback(
    (payload: ChatWsPayload) => {
      if (!sendChatWs(payload)) {
        setNotice("Mất kết nối realtime");
        return false;
      }
      return true;
    },
    [sendChatWs],
  );

  const handleMediaFailure = useCallback((err: unknown) => {
    const kind = classifyMediaError(err);
    setMediaError(kind);
    setConnStatus("failed");
    sessionReadyRef.current = null;
    if (sessionRef.current) {
      sessionRef.current.cleanup();
      sessionRef.current = null;
    }
    setLocalStream(null);
    setRemoteStream(null);
  }, []);

  const hangupAndReset = useCallback(
    (message?: string, notifyPeer = true) => {
      if (endingRef.current) {
        resetCall(message);
        return;
      }
      endingRef.current = true;
      const current = callRef.current;
      if (notifyPeer && current) {
        sendSignaling({
          type: "call.end",
          call_id: current.callId,
          conversation_id: current.conversationId,
          target_user_id: current.peer.id,
        });
      }
      resetCall(message);
    },
    [resetCall, sendSignaling],
  );

  const scheduleRingTimeout = useCallback(() => {
    clearRingTimer();
    ringTimerRef.current = setTimeout(() => {
      const current = callRef.current;
      if (!current || current.phase === "active") return;
      if (current.role === "caller") {
        sendSignaling({
          type: "call.cancel",
          call_id: current.callId,
          conversation_id: current.conversationId,
          target_user_id: current.peer.id,
        });
        applyLocalEvent("timeout");
        resetCall("Không có phản hồi");
      } else {
        applyLocalEvent("timeout");
        resetCall();
      }
    }, RING_MS);
  }, [clearRingTimer, resetCall, sendSignaling, applyLocalEvent]);

  useEffect(() => {
    if (!call || (call.phase !== "outgoing" && call.phase !== "incoming")) {
      clearRingTimer();
      if (call?.phase !== "active") clearTick();
      return;
    }

    scheduleRingTimeout();
    setElapsedSec(0);
    tickRef.current = setInterval(() => {
      const startedAt = callRef.current?.startedAt;
      if (!startedAt) return;
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    return () => {
      clearRingTimer();
      clearTick();
    };
  }, [call?.callId, call?.phase, scheduleRingTimeout, clearRingTimer, clearTick]);

  useEffect(() => {
    if (!call || call.phase !== "active") return;
    clearRingTimer();
    setElapsedSec(0);
    const startedAt = Date.now();
    tickRef.current = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => clearTick();
  }, [call?.callId, call?.phase, clearRingTimer, clearTick]);

  // Audio-only remote playback (video calls use <video> which carries audio).
  useEffect(() => {
    const el = remoteAudioRef.current;
    if (!el) return;
    const isVideo = callRef.current?.callType === "video";
    if (isVideo) {
      el.srcObject = null;
      return;
    }
    el.srcObject = remoteStream;
    if (remoteStream) {
      void el.play().catch(() => {});
    }
  }, [remoteStream, call?.callType]);

  const loadIceServers = useCallback(async (): Promise<RTCIceServer[]> => {
    try {
      // Fetch temporary TURN credentials immediately before creating RTCPeerConnection.
      const cfg = await webrtcApi.iceServers();
      const servers = toRtcIceServers(cfg.ice_servers || []);
      return servers.length > 0 ? servers : FALLBACK_STUN_SERVERS;
    } catch {
      try {
        const legacy = await callsApi.iceConfig();
        const servers = toRtcIceServers(legacy.ice_servers || []);
        return servers.length > 0 ? servers : FALLBACK_STUN_SERVERS;
      } catch {
        return FALLBACK_STUN_SERVERS;
      }
    }
  }, []);

  const ensureWebRTC = useCallback(
    async (asOfferer: boolean): Promise<MediaCallSession | null> => {
      const current = callRef.current;
      if (!current || current.phase !== "active") return null;
      if (!canMediaSignaling(current.fsmState)) return null;
      if (sessionRef.current) return sessionRef.current;
      if (sessionReadyRef.current) {
        return sessionReadyRef.current;
      }

      const callId = current.callId;
      const withVideo = current.callType === "video";
      const ready: Promise<MediaCallSession | null> = (async (): Promise<MediaCallSession | null> => {
        applyLocalEvent("start_connecting");
        setConnStatus("connecting");
        const session = new MediaCallSession({
          onIceCandidate: (candidate) => {
            const c = callRef.current;
            if (!c) return;
            sendSignaling({
              type: "webrtc.ice",
              call_id: c.callId,
              conversation_id: c.conversationId,
              target_user_id: c.peer.id,
              candidate,
            });
          },
          onLocalStream: (stream) => setLocalStream(stream),
          onRemoteStream: (stream) => setRemoteStream(stream),
          onConnectionState: (state) => {
            if (state === "connected") {
              clearDisconnectTimer();
              applyLocalEvent("connected");
              setConnStatus("connected");
            } else if (state === "connecting") {
              setConnStatus("connecting");
            } else if (state === "failed") {
              applyLocalEvent("ice_failure");
              setConnStatus("failed");
            } else if (state === "disconnected") {
              setConnStatus("reconnecting");
              clearDisconnectTimer();
              disconnectTimerRef.current = setTimeout(() => {
                if (!callRef.current) return;
                applyLocalEvent("network_failure");
                hangupAndReset("Đối phương đã ngắt kết nối", true);
              }, DISCONNECT_GRACE_MS);
            } else if (state === "closed") {
              clearDisconnectTimer();
            }
          },
          onError: (code) => {
            if (code === "connection_failed") {
              applyLocalEvent("ice_failure");
              hangupAndReset("Kết nối cuộc gọi thất bại", true);
            }
          },
        });

        try {
          setMediaError(null);
          const iceServers = await loadIceServers();
          await session.start(iceServers, { withVideo });
          if (callRef.current?.callId !== callId) {
            session.cleanup();
            return null;
          }
          sessionRef.current = session;

          if (asOfferer) {
            const sdp = await session.createOffer();
            sendSignaling({
              type: "webrtc.offer",
              call_id: current.callId,
              conversation_id: current.conversationId,
              target_user_id: current.peer.id,
              sdp,
            });
          }
          return session;
        } catch (err) {
          session.cleanup();
          if (sessionRef.current === session) sessionRef.current = null;
          handleMediaFailure(err);
          return null;
        } finally {
          sessionReadyRef.current = null;
        }
      })();

      sessionReadyRef.current = ready;
      return ready;
    },
    [clearDisconnectTimer, hangupAndReset, handleMediaFailure, loadIceServers, sendSignaling, applyLocalEvent],
  );

  const retryMedia = useCallback(() => {
    const current = callRef.current;
    if (!current || current.phase !== "active") return;
    cleanupWebRTC();
    void ensureWebRTC(current.role === "caller");
  }, [cleanupWebRTC, ensureWebRTC]);

  const loadPeer = useCallback(async (userId: string): Promise<CallPeer> => {
    const profile = await usersApi.get(userId);
    return profileToPeer(profile);
  }, []);

  useEffect(() => {
    if (!user) {
      resetCall();
      return;
    }

    const unsubscribe = subscribeChatWs((msg) => {
      const type = String(msg.type || "");
      const myId = user.id;

      if (type === "error" && pendingRef.current) {
        resetCall(String(msg.error || "Không thể bắt đầu cuộc gọi"));
        return;
      }

      if (type === "call.ringing") {
        const pending = pendingRef.current;
        if (!pending) return;
        const callId = String(msg.call_id || "");
        if (!callId) return;
        setPendingOutgoing(null);
        setCall({
          phase: "outgoing",
          fsmState: "ringing",
          callId,
          conversationId: String(msg.conversation_id || pending.conversationId),
          callType: parseCallType(msg.call_type || pending.callType),
          role: "caller",
          peer: pending.peer,
          startedAt: Date.now(),
        });
        return;
      }

      if (type === "call.invite") {
        const fromUserId = String(msg.from_user_id || "");
        if (!fromUserId || fromUserId === myId) return;
        const callId = String(msg.call_id || "");
        const conversationId = String(msg.conversation_id || "");
        if (!callId || !conversationId) return;
        // Prevent duplicate incoming UI (WS + push deep-link race).
        if (callRef.current) {
          if (callRef.current.callId === callId) return;
          return;
        }

        void (async () => {
          let peer: CallPeer;
          try {
            peer = await loadPeer(fromUserId);
          } catch {
            peer = {
              id: fromUserId,
              name: "Người gọi",
              avatar: "?",
            };
          }
          setCall({
            phase: "incoming",
            fsmState: "ringing",
            callId,
            conversationId,
            callType: parseCallType(msg.call_type),
            role: "callee",
            peer,
            startedAt: Date.now(),
          });
        })();
        return;
      }

      const callId = String(msg.call_id || "");
      const current = callRef.current;
      if (!current || !callId || current.callId !== callId) return;

      if (type === "call.accept") {
        if (current.role === "caller") {
          applyLocalEvent("accept");
          const after = callRef.current;
          if (!after) return;
          const next = {
            ...after,
            phase: "active" as const,
            startedAt: Date.now(),
          };
          callRef.current = next;
          setCall(next);
          void ensureWebRTC(true);
        }
        return;
      }

      if (type === "call.reject") {
        applyLocalEvent("reject");
        resetCall(current.role === "caller" ? `${current.peer.name} đã từ chối` : undefined);
        return;
      }

      if (type === "call.cancel") {
        applyLocalEvent("cancel");
        resetCall(current.role === "callee" ? "Cuộc gọi đã bị huỷ" : undefined);
        return;
      }

      if (type === "call.end") {
        endingRef.current = true;
        applyLocalEvent("hangup");
        resetCall("Cuộc gọi đã kết thúc");
        return;
      }

      if (type === "webrtc.offer") {
        const sdp = String(msg.sdp || "");
        if (!sdp) return;
        void (async () => {
          try {
            const session = await ensureWebRTC(false);
            if (!session) return;
            const answer = await session.handleOffer(sdp);
            const c = callRef.current;
            if (!c) return;
            sendSignaling({
              type: "webrtc.answer",
              call_id: c.callId,
              conversation_id: c.conversationId,
              target_user_id: c.peer.id,
              sdp: answer,
            });
          } catch (err) {
            handleMediaFailure(err);
          }
        })();
        return;
      }

      if (type === "webrtc.answer") {
        const sdp = String(msg.sdp || "");
        if (!sdp) return;
        void (async () => {
          const session = sessionRef.current || (await sessionReadyRef.current);
          if (!session) return;
          try {
            await session.handleAnswer(sdp);
          } catch {
            hangupAndReset("Kết nối cuộc gọi thất bại", true);
          }
        })();
        return;
      }

      if (type === "webrtc.ice") {
        const raw = msg.candidate;
        if (!raw || typeof raw !== "object") return;
        const candidate = raw as {
          candidate?: string;
          sdpMid?: string | null;
          sdpMLineIndex?: number | null;
          usernameFragment?: string | null;
        };
        void (async () => {
          const session = sessionRef.current || (await sessionReadyRef.current);
          await session?.addIceCandidate({
            candidate: candidate.candidate,
            sdpMid: candidate.sdpMid ?? undefined,
            sdpMLineIndex: candidate.sdpMLineIndex ?? undefined,
            usernameFragment: candidate.usernameFragment ?? undefined,
          });
        })();
      }
    });

    return unsubscribe;
  }, [user, subscribeChatWs, loadPeer, resetCall, ensureWebRTC, sendSignaling, hangupAndReset, handleMediaFailure, applyLocalEvent]);

  // Prefetch device permissions while outgoing call is ringing.
  useEffect(() => {
    if (!call || call.phase !== "outgoing" || call.role !== "caller") return;
    const withVideo = call.callType === "video";
    void prefetchMedia(withVideo).then((kind) => {
      if (kind) setMediaError(kind);
    });
  }, [call?.callId, call?.phase, call?.role, call?.callType]);

  // Only hang up on true document unload — NOT when the PWA is backgrounded.
  // Mobile pagehide often fires on app switch; ending the call there breaks PWA calls.
  useEffect(() => {
    const signalUnloadHangup = () => {
      const current = callRef.current;
      if (!current) return;
      applyLocalEvent("browser_close");
      sendSignaling({
        type:
          current.fsmState === "ringing"
            ? current.role === "caller"
              ? "call.cancel"
              : "call.reject"
            : "call.end",
        call_id: current.callId,
        conversation_id: current.conversationId,
        target_user_id: current.peer.id,
      });
    };

    const onPageHide = (event: PageTransitionEvent) => {
      // bfcache / background: keep call state; media may suspend until resume.
      if (event.persisted) return;
      // If the document is still the active browsing context being hidden briefly,
      // prefer visibility handlers over hangup.
      if (document.visibilityState === "hidden" && !event.persisted) {
        // Heuristic: beforeunload + pagehide without a subsequent freeze often means leave.
        // We only hang up from beforeunload to avoid killing backgrounded PWAs.
        return;
      }
    };

    const onBeforeUnload = () => {
      signalUnloadHangup();
    };

    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [applyLocalEvent, sendSignaling]);

  // App lifecycle: foreground/background — refresh ICE UI and re-sync call from API.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      const current = callRef.current;
      if (!current) return;

      const pcState = sessionRef.current?.getConnectionState?.() ?? "idle";
      if (current.phase === "active") {
        if (pcState === "connected") {
          setConnStatus("connected");
        } else if (pcState === "connecting" || pcState === "disconnected") {
          setConnStatus("reconnecting");
        } else if (pcState === "failed" || pcState === "closed") {
          setConnStatus("failed");
        }
      }

      void (async () => {
        try {
          const remote = await callsApi.get(current.callId);
          const terminal = ["rejected", "cancelled", "missed", "failed", "ended"];
          if (terminal.includes(remote.status)) {
            endingRef.current = true;
            resetCall(
              remote.status === "ended" || remote.status === "failed"
                ? "Cuộc gọi đã kết thúc"
                : remote.status === "rejected"
                  ? "Cuộc gọi đã bị từ chối"
                  : "Cuộc gọi không còn hiệu lực",
            );
            return;
          }
          if (
            current.role === "callee" &&
            current.phase === "incoming" &&
            (remote.status === "accepted" ||
              remote.status === "connecting" ||
              remote.status === "connected")
          ) {
            // Answered elsewhere — clear local ringing UI.
            endingRef.current = true;
            resetCall("Cuộc gọi đã được trả lời trên thiết bị khác");
          }
        } catch {
          // Network blip on resume — keep local UI; WS will catch up.
        }
      })();
    };

    const onOnline = () => {
      if (callRef.current?.phase === "active") {
        setConnStatus((prev) => (prev === "connected" ? prev : "reconnecting"));
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    window.addEventListener("pageshow", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pageshow", onVisibility);
    };
  }, [resetCall]);

  // Deep-link / push open: /?incoming_call=<id> restores ringing UI from backend state.
  useEffect(() => {
    if (!user) return;
    if (callRef.current || pendingRef.current) return;

    const params = new URLSearchParams(window.location.search);
    const callId = params.get("incoming_call");
    if (!callId) return;

    // Clear query so refresh does not re-trigger.
    params.delete("incoming_call");
    const next = `${window.location.pathname}${params.toString() ? `?${params}` : ""}${window.location.hash}`;
    window.history.replaceState({}, "", next);

    let cancelled = false;
    void (async () => {
      try {
        const remote = await callsApi.get(callId);
        if (cancelled) return;
        if (remote.callee_id !== user.id) return;
        if (remote.status !== "ringing") {
          setNotice(
            remote.status === "ended" || remote.status === "cancelled" || remote.status === "missed"
              ? "Cuộc gọi đã hết hạn"
              : remote.status === "accepted" || remote.status === "connected" || remote.status === "connecting"
                ? "Cuộc gọi đã được trả lời"
                : "Cuộc gọi không khả dụng",
          );
          return;
        }
        if (callRef.current) return;

        let peer: CallPeer;
        try {
          peer = await loadPeer(remote.caller_id);
        } catch {
          peer = { id: remote.caller_id, name: "Người gọi", avatar: "?" };
        }
        if (cancelled || callRef.current) return;

        setCall({
          phase: "incoming",
          fsmState: "ringing",
          callId: remote.id,
          conversationId: remote.conversation_id || "",
          callType: parseCallType(remote.type),
          role: "callee",
          peer,
          startedAt: Date.now(),
        });
      } catch {
        setNotice("Không tải được trạng thái cuộc gọi");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, loadPeer]);

  // Service worker → client message when user taps an incoming-call notification.
  useEffect(() => {
    if (!user || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data || {};
      if (data.type !== "neardy_incoming_call") return;
      const payload = data.payload || {};
      const callId = String(payload.call_id || "");
      if (!callId) return;
      if (callRef.current) return;
      const url = new URL(window.location.href);
      url.searchParams.set("incoming_call", callId);
      window.history.replaceState({}, "", url.toString());
      // Trigger restore via a soft reload of search handling:
      void callsApi.get(callId).then(async (remote) => {
        if (callRef.current) return;
        if (remote.callee_id !== user.id || remote.status !== "ringing") return;
        let peer: CallPeer;
        try {
          peer = await loadPeer(remote.caller_id);
        } catch {
          peer = { id: remote.caller_id, name: payload.caller_name || "Người gọi", avatar: "?" };
        }
        if (callRef.current) return;
        setCall({
          phase: "incoming",
          fsmState: "ringing",
          callId: remote.id,
          conversationId: remote.conversation_id || String(payload.conversation_id || ""),
          callType: parseCallType(remote.type || payload.call_type),
          role: "callee",
          peer,
          startedAt: Date.now(),
        });
      }).catch(() => undefined);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [user, loadPeer]);

  // Signaling WS drop during an active call — wait longer for PWA resume/reconnect.
  useEffect(() => {
    if (!call || !user) return;
    if (chatWsReady) return;
    if (call.fsmState === "ringing") return; // ring path has its own timeout
    setConnStatus((prev) => (prev === "connected" || prev === "connecting" || prev === "reconnecting" ? "reconnecting" : prev));
    const t = setTimeout(() => {
      if (!callRef.current) return;
      // AppProvider reconnects WS; only hang up if still down after grace.
      if (chatWsReady) return;
      applyLocalEvent("ws_disconnect");
      hangupAndReset("Mất kết nối realtime", false);
    }, 12_000);
    return () => clearTimeout(t);
  }, [chatWsReady, call, user, applyLocalEvent, hangupAndReset]);

  const startCall = useCallback(
    async (params: {
      conversationId: string;
      targetUserId: string;
      callType: CallType;
      peer: CallPeer;
    }) => {
      if (!user) return false;
      if (callRef.current || pendingRef.current) {
        setNotice("Đang trong cuộc gọi khác");
        return false;
      }
      if (!chatWsReady) {
        setNotice("Đang kết nối… Vui lòng thử lại");
        return false;
      }

      const callType: CallType = params.callType === "video" ? "video" : "audio";

      // Presence is advisory: invite + Web Push still fire so offline/background callees can open the PWA.
      try {
        const presence = await presenceApi.get(params.targetUserId);
        if (!presence.online) {
          setNotice(`${params.peer.name} có thể đang offline — vẫn gửi lời mời`);
        }
      } catch {
        // Continue — push may still deliver.
      }

      setPendingOutgoing({ ...params, callType });
      const ok = sendSignaling({
        type: "call.invite",
        conversation_id: params.conversationId,
        target_user_id: params.targetUserId,
        call_type: callType,
      });
      if (!ok) {
        setPendingOutgoing(null);
        return false;
      }
      return true;
    },
    [user, chatWsReady, sendSignaling],
  );

  const acceptCall = useCallback(() => {
    const current = callRef.current;
    if (!current || current.phase !== "incoming") return;
    const ok = sendSignaling({
      type: "call.accept",
      call_id: current.callId,
      conversation_id: current.conversationId,
      target_user_id: current.peer.id,
    });
    if (!ok) return;
    applyLocalEvent("accept");
    const after = callRef.current;
    if (!after) return;
    const next = { ...after, phase: "active" as const, startedAt: Date.now() };
    callRef.current = next;
    setCall(next);
    void ensureWebRTC(false);
  }, [sendSignaling, ensureWebRTC, applyLocalEvent]);

  const rejectCall = useCallback(() => {
    const current = callRef.current;
    if (!current || current.phase !== "incoming") return;
    sendSignaling({
      type: "call.reject",
      call_id: current.callId,
      conversation_id: current.conversationId,
      target_user_id: current.peer.id,
    });
    applyLocalEvent("reject");
    resetCall();
  }, [resetCall, sendSignaling, applyLocalEvent]);

  const cancelCall = useCallback(() => {
    const current = callRef.current;
    const pending = pendingRef.current;
    if (current?.phase === "outgoing") {
      sendSignaling({
        type: "call.cancel",
        call_id: current.callId,
        conversation_id: current.conversationId,
        target_user_id: current.peer.id,
      });
      applyLocalEvent("cancel");
      resetCall();
      return;
    }
    if (pending) {
      resetCall();
    }
  }, [resetCall, sendSignaling, applyLocalEvent]);

  const endCall = useCallback(() => {
    const current = callRef.current;
    if (!current || current.phase !== "active") return;
    applyLocalEvent("hangup");
    hangupAndReset(undefined, true);
  }, [hangupAndReset, applyLocalEvent]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      sessionRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const toggleCamera = useCallback(() => {
    setCameraOff((prev) => {
      const next = !prev;
      sessionRef.current?.setCameraEnabled(!next);
      return next;
    });
  }, []);

  const switchCamera = useCallback(() => {
    const current = callRef.current;
    if (!current || current.phase !== "active" || current.callType !== "video") return;
    void sessionRef.current?.switchCamera().catch(() => {
      setNotice("Không đổi được camera trên thiết bị này");
    });
  }, []);

  const setVideoFilter = useCallback((id: VideoFilterId) => {
    const current = callRef.current;
    if (!current || current.phase !== "active" || current.callType !== "video") return;
    setVideoFilterState(id);
    void sessionRef.current?.setVideoFilter(id).catch(() => {
      setVideoFilterState("none");
      setNotice("Không áp dụng được filter trên thiết bị này");
    });
  }, []);

  const devices = devicesForCall(call?.callType ?? pendingOutgoing?.callType);

  const value = useMemo<CallContextValue>(
    () => ({
      phase: call?.phase ?? "idle",
      callType: call?.callType ?? null,
      peer: call?.peer ?? null,
      role: call?.role ?? null,
      muted,
      cameraOff,
      connStatus,
      notice,
      clearNotice: () => setNotice(null),
      startCall,
      acceptCall,
      rejectCall,
      cancelCall,
      endCall,
      toggleMute,
      toggleCamera,
      switchCamera,
      videoFilter,
      setVideoFilter,
      mediaError,
      retryMedia,
    }),
    [
      call,
      muted,
      cameraOff,
      videoFilter,
      connStatus,
      mediaError,
      notice,
      startCall,
      acceptCall,
      rejectCall,
      cancelCall,
      endCall,
      toggleMute,
      toggleCamera,
      switchCamera,
      setVideoFilter,
      retryMedia,
    ],
  );

  const overlayPeer = call?.peer ?? pendingOutgoing?.peer;
  const overlayCallType = call?.callType ?? pendingOutgoing?.callType;

  return (
    <CallContext.Provider value={value}>
      {children}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />
      {overlayPeer && overlayCallType && (call || pendingOutgoing) && (
        <CallOverlay
          phase={call?.phase ?? "outgoing"}
          role={call?.role ?? "caller"}
          callType={overlayCallType}
          peer={overlayPeer}
          elapsedSec={elapsedSec}
          muted={muted}
          cameraOff={cameraOff}
          connStatus={connStatus}
          localStream={localStream}
          remoteStream={remoteStream}
          mediaError={mediaError}
          mediaErrorMessage={mediaError ? mediaErrorMessage(mediaError, devices) : null}
          mediaPermissionSteps={mediaError ? mediaPermissionSteps(mediaError, devices) : []}
          onAccept={acceptCall}
          onReject={rejectCall}
          onCancel={cancelCall}
          onEnd={endCall}
          onToggleMute={toggleMute}
          onToggleCamera={toggleCamera}
          onSwitchCamera={switchCamera}
          videoFilter={videoFilter}
          onVideoFilterChange={setVideoFilter}
          onRetryMedia={retryMedia}
        />
      )}
      {notice && !call && !pendingOutgoing && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[90] max-w-sm w-[calc(100%-2rem)]">
          <div
            className="rounded-2xl px-4 py-3 text-sm flex items-start gap-3 shadow-lg"
            style={{ backgroundColor: "var(--neardy-card-2)", border: "1px solid var(--neardy-border)", color: "var(--neardy-fg)" }}
          >
            <span className="flex-1">{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs flex-shrink-0"
              style={{ color: "var(--neardy-muted)" }}
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </CallContext.Provider>
  );
}

export function useCall() {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error("useCall must be used within CallProvider");
  return ctx;
}
