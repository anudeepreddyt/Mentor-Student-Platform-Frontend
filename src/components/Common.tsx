"use client";
import { useState, useEffect } from "react";
import { SquareTerminal, ChevronDown, X } from "lucide-react";
import { refresh, logout, languages, User } from "../services/api";
export function Logo() {
  return (
    <a className="brand" href="/">
      <SquareTerminal size={25} />
      CodeRoom
    </a>
  );
}
export function Header({ user }: { user?: User }) {
  return (
    <header className="bar">
      <Logo />
      <div className="grow" />
      {user ? (
        <>
          <a href="/dashboard">Sessions</a>
          <details>
            <summary>
              {user.fullName}
              <ChevronDown size={15} />
            </summary>
            <div className="menu">
              <a href="/profile">Profile</a>
              <button
                onClick={() =>
                  logout().catch(() => alert("Couldn’t sign out. Try again."))
                }
              >
                Sign out
              </button>
            </div>
          </details>
        </>
      ) : (
        <>
          <a href="/login">Sign in</a>
          <a href="/register" className="primary">
            Get started
          </a>
        </>
      )}
    </header>
  );
}
export function Gate({ children }: { children: (u: User) => React.ReactNode }) {
  const [user, set] = useState<User>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    refresh()
      .then(set)
      .catch((e) => {
        if (e.response?.status === 401)
          location.replace(
            "/login?next=" +
              encodeURIComponent(location.pathname + location.search),
          );
        else fail(true);
      });
  }, []);
  return user ? (
    children(user)
  ) : (
    <div className="center">
      {failed ? (
        <button onClick={() => location.reload()}>
          Couldn’t connect. Retry
        </button>
      ) : (
        "Loading…"
      )}
    </div>
  );
}
export function Language({
  value,
  change,
  disabled,
}: {
  value: string;
  change: (l: string) => void;
  disabled?: boolean;
}) {
  return (
    <select
      aria-label="Programming language"
      value={value}
      disabled={disabled}
      onChange={(e) => change(e.target.value)}
    >
      {Object.entries(languages).map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}
export function Dialog({
  close,
  children,
}: {
  close: () => void;
  children: React.ReactNode;
}) {
  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={close}
    >
      <button className="close" aria-label="Close" onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  );
}
