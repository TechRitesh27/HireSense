import React, { createContext, useContext, useState, useCallback } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('hiresense_token'));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('hiresense_user');
    return saved ? JSON.parse(saved) : null;
  });

  const loginUser = useCallback((token, userData) => {
    localStorage.setItem('hiresense_token', token);
    localStorage.setItem('hiresense_user', JSON.stringify(userData));
    setToken(token);
    setUser(userData);
  }, []);

  const logoutUser = useCallback(() => {
    localStorage.removeItem('hiresense_token');
    localStorage.removeItem('hiresense_user');
    setToken(null);
    setUser(null);
  }, []);

  const updateUser = useCallback((userData) => {
    localStorage.setItem('hiresense_user', JSON.stringify(userData));
    setUser(userData);
  }, []);

  const isAuthenticated = Boolean(token);
  const role = user?.role || null;
  const permissions = user?.permissions || null;

  const hasPermission = useCallback((perm) => {
    if (!perm) return true;
    if (Array.isArray(permissions)) {
      return permissions.includes(perm);
    }
    return role === 'COMPANY_ADMIN';
  }, [permissions, role]);

  const hasAnyPermission = useCallback((perms = []) => {
    if (!perms.length) return true;
    return perms.some((p) => hasPermission(p));
  }, [hasPermission]);

  return (
    <AuthContext.Provider value={{
      token, user, role, permissions, isAuthenticated,
      loginUser, logoutUser, updateUser, hasPermission, hasAnyPermission,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
