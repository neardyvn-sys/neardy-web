/** Browser WebRTC 1-to-1 media session (audio or audio+video). */

import {
  classifyMediaError,
  isMediaSupported,
  mediaErrorToCode,
} from "@/lib/microphone";
import { LightVideoFilterProcessor, type VideoFilterId } from "@/lib/videoFilters";

export type IceCandidatePayload = {
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
  usernameFragment?: string | null;
};

export type MediaCallSessionCallbacks = {
  onIceCandidate: (candidate: IceCandidatePayload) => void;
  onLocalStream: (stream: MediaStream | null) => void;
  onRemoteStream: (stream: MediaStream | null) => void;
  onConnectionState: (state: RTCPeerConnectionState) => void;
  onError: (message: string) => void;
};

/** @deprecated use MediaCallSessionCallbacks */
export type AudioCallSessionCallbacks = MediaCallSessionCallbacks;

export type MediaCallStartOptions = {
  withVideo?: boolean;
};

export class MediaCallSession {
  private pc: RTCPeerConnection | null = null;
  /** Preview / local UI stream (audio + outbound video). */
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private pendingRemoteCandidates: RTCIceCandidateInit[] = [];
  private remoteDescSet = false;
  private closed = false;
  private muted = false;
  private cameraOff = false;
  private withVideo = false;
  private readonly cbs: MediaCallSessionCallbacks;

  private audioTracks: MediaStreamTrack[] = [];
  private cameraTrack: MediaStreamTrack | null = null;
  private outboundVideoTrack: MediaStreamTrack | null = null;
  private filterId: VideoFilterId = "none";
  private filterProc: LightVideoFilterProcessor | null = null;
  private facingMode: "user" | "environment" = "user";

  constructor(cbs: MediaCallSessionCallbacks) {
    this.cbs = cbs;
  }

  get isMuted() {
    return this.muted;
  }

  get isCameraOff() {
    return this.cameraOff;
  }

  getVideoFilter(): VideoFilterId {
    return this.filterId;
  }

  getLocalStream() {
    return this.localStream;
  }

