import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  apiErrorMessage,
  fetchMe,
  login as apiLogin,
  logout as apiLogout,
  register as apiRegister,
  restoreSession,
  setAccessToken,
  type AuthUser,
  type RegisterInput,
} from "../lib/api";

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Provides authentication state and actions to the component tree. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const me = await fetchMe();
    setUser(me);
    return me;
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const token = await restoreSession();
        if (!token) {
          if (active) setIsLoading(false);
          return;
        }
        await loadUser();
      } catch {
        setAccessToken(null);
        setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void bootstrap();

    const onUnauthorized = () => setUser(null);
    window.addEventListener("accessloop:unauthorized", onUnauthorized);
    return () => {
      active = false;
      window.removeEventListener("accessloop:unauthorized", onUnauthorized);
    };
  }, [loadUser]);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await apiLogin(email, password);
      setAccessToken(result.accessToken);
      return loadUser();
    },
    [loadUser],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const result = await apiRegister(input);
      setAccessToken(result.accessToken);
      await loadUser();
    },
    [loadUser],
  );

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } catch {
      /* clearing local state is enough even if the server call fails */
    }
    setAccessToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    await loadUser();
  }, [loadUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, isLoading, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Returns the auth context, throwing when used outside its provider. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

/** Re-exported for callers that only need the error mapper. */
export { apiErrorMessage };
