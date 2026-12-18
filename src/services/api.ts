import axios from "axios";
export type User = {
  id: string;
  fullName: string;
  email: string;
  role: "MENTOR" | "STUDENT";
};
export type Room = {
  id: string;
  sessionName: string;
  mentor: string;
  student: string | null;
  language: string;
  createdAt: string;
  status: "WAITING" | "ACTIVE" | "ENDED";
  token: string | null;
};
export type Code = { code: string; language: string; revision: number };
export type Chat = {
  id: string;
  senderId: string;
  sender: string;
  message: string;
  createdAt: string;
};
export const languages = {
  java: "Java",
  python: "Python",
  javascript: "JavaScript",
  typescript: "TypeScript",
  c: "C",
  cpp: "C++",
  sql: "SQL",
  plaintext: "Plain text",
};
const baseURL = process.env.NEXT_PUBLIC_API_BASE_URL!;
const options = {
  baseURL,
  timeout: 15000,
  withCredentials: true,
  headers: { "X-Room-Client": "web" },
};
const auth = axios.create(options);
export const api = axios.create(options);
let token = "",
  expires = 0;
let renewing: Promise<User> | undefined;
function remember(data: { accessToken: string; user: User }) {
  token = data.accessToken;
  expires = Date.now() + 800000;
  return data.user;
}
export function refresh(): Promise<User> {
  if (!renewing) {
    const run = () => auth.post("/auth/refresh").then((r) => remember(r.data));
    renewing = (
      navigator.locks
        ? (async () => await navigator.locks.request("room-refresh", run))()
        : run()
    ).finally(() => {
      renewing = undefined;
    });
  }
  return renewing!;
}
export async function bearer() {
  if (Date.now() > expires) await refresh();
  return "Bearer " + token;
}
api.interceptors.request.use(async (c) => {
  c.headers.Authorization = await bearer();
  return c;
});
api.interceptors.response.use(
  (r) => r,
  async (e) => {
    if (e.response?.status === 401 && e.config && !e.config.retry) {
      e.config.retry = true;
      try {
        await refresh();
      } catch {
        token = "";
        expires = 0;
        location.replace("/login");
        throw e;
      }
      return api(e.config);
    }
    throw e;
  },
);
export async function login(email: string, password: string) {
  return remember((await auth.post("/auth/login", { email, password })).data);
}
export async function register(input: object) {
  await auth.post("/auth/register", input);
}
export async function logout() {
  await auth.post("/auth/logout");
  token = "";
  expires = 0;
  location.replace("/login");
}
export function errorText(e: unknown, context = "") {
  const s = axios.isAxiosError(e) ? e.response?.status : 0;
  return s === 400
    ? "Check your details and try again."
    : s === 401
      ? "Your email or password is incorrect."
      : s === 403
        ? "You don’t have access to this session."
        : s === 404
          ? "We couldn’t find this session."
          : s === 409
            ? context === "register"
              ? "This email is already registered."
              : "This session already has two participants."
            : s === 410
              ? "This invitation has expired or the session has ended."
              : "We couldn’t connect. Please try again.";
}
export const invite = (t: string) => location.origin + "/join/" + t;
