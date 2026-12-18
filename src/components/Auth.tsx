"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Logo } from "./Common";
import { login, register, errorText } from "../services/api";
export default function Auth({ signup = false }: { signup?: boolean }) {
  const [busy, set] = useState(false),
    [error, fail] = useState(""),
    [show, toggle] = useState(false);
  const title = signup ? "Create account" : "Sign in";
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    const { email, password, confirm, fullName, role } = data;
    if (signup && confirm !== password) return fail("Passwords don’t match.");
    if (new TextEncoder().encode(password).length > 72)
      return fail("Choose a shorter password (up to 72 bytes).");
    set(true);
    fail("");
    try {
      if (signup) await register({ email, password, fullName, role });
      await login(email, password);
      const next = new URLSearchParams(location.search).get("next") || "";
      location.replace(
        /^\/(join\/[\w-]+|session\/[\w-]+|dashboard(\?(join|new)=1)?)$/.test(
          next,
        )
          ? next
          : "/dashboard",
      );
    } catch (e) {
      fail(errorText(e, signup ? "register" : ""));
      set(false);
    }
  }
  return (
    <main className="center">
      <form className="panel" onSubmit={submit}>
        <Logo />
        <h1>{title}</h1>
        {signup && (
          <label>
            Full name
            <input
              required
              maxLength={80}
              name="fullName"
              autoComplete="name"
            />
          </label>
        )}
        <label>
          Email address
          <input
            required
            type="email"
            maxLength={254}
            name="email"
            autoComplete="email"
          />
        </label>
        <label>
          Password
          <span className="relative block">
            <input
              required
              className="pr-12"
              type={show ? "text" : "password"}
              minLength={8}
              name="password"
              autoComplete={signup ? "new-password" : "current-password"}
            />
            <button
              aria-label="Show or hide password"
              className="eye"
              type="button"
              onClick={() => toggle(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          </span>
        </label>
        {signup && (
          <>
            <label>
              Confirm password
              <input
                required
                name="confirm"
                autoComplete="new-password"
                type={show ? "text" : "password"}
              />
            </label>
            <label>
              I’m a
              <select name="role">
                <option value="STUDENT">Student</option>
                <option value="MENTOR">Mentor</option>
              </select>
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary w-full" disabled={busy}>
          {busy ? "Please wait…" : title}
        </button>
        <a
          className="text-blue-700 text-center"
          href={signup ? "/login" : "/register"}
          onClick={(e) => {
            e.preventDefault();
            location.assign(e.currentTarget.pathname + location.search);
          }}
        >
          {signup ? "Already registered? Sign in" : "Create account"}
        </a>
      </form>
    </main>
  );
}
