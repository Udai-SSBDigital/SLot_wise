import type {
  AvailableSlot,
  Booking,
  OwnedSlot,
  Page,
  Provider,
  Role,
  Session,
  Slot,
  User,
} from "../types";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const SESSION_KEY = "slotwise.session";

// Handles the shared API envelope, authentication header and network errors in one place.
// Protected 401 responses notify the auth context so an expired session is cleared globally.
async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, { ...options, headers });
  } catch {
    throw new ApiError(0, "Unable to reach the server. Please try again.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) {
    if (res.status === 401 && token)
      window.dispatchEvent(new Event("slotwise:expired"));
    throw new ApiError(
      res.status,
      body?.error || "The request could not be completed.",
    );
  }
  return body.data as T;
}

// Builds JSON request options without repeating serialization at every endpoint.
const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

// This object is the frontend's typed contract with the backend API.
export const api = {
  login: (email: string, password: string, role: Role) =>
    request<Session>("/auth/login", json("POST", { email, password, role })),
  register: (name: string, email: string, password: string, role: Role) =>
    request<Session>(
      "/auth/register",
      json("POST", { name, email, password, role }),
    ),
  me: (token: string) => request<User>("/auth/me", {}, token),
  providers: (token: string) =>
    request<Provider[]>("/slots/providers", {}, token),
  available: (token: string, page: number, providerId: string) =>
    request<Page<AvailableSlot>>(
      `/slots/available?${new URLSearchParams({ page: String(page), ...(providerId ? { providerId } : {}) })}`,
      {},
      token,
    ),
  ownSlots: (token: string, page: number) =>
    request<Page<OwnedSlot>>(`/slots/mine?page=${page}`, {}, token),
  createSlot: (token: string, startsAt: string, endsAt: string) =>
    request<Slot>("/slots", json("POST", { startsAt, endsAt }), token),
  withdraw: (token: string, id: string) =>
    request<Slot>(`/slots/${id}`, { method: "DELETE" }, token),
  book: (token: string, slotId: string) =>
    request<Booking>("/bookings", json("POST", { slotId }), token),
  bookings: (token: string, page: number) =>
    request<Page<Booking>>(`/bookings/mine?page=${page}`, {}, token),
  cancel: (token: string, id: string) =>
    request<Booking>(`/bookings/${id}/cancel`, { method: "PATCH" }, token),
};
export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong.";
