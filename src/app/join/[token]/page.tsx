"use client";
import { useParams } from "next/navigation";
import { Gate, Logo } from "../../../components/Common";
import { api, errorText } from "../../../services/api";
import { useState, useEffect } from "react";
export default function Page() {
  return <Gate>{() => <Join />}</Gate>;
}
function Join() {
  const { token } = useParams<{ token: string }>();
  const [room, set] = useState<{ sessionName: string; mentor: string }>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    api
      .post("/sessions/preview", { token })
      .then((r) => set(r.data))
      .catch((e) => fail(errorText(e)));
  }, [token]);
  return (
    <main className="center">
      <div className="panel">
        <Logo />
        {room ? (
          <>
            <h1>{room.sessionName}</h1>
            <p>Hosted by {room.mentor}</p>
            <button
              className="primary"
              disabled={busy}
              onClick={async () => {
                wait(true);
                try {
                  const r = await api.post("/sessions/join", { token });
                  location.replace("/session/" + r.data.id);
                } catch (e) {
                  fail(errorText(e));
                  wait(false);
                }
              }}
            >
              Join session
            </button>
          </>
        ) : (
          !error && "Checking invitation…"
        )}
        {error && <p role="alert">{error}</p>}
        <a href="/dashboard">Back to sessions</a>
      </div>
    </main>
  );
}
