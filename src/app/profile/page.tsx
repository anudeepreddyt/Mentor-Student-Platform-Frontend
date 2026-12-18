"use client";
import { Gate, Header } from "../../components/Common";
import { api, errorText } from "../../services/api";
import { useState } from "react";
export default function Page() {
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  return (
    <Gate>
      {(u) => (
        <>
          <Header user={u} />
          <form
            className="panel mx-auto mt-16"
            onSubmit={async (e) => {
              e.preventDefault();
              wait(true);
              try {
                await api.put("/users/profile", {
                  fullName: new FormData(e.currentTarget).get("fullName"),
                });
                location.assign("/dashboard");
              } catch (e) {
                fail(errorText(e));
                wait(false);
              }
            }}
          >
            <h1>Profile</h1>
            <p>
              {u.email} · {u.role.toLowerCase()}
            </p>
            <label>
              Full name
              <input
                name="fullName"
                defaultValue={u.fullName}
                required
                maxLength={80}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="primary">
              Save changes
            </button>
          </form>
        </>
      )}
    </Gate>
  );
}
