"use client";
import { useEffect, useState } from "react";
import { Plus, Link2, Copy } from "lucide-react";
import { Dialog, Gate, Header, Language } from "../../components/Common";
import { api, invite, errorText, Room, User } from "../../services/api";
export default function Page() {
  return <Gate>{(u) => <Dashboard u={u} />}</Gate>;
}
function Dashboard({ u }: { u: User }) {
  const mentor = u.role === "MENTOR";
  const [rooms, set] = useState<Room[]>(),
    [modal, open] = useState(""),
    [language, change] = useState("java"),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [toast, say] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.has("join")) open("Join session");
    else if (q.has("new") && mentor) open("New session");
    function load() {
      api
        .get("/sessions/my")
        .then((r) => set(r.data))
        .catch((e) => fail(errorText(e)));
    }
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [mentor]);
  async function run(task: () => Promise<void>) {
    if (busy) return;
    wait(true);
    fail("");
    try {
      await task();
    } catch (e) {
      fail(errorText(e));
    } finally {
      wait(false);
    }
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const val = String(new FormData(e.currentTarget).get("value")).trim();
    if (modal === "Join session") {
      const token = val.split("/").pop() || "";
      if (!/^[\w-]{43}$/.test(token))
        return fail("Enter a valid invitation link.");
      location.assign("/join/" + token);
    } else
      run(async () => {
        const r = await api.post("/sessions/create", {
          sessionName: val,
          language,
        });
        location.assign("/session/" + r.data.id);
      });
  }
  const close = () => {
    open("");
    fail("");
  };
  return (
    <>
      <Header user={u} />
      <main className="wrap">
        <div className="row flex-wrap">
          <h1 className="mr-auto">My sessions</h1>
          <button className="btn" onClick={() => open("Join session")}>
            <Link2 />
            Join session
          </button>
          {mentor && (
            <button className="primary" onClick={() => open("New session")}>
              <Plus />
              New session
            </button>
          )}
        </div>
        {!modal && error && <p role="alert">{error}</p>}
        {!rooms ? (
          !error && <p>Loading…</p>
        ) : !rooms.length ? (
          <section className="empty">
            <p>
              {mentor
                ? "You haven’t created any sessions yet."
                : "Join your first session with a link from your mentor."}
            </p>
            <button
              className="btn"
              onClick={() => open(mentor ? "New session" : "Join session")}
            >
              {mentor ? "New session" : "Join session"}
            </button>
          </section>
        ) : (
          <div className="list">
            <div className="fields">
              <span>Session</span>
              <span>{mentor ? "Student" : "Mentor"}</span>
              <span>Date</span>
              <span>Status</span>
              <span>Actions</span>
            </div>
            {rooms.map((r) => (
              <div className="fields" key={r.id}>
                <strong>{r.sessionName}</strong>
                <span>{mentor ? r.student || "—" : r.mentor}</span>
                <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                <span className={r.status === "ACTIVE" ? "text-green-700" : ""}>
                  {r.status[0] + r.status.slice(1).toLowerCase()}
                </span>
                <div className="row flex-wrap">
                  {r.token && (
                    <>
                      <button
                        title="Copy invite link"
                        aria-label="Copy invite link"
                        onClick={() =>
                          navigator.clipboard
                            .writeText(invite(r.token!))
                            .then(() => {
                              say("Invite link copied");
                              setTimeout(() => say(""), 2200);
                            })
                            .catch(() =>
                              prompt("Invite link", invite(r.token!)),
                            )
                        }
                      >
                        <Copy />
                      </button>
                      {r.status === "WAITING" && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              await api.post("/sessions/start", {
                                sessionId: r.id,
                              });
                              location.assign("/session/" + r.id);
                            })
                          }
                        >
                          Start
                        </button>
                      )}
                      <button
                        disabled={busy}
                        onClick={() =>
                          confirm("End this session for everyone?") &&
                          run(async () => {
                            const res = await api.post("/sessions/end", {
                              sessionId: r.id,
                            });
                            set(
                              rooms.map((x) => (x.id === r.id ? res.data : x)),
                            );
                          })
                        }
                      >
                        End
                      </button>
                    </>
                  )}
                  <a className="text-blue-700" href={"/session/" + r.id}>
                    {r.status === "ENDED"
                      ? "View details"
                      : mentor
                        ? "Open"
                        : "Rejoin"}
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
        {toast && <aside className="toast">{toast}</aside>}
        {modal && (
          <Dialog close={close}>
            <form onSubmit={submit}>
              <h2>{modal}</h2>
              <label>
                {modal === "Join session" ? "Invitation link" : "Session name"}
                <input
                  autoFocus
                  required
                  name="value"
                  maxLength={modal === "Join session" ? 512 : 80}
                />
              </label>
              {modal === "New session" && (
                <label>
                  Programming language
                  <Language value={language} change={change} />
                </label>
              )}
              {error && <p role="alert">{error}</p>}
              <div className="row justify-end">
                <button type="button" className="btn" onClick={close}>
                  Cancel
                </button>
                <button className="primary" disabled={busy}>
                  {modal === "Join session" ? modal : "Create session"}
                </button>
              </div>
            </form>
          </Dialog>
        )}
      </main>
    </>
  );
}
