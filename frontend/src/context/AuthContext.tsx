import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api, SESSION_KEY } from "../api/client";
import type { Session } from "../types";
interface AuthValue {
  session: Session | null;
  checking: boolean;
  signIn: (session: Session) => void;
  signOut: () => void;
}
const AuthContext = createContext<AuthValue | null>(null);

// Reads the tab-local session defensively because browser storage can contain invalid JSON
// or data written by an older version of the application.
function readSession(): Session | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
    return value?.token && value?.user?.role ? value : null;
  } catch {
    return null;
  }
}

// Owns authentication state, keeps it in sessionStorage for reloads and verifies a restored
// token with the backend before rendering protected pages.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(readSession);
  const [checking, setChecking] = useState(() => Boolean(session));
  const signOut = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
    setChecking(false);
  }, []);
  const signIn = useCallback((value: Session) => {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
    setSession(value);
    setChecking(false);
  }, []);
  useEffect(() => {
    const handler = () => signOut();
    window.addEventListener("slotwise:expired", handler);
    return () => window.removeEventListener("slotwise:expired", handler);
  }, [signOut]);
  useEffect(() => {
    const saved = readSession();
    if (!saved) return;
    let active = true;
    api
      .me(saved.token)
      .then((user) => {
        if (active) signIn({ ...saved, user });
      })
      .catch(() => {
        if (active) signOut();
      });
    return () => {
      active = false;
    };
  }, [signIn, signOut]);
  return (
    <AuthContext.Provider value={{ session, checking, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

// Gives components one safe access point and fails clearly if the provider was forgotten.
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("Missing AuthProvider");
  return value;
}
