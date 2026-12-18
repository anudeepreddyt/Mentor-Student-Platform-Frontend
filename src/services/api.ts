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

export type Code = {
  code: string;
  language: string;
  revision: number;
};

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

// Route requests through the Next.js reverse proxy
const baseURL = "/api";

const options = {
  baseURL,
  timeout: 90000,
  withCredentials: true,
  headers: {
    "X-Room-Client": "web",
  },
};

// Authentication requests
const auth = axios.create(options);

// Protected API requests
export const api = axios.create(options);

// Store access token in memory
let token = "";
let expires = 0;

let renewing: Promise<User> | undefined;

// Save authentication details
function remember(data: {
  accessToken: string;
  user: User;
}): User {
  token = data.accessToken;
  expires = Date.now() + 800000;

  return data.user;
}

// Refresh access token
export function refresh(): Promise<User> {
  if (!renewing) {
    const run = async (): Promise<User> => {
      const response = await auth.post("/auth/refresh");

      return remember(response.data);
    };

    renewing = (
        typeof navigator !== "undefined" && navigator.locks
            ? (async () =>
                await navigator.locks.request("room-refresh", run))()
            : run()
    ).finally(() => {
      renewing = undefined;
    });
  }

  return renewing!;
}

// Get authorization token
export async function bearer(): Promise<string> {
  if (!token || Date.now() >= expires) {
    await refresh();
  }

  return "Bearer " + token;
}

// Request interceptor
api.interceptors.request.use(
    async (config) => {
      config.headers.Authorization = await bearer();

      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
);

// Response interceptor
api.interceptors.response.use(
    (response) => response,

    async (error) => {
      const originalRequest = error.config;

      if (
          error.response?.status === 401 &&
          originalRequest &&
          !originalRequest.retry
      ) {
        originalRequest.retry = true;

        try {
          await refresh();

          originalRequest.headers.Authorization =
              "Bearer " + token;

          return api(originalRequest);
        } catch (refreshError) {
          token = "";
          expires = 0;

          if (
              typeof window !== "undefined" &&
              window.location.pathname !== "/login" &&
              window.location.pathname !== "/register" &&
              axios.isAxiosError(refreshError) &&
              refreshError.response?.status === 401
          ) {
            window.location.replace("/login");
          }

          return Promise.reject(refreshError);
        }
      }

      return Promise.reject(error);
    }
);

// Login
export async function login(
    email: string,
    password: string
): Promise<User> {
  const response = await auth.post("/auth/login", {
    email: email.trim(),
    password,
  });

  return remember(response.data);
}

// Registration
export async function register(input: object): Promise<void> {
  await auth.post("/auth/register", input);
}

// Logout
export async function logout(): Promise<void> {
  await auth.post("/auth/logout");

  token = "";
  expires = 0;

  if (typeof window !== "undefined") {
    window.location.replace("/login");
  }
}

// User-friendly error messages
export function errorText(
    error: unknown,
    context = ""
): string {
  if (!axios.isAxiosError(error)) {
    return "Something went wrong. Please try again.";
  }

  if (error.code === "ECONNABORTED") {
    return "The request took too long. Please try again.";
  }

  if (!error.response) {
    return "Unable to connect. Please try again.";
  }

  const status = error.response.status;

  switch (status) {
    case 400:
      return "Check your details and try again.";

    case 401:
      return error.config?.url === "/auth/login"
          ? "Your email or password is incorrect."
          : "Your session has expired. Please sign in again.";

    case 403:
      return "You don't have permission to perform this action.";

    case 404:
      return "We couldn't find what you requested.";

    case 409:
      return context === "register"
          ? "This email is already registered."
          : "This session already has two participants.";

    case 410:
      return "This invitation has expired or the session has ended.";

    case 429:
      return "Too many requests. Please try again later.";

    case 500:
      return "Something went wrong. Please try again.";

    case 502:
    case 503:
    case 504:
      return "The service is temporarily unavailable. Please try again.";

    default:
      return "We couldn't connect. Please try again.";
  }
}

// Generate session invitation link
export const invite = (t: string): string => {
  return window.location.origin + "/join/" + t;
};