import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import api, { getToken, setToken, setUnauthorizedHandler } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitialized, setIsInitialized] = useState(false);

  const clearSession = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setIsInitialized(true);
      return null;
    }
    try {
      const me = await api.get('/api/auth/me');
      setUser(me);
      return me;
    } catch {
      setToken(null);
      setUser(null);
      return null;
    } finally {
      setIsInitialized(true);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (email, password) => {
    const res = await api.post('/api/auth/login', { email, password });
    setToken(res.accessToken);
    setUser(res.user);
    setIsInitialized(true);
    return res.user;
  }, []);

  const register = useCallback(async (displayName, email, password) => {
    const res = await api.post('/api/auth/register', { displayName, email, password });
    setToken(res.accessToken);
    setUser(res.user);
    setIsInitialized(true);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getToken()) {
        await api.post('/api/auth/logout');
      }
    } catch {
      /* best-effort logout */
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateProfile = useCallback(async (payload) => {
    const updated = await api.patch('/api/auth/profile', payload);
    setUser(updated);
    return updated;
  }, []);

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    return api.patch('/api/auth/password', { currentPassword, newPassword });
  }, []);

  const deleteAccount = useCallback(async () => {
    await api.delete('/api/auth/account');
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      isLoggedIn: Boolean(user),
      isAdmin: user?.role === 'admin',
      isInitialized,
      login,
      register,
      logout,
      refreshUser,
      updateProfile,
      changePassword,
      deleteAccount,
    }),
    [user, isInitialized, login, register, logout, refreshUser, updateProfile, changePassword, deleteAccount],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