  async start(iceServers: RTCIceServer[], options: MediaCallStartOptions = {}): Promise<void> {
    if (this.closed) return;

    this.withVideo = !!options.withVideo;

    if (!isMediaSupported()) {
      throw new Error(mediaErrorToCode("insecure_context", this.withVideo));
    }

    let raw: MediaStream;
    try {
      raw = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: this.withVideo
          ? {
              facingMode: "user",
              width: { ideal: 1280 },
              height: { ideal: 720 },
            }
          : false,
      });
    } catch (err) {
      throw new Error(mediaErrorToCode(classifyMediaError(err), this.withVideo));
    }

    if (this.closed) {
      raw.getTracks().forEach((t) => t.stop());
      this.cbs.onLocalStream(null);
      return;
    }

    this.audioTracks = raw.getAudioTracks();
    this.cameraTrack = raw.getVideoTracks()[0] ?? null;
    this.facingMode = "user";

    for (const track of this.audioTracks) {
      track.enabled = !this.muted;
    }
    if (this.cameraTrack) {
      this.cameraTrack.enabled = !this.cameraOff;
    }

    await this.applyOutboundVideo(this.cameraTrack);

    const pc = new RTCPeerConnection({ iceServers });
    this.pc = pc;

    for (const track of this.audioTracks) {
      pc.addTrack(track, this.localStream || raw);
    }
    if (this.outboundVideoTrack) {
      pc.addTrack(this.outboundVideoTrack, this.localStream || raw);
    }

    pc.onicecandidate = (ev) => {
      if (!ev.candidate || this.closed) return;
      this.cbs.onIceCandidate({
        candidate: ev.candidate.candidate,
        sdpMid: ev.candidate.sdpMid,
        sdpMLineIndex: ev.candidate.sdpMLineIndex,
        usernameFragment: ev.candidate.usernameFragment,
      });
    };

    pc.ontrack = (ev) => {
      if (this.closed) return;
      let stream = this.remoteStream;
      if (!stream) {
        stream = ev.streams[0] ? new MediaStream(ev.streams[0].getTracks()) : new MediaStream();
        this.remoteStream = stream;
      }
      if (!stream.getTracks().some((t) => t.id === ev.track.id)) {
        stream.addTrack(ev.track);
      }
      ev.track.onended = () => {
        if (!this.remoteStream) return;
        this.remoteStream.removeTrack(ev.track);
        if (this.remoteStream.getTracks().length === 0) {
          this.remoteStream = null;
          this.cbs.onRemoteStream(null);
        } else {
          this.cbs.onRemoteStream(this.remoteStream);
        }
      };
      this.cbs.onRemoteStream(stream);
    };

    pc.onconnectionstatechange = () => {
      if (this.closed || !this.pc) return;
      const state = this.pc.connectionState;
      this.cbs.onConnectionState(state);
      if (state === "failed") {
        this.cbs.onError("connection_failed");
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (this.closed || !this.pc) return;
      if (this.pc.iceConnectionState === "failed") {
        this.cbs.onError("connection_failed");
      }
    };
  }

  async createOffer(): Promise<string> {
    if (!this.pc) throw new Error("peer_not_ready");
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    return offer.sdp || "";
  }

  async handleOffer(sdp: string): Promise<string> {
    if (!this.pc) throw new Error("peer_not_ready");
    await this.pc.setRemoteDescription({ type: "offer", sdp });
    this.remoteDescSet = true;
    await this.flushPendingCandidates();
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    return answer.sdp || "";
  }

  async handleAnswer(sdp: string): Promise<void> {
    if (!this.pc) throw new Error("peer_not_ready");
    await this.pc.setRemoteDescription({ type: "answer", sdp });
    this.remoteDescSet = true;
    await this.flushPendingCandidates();
  }

  async addIceCandidate(candidate: RTCIceCandidateInit | null): Promise<void> {
    if (!this.pc || this.closed) return;
    if (!candidate || !candidate.candidate) return;
    if (!this.remoteDescSet) {
      this.pendingRemoteCandidates.push(candidate);
      return;
    }
    try {
      await this.pc.addIceCandidate(candidate);
    } catch {
      // ignore late/invalid candidates after close or renegotiation races
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    for (const track of this.audioTracks) {
      track.enabled = !muted;
    }
  }

  setCameraEnabled(enabled: boolean) {
    this.cameraOff = !enabled;
    if (this.cameraTrack) this.cameraTrack.enabled = enabled;
    if (this.outboundVideoTrack) this.outboundVideoTrack.enabled = enabled;
  }

  /** Apply a lightweight beauty / blur / color filter to the outbound local video. */
  async setVideoFilter(filterId: VideoFilterId): Promise<void> {
    if (!this.withVideo || this.closed) return;
    if (this.filterId === filterId) return;
    const wasFiltered = this.filterId !== "none";
    const needsFilter = filterId !== "none";
    this.filterId = filterId;

    // Hot-swap inside the existing canvas pipeline when possible.
    if (wasFiltered && needsFilter && this.filterProc) {
      this.filterProc.setFilter(filterId);
      return;
    }
    await this.applyOutboundVideo(this.cameraTrack, true);
  }

  /**
   * Switch between user/environment cameras on mobile. Preserves mute/cameraOff/filter.
   */
  async switchCamera(): Promise<void> {
    if (!this.pc || !this.withVideo || this.closed) return;

    const nextFacing = this.facingMode === "environment" ? "user" : "environment";

    let nextStream: MediaStream;
    try {
      nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { exact: nextFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
    } catch {
      nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: nextFacing,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
    }

    const nextTrack = nextStream.getVideoTracks()[0];
    if (!nextTrack) {
      nextStream.getTracks().forEach((t) => t.stop());
      return;
    }

    const prevCamera = this.cameraTrack;
    this.cameraTrack = nextTrack;
    this.facingMode = nextFacing;
    nextTrack.enabled = !this.cameraOff;

    await this.applyOutboundVideo(nextTrack, true);

    if (prevCamera) {
      try {
        prevCamera.stop();
      } catch {
        // ignore
      }
    }
    for (const t of nextStream.getTracks()) {
      if (t.id !== nextTrack.id) t.stop();
    }
  }

  /** Best-effort ICE connection state for resume/lifecycle UI. */
  getConnectionState(): RTCPeerConnectionState | "idle" {
    if (!this.pc) return "idle";
    return this.pc.connectionState;
  }

  cleanup() {
    if (this.closed) return;
    this.closed = true;
    this.pendingRemoteCandidates = [];
    this.remoteDescSet = false;

    if (this.pc) {
      this.pc.onicecandidate = null;
      this.pc.ontrack = null;
      this.pc.onconnectionstatechange = null;
      this.pc.oniceconnectionstatechange = null;
      try {
        this.pc.getSenders().forEach((sender) => {
          try {
            this.pc?.removeTrack(sender);
          } catch {
            // ignore
          }
        });
        this.pc.close();
      } catch {
        // ignore
      }
      this.pc = null;
    }

    this.stopFilter();
    this.stopLocalTracks();
    this.localStream = null;
    this.cbs.onLocalStream(null);

    if (this.remoteStream) {
      for (const track of this.remoteStream.getTracks()) {
        track.stop();
      }
      this.remoteStream = null;
    }
    this.cbs.onRemoteStream(null);
  }

  private async applyOutboundVideo(camera: MediaStreamTrack | null, replaceSender = false) {
    const prevProc = this.filterProc;
    this.filterProc = null;

    let outbound: MediaStreamTrack | null = camera;
    if (camera && this.filterId !== "none") {
      try {
        const next = new LightVideoFilterProcessor();
        outbound = await next.start(camera, this.filterId);
        outbound.enabled = !this.cameraOff;
        this.filterProc = next;
      } catch {
        outbound = camera;
        this.filterId = "none";
      }
    }

    this.outboundVideoTrack = outbound;
    this.publishLocalPreview();

    if (replaceSender && this.pc && outbound) {
      const videoSender = this.pc.getSenders().find((s) => s.track?.kind === "video");
      if (videoSender) {
        await videoSender.replaceTrack(outbound);
      } else {
        this.pc.addTrack(outbound, this.localStream || new MediaStream([outbound]));
      }
    }

    // Stop previous canvas pipeline after the sender has the new track.
    if (prevProc) prevProc.stop();
  }

  private publishLocalPreview() {
    const stream = new MediaStream();
    for (const t of this.audioTracks) stream.addTrack(t);
    if (this.outboundVideoTrack) stream.addTrack(this.outboundVideoTrack);
    this.localStream = stream;
    this.cbs.onLocalStream(stream);
  }

  private stopFilter() {
    if (this.filterProc) {
      this.filterProc.stop();
      this.filterProc = null;
    }
  }

  private stopLocalTracks() {
    for (const track of this.audioTracks) {
      try {
        track.stop();
      } catch {
        // ignore
      }
    }
    this.audioTracks = [];
    if (this.cameraTrack) {
      try {
        this.cameraTrack.stop();
      } catch {
        // ignore
      }
      this.cameraTrack = null;
    }
    this.outboundVideoTrack = null;
  }

  private async flushPendingCandidates() {
    if (!this.pc) return;
    const queued = this.pendingRemoteCandidates.splice(0);
    for (const c of queued) {
      try {
        await this.pc.addIceCandidate(c);
      } catch {
        // ignore
      }
    }
  }
}

/** @deprecated use MediaCallSession */
export const AudioCallSession = MediaCallSession;
