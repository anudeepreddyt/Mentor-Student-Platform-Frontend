import { useRef, useState, useEffect } from "react";
import { api } from "../services/api";
export type Signal = {
  attempt?: string;
  kind: "ready" | "offer" | "answer" | "candidate" | "bye";
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};
export function useCall(
  id: string,
  mentor: boolean,
  send: (s: Signal) => void,
  notice: (s: string) => void,
) {
  const local = useRef<HTMLVideoElement>(null),
    remote = useRef<HTMLVideoElement>(null);
  const pc = useRef<RTCPeerConnection | null>(null),
    media = useRef<MediaStream | null>(null),
    display = useRef<MediaStreamTrack | null>(null);
  const [joined, join] = useState(false),
    [online, connect] = useState(false),
    [mic, mute] = useState(false),
    [cam, video] = useState(false),
    [sharing, share] = useState(false),
    [busy, wait] = useState(false);
  const active = useRef(false),
    alive = useRef(true),
    candidates = useRef<RTCIceCandidateInit[]>([]);
  const attempt = useRef(""),
    accepted = useRef("");
  const queue = useRef(Promise.resolve());
  function drop() {
    const old = pc.current;
    pc.current = null;
    old?.close();
    connect(false);
    candidates.current = [];
    if (remote.current) remote.current.srcObject = null;
  }
  function leave() {
    if (active.current) send({ kind: "bye" });
    active.current = false;
    accepted.current = "";
    drop();
    media.current?.getTracks().forEach((t) => t.stop());
    display.current?.stop();
    display.current = null;
    media.current = null;
    if (local.current) local.current.srcObject = null;
    join(false);
    mute(false);
    video(false);
    share(false);
  }
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      leave();
    };
  }, []);
  function ready() {
    if (active.current) {
      attempt.current = crypto.randomUUID();
      send({ kind: "ready", attempt: attempt.current });
    }
  }
  async function start() {
    if (busy) return;
    wait(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      media.current = stream;
      if (local.current) local.current.srcObject = stream;
      active.current = true;
      join(true);
      mute(true);
      video(true);
      ready();
    } catch {
      notice(
        "Allow camera and microphone access, then try again. You can still code and chat.",
      );
    } finally {
      wait(false);
    }
  }
  async function setup() {
    drop();
    const { data } = await api.get("/sessions/" + id + "/ice");
    if (!active.current) return;
    const peer = new RTCPeerConnection({ iceServers: data });
    pc.current = peer;
    const stream = media.current!;
    peer.addTrack(stream.getAudioTracks()[0], stream);
    peer.addTrack(display.current || stream.getVideoTracks()[0], stream);
    peer.ontrack = (e) => {
      if (remote.current) remote.current.srcObject = e.streams[0];
    };
    peer.onicecandidate = (e) => {
      if (e.candidate && pc.current === peer)
        send({ kind: "candidate", candidate: e.candidate.toJSON() });
    };
    peer.onconnectionstatechange = () => {
      if (pc.current !== peer) return;
      connect(peer.connectionState === "connected");
      if (peer.connectionState === "failed") {
        drop();
        notice("Call interrupted. Reconnecting…");
        setTimeout(ready, 1200);
      }
    };
    return peer;
  }
  async function receive(s: Signal) {
    if (!active.current) return;
    if (s.kind === "bye") {
      accepted.current = "";
      drop();
      return;
    }
    if (s.kind === "ready") {
      if (!mentor) {
        send({ kind: "ready", attempt: attempt.current });
        return;
      }
      if (s.attempt && accepted.current === s.attempt && pc.current) return;
      accepted.current = s.attempt || "";
      const p = await setup();
      if (!p) return;
      await p.setLocalDescription(await p.createOffer());
      send({ kind: "offer", sdp: p.localDescription! });
      return;
    }
    if (s.kind === "candidate" && s.candidate) {
      if (pc.current?.remoteDescription)
        await pc.current.addIceCandidate(s.candidate);
      else candidates.current.push(s.candidate);
      return;
    }
    if (
      !s.sdp ||
      (s.kind === "answer" && pc.current?.signalingState !== "have-local-offer")
    )
      return;
    const backlog = candidates.current;
    const p = s.kind === "offer" ? await setup() : pc.current;
    if (!p) return;
    await p.setRemoteDescription(s.sdp);
    for (const c of backlog) await p.addIceCandidate(c);
    candidates.current = [];
    if (s.kind === "offer") {
      await p.setLocalDescription(await p.createAnswer());
      send({ kind: "answer", sdp: p.localDescription! });
    }
  }
  function signal(s: Signal) {
    queue.current = queue.current
      .then(() => receive(s))
      .catch(() => {
        if (active.current)
          notice("Call interrupted. Leave and rejoin the call.");
      });
  }
  function toggle(audio: boolean) {
    const t = audio
      ? media.current?.getAudioTracks()[0]
      : media.current?.getVideoTracks()[0];
    if (t) {
      t.enabled = !t.enabled;
      (audio ? mute : video)(t.enabled);
    }
  }
  async function screen() {
    try {
      const stream = media.current;
      if (!stream) return;
      if (display.current) {
        display.current.stop();
        display.current = null;
      } else {
        const capture = await navigator.mediaDevices.getDisplayMedia({
          video: true,
        });
        const track = capture.getVideoTracks()[0];
        if (!active.current) {
          track.stop();
          return;
        }
        display.current = track;
        track.onended = () => {
          if (display.current === track) void screen();
        };
      }
      const t = display.current || stream.getVideoTracks()[0];
      if (local.current) local.current.srcObject = new MediaStream([t]);
      share(!!display.current);
      await pc.current
        ?.getSenders()
        .find((x) => x.track?.kind === "video")
        ?.replaceTrack(t);
    } catch {
      notice("Screen sharing is unavailable or was cancelled.");
    }
  }
  return {
    local,
    remote,
    joined,
    online,
    cam,
    mic,
    sharing,
    busy,
    start,
    leave,
    toggle,
    screen,
    ready,
    signal,
  };
}
