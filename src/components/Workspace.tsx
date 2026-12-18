import { useState, useRef, useEffect } from "react";
import Editor, { loader } from "@monaco-editor/react";
import { Client } from "@stomp/stompjs";
import type SockJS from "sockjs-client";
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Maximize,
  Copy,
  Download,
  Settings,
  Link2,
  SquareTerminal,
} from "lucide-react";
import {
  api,
  bearer,
  invite,
  errorText,
  Room,
  Code,
  Chat,
  User,
} from "../services/api";
import { Language, Dialog } from "./Common";
import Messages from "./Chat";
import { useCall } from "../hooks/useCall";
loader.config({ paths: { vs: "/vs" } });
const ext: Record<string, string> = {
  python: "py",
  javascript: "js",
  typescript: "ts",
  plaintext: "txt",
};
export default function Workspace({ id, user }: { id: string; user: User }) {
  const mentor = user.role === "MENTOR",
    path = "/sessions/" + id;
  const [room, update] = useState<Room>(),
    [messages, list] = useState<Chat[]>([]),
    [doc, render] = useState<Code>({
      code: "",
      language: "java",
      revision: -1,
    });
  const [connected, set] = useState(false),
    [error, fail] = useState(""),
    [toast, say] = useState(""),
    [settings, show] = useState(false),
    [size, font] = useState(15),
    [width, resize] = useState(29),
    [tab, select] = useState("Code"),
    [busy, wait] = useState(false),
    [unread, count] = useState(0);
  const client = useRef<Client | null>(null),
    timer = useRef<number>(0),
    pending = useRef<number>(0),
    latest = useRef(doc),
    current = useRef(tab);
  const ended = room?.status === "ENDED";
  const enabled = connected && !ended && doc.revision >= 0;
  function notice(s: string) {
    say(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => say(""), 4000);
  }
  function send(to: string, data: object) {
    const c = client.current;
    if (!c?.connected) return false;
    c.publish({
      destination: "/app/" + to,
      body: JSON.stringify({ sessionId: id, ...data }),
    });
    return true;
  }
  const call = useCall(
    id,
    mentor,
    (signal) => send("signal", { signal }),
    notice,
  );
  function merge(items: Chat[]) {
    list((old) =>
      Array.from(
        new Map([...old, ...items].map((m) => [m.id, m])).values(),
      ).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    );
  }
  function sync(data: Code) {
    if (data.revision < latest.current.revision) return;
    if (pending.current) {
      latest.current.revision = data.revision;
      return;
    }
    latest.current = data;
    render(data);
  }
  function flush() {
    clearTimeout(pending.current);
    pending.current = 0;
    const { code, language } = latest.current;
    if (!send("code", { code, language }))
      notice("Connection lost. Your last edit may be unsaved.");
  }
  function edit(code: string, language: string) {
    if (
      !enabled ||
      (code === latest.current.code && language === latest.current.language)
    )
      return;
    if (code.length > 64000) {
      notice("The editor limit is 64,000 characters.");
      render({ ...latest.current });
      return;
    }
    latest.current = { code, language, revision: latest.current.revision };
    render(latest.current);
    if (!pending.current) pending.current = window.setTimeout(flush, 120);
  }
  useEffect(() => {
    let alive = true;
    const fetchRoom = async () => {
      const r: Room = (await api.get(path)).data;
      if (alive) {
        update(r);
        if (r.status === "ENDED") {
          call.leave();
          set(false);
          void c.deactivate();
        }
      }
      return r;
    };
    const restore = async () => {
      const [a, b] = await Promise.all([
        api.get(path + "/code"),
        api.get(path + "/messages"),
      ]);
      if (alive) {
        sync(a.data);
        merge(b.data);
      }
    };
    const url = process.env.NEXT_PUBLIC_WS_URL!.replace(/\/$/, "");
    let fallback: typeof SockJS | undefined;
    let failed = false,
      established = false;
    const c = new Client({
      webSocketFactory: () =>
        fallback
          ? new fallback(url)
          : new WebSocket(url.replace(/^http/, "ws") + "/websocket"),
      reconnectDelay: 2400,
      connectionTimeout: 9000,
      beforeConnect: async () => {
        try {
          if (failed && !fallback)
            fallback = (await import("sockjs-client")).default;
          c.connectHeaders = { Authorization: await bearer() };
        } catch {
          if (alive) location.replace("/login?next=/session/" + id);
        }
      },
      onWebSocketClose: () => {
        if (alive) {
          failed = !established;
          established = false;
          set(false);
        }
      },
      onConnect: async () => {
        if (!alive) return;
        failed = false;
        established = true;
        c.subscribe("/topic/session/" + id, (frame) => {
          if (!alive) return;
          const e = JSON.parse(frame.body);
          if (e.type === "CODE" && e.data.revision > latest.current.revision)
            sync(e.data);
          if (e.type === "CHAT") {
            merge([e.data]);
            if (current.current !== "Chat" && window.innerWidth <= 800)
              count((n) => n + 1);
          }
          if (e.type === "SIGNAL" && e.senderId !== user.id)
            call.signal(e.data);
          if (e.type === "ROOM")
            void fetchRoom().catch(() =>
              notice("Couldn’t update session details."),
            );
        });
        try {
          const r = await fetchRoom();
          await restore();
          if (alive && r.status !== "ENDED") {
            set(true);
            call.ready();
          }
        } catch {
          if (alive) c.forceDisconnect();
        }
      },
    });
    client.current = c;
    fetchRoom()
      .then((r) => {
        if (alive) {
          if (r.status === "ENDED") return restore();
          c.activate();
        }
      })
      .catch((e) => {
        if (alive) fail(errorText(e));
      });
    const renew = window.setInterval(async () => {
      if (c.connected) {
        try {
          await bearer();
          await c.deactivate();
          if (alive) c.activate();
        } catch {
          if (alive) location.reload();
        }
      }
    }, 840000);
    return () => {
      alive = false;
      clearInterval(renew);
      clearTimeout(timer.current);
      clearTimeout(pending.current);
      void c.deactivate();
    };
  }, [id]);
  async function action(end: boolean) {
    if (end && !confirm("End this session for everyone?")) return;
    wait(true);
    try {
      if (pending.current) {
        clearTimeout(pending.current);
        pending.current = 0;
        await api.put(path + "/code", {
          code: latest.current.code,
          language: latest.current.language,
        });
      }
      const res = await api.post("/sessions/" + (end ? "end" : "start"), {
        sessionId: id,
      });
      update(res.data);
      if (end) call.leave();
    } catch (e) {
      notice(errorText(e));
    } finally {
      wait(false);
    }
  }
  function copy(text: string) {
    navigator.clipboard
      ?.writeText(text)
      .then(() => notice("Copied"))
      .catch(() => prompt("Copy this text", text));
  }
  const filename = "Main." + (ext[doc.language] || doc.language);
  function download() {
    const url = URL.createObjectURL(
      new Blob([doc.code], { type: "text/plain" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  if (!room)
    return (
      <main className="center">
        {error || "Opening session…"}
        <a href="/dashboard">Back to sessions</a>
      </main>
    );
  return (
    <main
      className="studio"
      data-tab={tab}
      style={{ "--side": width + "%" } as React.CSSProperties}
    >
      <header className="tools">
        <SquareTerminal />
        <strong className="truncate">{room.sessionName}</strong>
        <small className="mr-auto">
          {ended
            ? "Session ended"
            : connected
              ? room.student
                ? "Connected · 2 members"
                : "Waiting for the student · 1 member"
              : "Reconnecting…"}
        </small>
        {room.token && (
          <button
            title="Copy invite link"
            onClick={() => copy(invite(room.token!))}
          >
            <Link2 />
            Copy invite link
          </button>
        )}
        {mentor && room.status === "WAITING" && (
          <button
            className="primary"
            disabled={busy}
            onClick={() => action(false)}
          >
            Start
          </button>
        )}
        <button
          onClick={async () => {
            if (pending.current) {
              clearTimeout(pending.current);
              pending.current = 0;
              try {
                await api.put(path + "/code", {
                  code: latest.current.code,
                  language: latest.current.language,
                });
              } catch {
                if (!confirm("Last edit may be unsaved. Leave anyway?")) return;
              }
            }
            call.leave();
            location.assign("/dashboard");
          }}
        >
          {ended ? "Back to sessions" : "Leave session"}
        </button>
        {mentor && !ended && (
          <button
            className="danger"
            disabled={busy}
            onClick={() => action(true)}
          >
            End session
          </button>
        )}
      </header>
      <nav>
        {["Code", "Video", "Chat"].map((t) => (
          <button
            key={t}
            aria-pressed={t === tab}
            onClick={() => {
              current.current = t;
              select(t);
              if (t === "Chat") count(0);
            }}
          >
            {t}
            {t === "Chat" && unread ? " (" + unread + ")" : ""}
          </button>
        ))}
      </nav>
      <div className="work">
        <section className="code">
          <div className="tools">
            <span className="mr-auto">{filename}</span>
            <Language
              disabled={!enabled}
              value={doc.language}
              change={(l) => edit(doc.code, l)}
            />
            <button title="Copy code" onClick={() => copy(doc.code)}>
              <Copy />
            </button>
            <button title="Download code" onClick={download}>
              <Download />
            </button>
            <button title="Editor settings" onClick={() => show(true)}>
              <Settings />
            </button>
          </div>
          <div className="grow min-h-0">
            <Editor
              theme="vs-dark"
              language={doc.language}
              value={doc.code}
              onChange={(v) => edit(v || "", latest.current.language)}
              options={{
                readOnly: !enabled,
                fontSize: size,
                automaticLayout: true,
                minimap: { enabled: false },
                padding: { top: 14 },
                scrollBeyondLastLine: false,
                wordWrap: "on",
              }}
            />
          </div>
        </section>
        <div
          className="split"
          role="separator"
          aria-label="Resize panel"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId))
              resize(
                Math.min(
                  55,
                  Math.max(23, 100 - (e.clientX / window.innerWidth) * 100),
                ),
              );
          }}
        />
        <aside className="side">
          <section className="call">
            <div className="tiles">
              {[call.remote, call.local].map((ref, i) => (
                <div key={i}>
                  <video ref={ref} muted={!!i} playsInline autoPlay />
                  {((!i && !call.online) || (!!i && !call.joined)) && (
                    <VideoOff />
                  )}
                  <span>
                    {i
                      ? user.fullName + " (you)"
                      : mentor
                        ? room.student || "Student"
                        : room.mentor}
                  </span>
                  <button
                    title="Fullscreen video"
                    onClick={() =>
                      ref.current
                        ?.requestFullscreen()
                        ?.catch(() => notice("Fullscreen unavailable."))
                    }
                  >
                    <Maximize />
                  </button>
                </div>
              ))}
            </div>
            {!ended && (
              <div className="row justify-center py-2">
                {!call.joined ? (
                  <button disabled={!enabled || call.busy} onClick={call.start}>
                    <Video />
                    Join call
                  </button>
                ) : (
                  <>
                    <button
                      title="Toggle microphone"
                      onClick={() => call.toggle(true)}
                    >
                      {call.mic ? <Mic /> : <MicOff />}
                    </button>
                    <button
                      title="Toggle camera"
                      onClick={() => call.toggle(false)}
                    >
                      {call.cam ? <Video /> : <VideoOff />}
                    </button>
                    <button
                      title="Share screen"
                      aria-pressed={call.sharing}
                      onClick={call.screen}
                    >
                      <MonitorUp />
                    </button>
                    <button
                      title="Leave call"
                      className="danger"
                      onClick={call.leave}
                    >
                      <PhoneOff />
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
          <Messages
            messages={messages}
            visible={tab === "Chat" || window.innerWidth > 800}
            enabled={enabled}
            send={(message) =>
              send("chat", { message, id: crypto.randomUUID() })
            }
          />
        </aside>
      </div>
      {settings && (
        <Dialog close={() => show(false)}>
          <h2>Editor settings</h2>
          <label>
            Font size · {size}px
            <input
              type="range"
              min="12"
              max="24"
              value={size}
              onChange={(e) => font(+e.target.value)}
            />
          </label>
        </Dialog>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </main>
  );
}
