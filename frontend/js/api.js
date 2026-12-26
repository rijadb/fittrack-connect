/** Same-origin REST client. Bearer token is never sent to third-party services. */
const TOKEN_KEY = "fittrack-jwt";
const USER_KEY = "fittrack-user";
export const session = {
  token: () => sessionStorage.getItem(TOKEN_KEY),
  user: () => {
    try {
      return JSON.parse(sessionStorage.getItem(USER_KEY) || "null");
    } catch {
      return null;
    }
  },
  save: ({ token, user }) => {
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  updateUser: (user) => sessionStorage.setItem(USER_KEY, JSON.stringify(user)),
  clear: () => {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  },
};
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}
export async function api(path, { method = "GET", body } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (session.token()) headers.Authorization = `Bearer ${session.token()}`;
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      "Unable to connect to FitTrack API. Is the PHP server running?",
      0,
    );
  }
  let result;
  try {
    result = await response.json();
  } catch {
    result = null;
  }
  if (!response.ok) {
    const message = result?.error || `HTTP ${response.status}`;
    if (response.status === 401 && !path.startsWith("/auth/login")) {
      session.clear();
      if (!["#/login", "#/register"].includes(location.hash))
        location.hash = "#/login";
    }
    throw new ApiError(message, response.status);
  }
  return result;
}
