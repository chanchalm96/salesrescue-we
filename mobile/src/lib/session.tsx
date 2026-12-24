import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, setUnauthorizedHandler } from "./api";
import { unregisterOrderNotifications } from "./notifications";

export type SessionStore = {
  id: string;
  name: string;
  email: string;
  ownerName: string | null;
  phone: string | null;
  slug: string;
  apiKey?: string;
  platform?: string;
  platforms?: string[];
  dhakaAdvance?: number;
  outsideDhakaAdvance?: number;
  alsoFacebook?: boolean;
  courierBooking?: string | boolean | null;
  wooOrders?: boolean;
  autoWcOrder?: boolean;
  /** Path of the shop logo on the site, or null for none. */
  logoUrl?: string | null;
  impersonating?: boolean;
  /** "member" when a moderator is logged in: orders and the fraud check only. */
  role?: "owner" | "member";
  memberName?: string | null;
};

export function isMember(store: SessionStore | null | undefined): boolean {
  return store?.role === "member";
}

type SessionState = {
  /** undefined while the first check runs. */
  store: SessionStore | null | undefined;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  /** After signup or a password reset the server already logged the shop in. */
  accept: (store: SessionStore) => void;
};

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<SessionStore | null | undefined>(undefined);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ store: SessionStore | null }>("/api/auth/me");
      setStore(data.store);
    } catch {
      // Offline at start: keep the user on the login screen only if we never had a session.
      setStore((current) => (current === undefined ? null : current));
    }
  }, []);

  useEffect(() => {
    void refresh();
    setUnauthorizedHandler(() => setStore(null));
    return () => setUnauthorizedHandler(null);
  }, [refresh]);

  const login = useCallback(async (identifier: string, password: string) => {
    const data = await api<{ store: SessionStore }>("/api/auth/login", {
      body: { email: identifier, password },
    });
    setStore(data.store);
  }, []);

  const logout = useCallback(async () => {
    try {
      await unregisterOrderNotifications();
      await api("/api/auth/logout", { method: "POST", body: {} });
    } finally {
      setStore(null);
    }
  }, []);

  const accept = useCallback((next: SessionStore) => setStore(next), []);
  const value = useMemo(() => ({ store, login, logout, refresh, accept }), [store, login, logout, refresh, accept]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession outside SessionProvider");
  return value;
}
