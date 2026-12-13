import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { api, getToken, setToken } from '@/api/client';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);

  const checkUserAuth = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setIsAuthenticated(false);
      setIsLoadingAuth(false);
      setAuthChecked(true);
      return;
    }
    setIsLoadingAuth(true);
    try {
      const { user: me } = await api.get('/auth/me');
      setUser(me);
      setIsAuthenticated(true);
    } catch (err) {
      // Ne déconnecter que sur un token réellement invalide, pas sur une
      // simple panne réseau du serveur.
      if (err?.status === 401 || err?.status === 403) {
        setToken(null);
        setUser(null);
        setIsAuthenticated(false);
      }
    } finally {
      setIsLoadingAuth(false);
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    checkUserAuth();
  }, [checkUserAuth]);

  const login = async (email, password) => {
    const { token, user: me } = await api.post('/auth/login', { email, password });
    setToken(token);
    setUser(me);
    setIsAuthenticated(true);
    return me;
  };

  const register = async (email, password) => {
    const { token, user: me } = await api.post('/auth/register', { email, password });
    setToken(token);
    setUser(me);
    setIsAuthenticated(true);
    return me;
  };

  const logout = (shouldRedirect = true) => {
    setToken(null);
    setUser(null);
    setIsAuthenticated(false);
    if (shouldRedirect) {
      window.location.assign('/');
    }
  };

  const navigateToLogin = () => {
    window.location.assign('/login');
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      isLoadingAuth,
      isLoadingPublicSettings: false,
      authError: null,
      appPublicSettings: null,
      authChecked,
      logout,
      navigateToLogin,
      checkUserAuth,
      login,
      register,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
