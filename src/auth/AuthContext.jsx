import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { getCurrentUser, loginUser, registerUser } from "../api/auth";
import { clearAuthSession, getAccessToken, setAccessToken } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const isAuthenticated = Boolean(user);
  const isGuest = !isAuthenticated;

  const refreshUser = useCallback(async () => {
    const token = getAccessToken();

    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return null;
    }

    try {
      setAuthLoading(true);
      const currentUser = await getCurrentUser();
      setUser(currentUser);
      return currentUser;
    } catch (error) {
      console.error(error);
      clearAuthSession();
      setUser(null);
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearAuthSession();
      setUser(null);
      setAuthLoading(false);
    };

    window.addEventListener("auth:unauthorized", handleUnauthorized);

    return () => {
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
    };
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const data = await loginUser({ email, password });

    setAccessToken(data.access_token);
    setUser(data.user);

    return data.user;
  }, []);

  const register = useCallback(async ({ email, password, display_name }) => {
    const data = await registerUser({
      email,
      password,
      display_name: display_name || null,
    });

    setAccessToken(data.access_token);
    setUser(data.user);

    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearAuthSession();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      authLoading,
      isAuthenticated,
      isGuest,
      login,
      register,
      logout,
      refreshUser,
    }),
    [
      user,
      authLoading,
      isAuthenticated,
      isGuest,
      login,
      register,
      logout,
      refreshUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);

  if (!value) {
    throw new Error("useAuth должен использоваться внутри AuthProvider");
  }

  return value;
}