import React, { createContext, useCallback, useEffect, useState } from "react";
import { authApi } from "../features/auth/api";
import { secureStore } from "../services/storage/secureStore";
import { setAuthToken, registerLogoutHandler } from "../services/http/client";

export const AuthContext = createContext(null);

const EMPTY = {
  isLoading: true,
  token: null,
  user: null,
  permissions: {},
  modules: [],
};

export function AuthProvider({ children }) {
  const [state, setState] = useState(EMPTY);

  // Déconnexion locale (utilisée aussi par l'intercepteur sur erreur 401)
  const logout = useCallback(async ({ remote = false } = {}) => {
    if (remote) {
      try {
        await authApi.logout();
      } catch (e) {
        /* on déconnecte quand même */
      }
    }
    setAuthToken(null);
    await secureStore.clear();
    setState({ ...EMPTY, isLoading: false });
  }, []);

  // Charge permissions + modules depuis le backend
  const loadProfile = useCallback(async () => {
    const [perms, mods] = await Promise.all([
      authApi.permissions(),
      authApi.modules(),
    ]);
    return {
      permissions: perms.permissions || {},
      modules: mods.modules || [],
    };
  }, []);

  // Au démarrage : on regarde s'il y a un token enregistré
  useEffect(() => {
    registerLogoutHandler(() => logout());

    (async () => {
      try {
        const [token, user] = await Promise.all([
          secureStore.getToken(),
          secureStore.getUser(),
        ]);
        if (!token || !user) {
          setState({ ...EMPTY, isLoading: false });
          return;
        }
        setAuthToken(token);
        try {
          const profile = await loadProfile();
          setState({ isLoading: false, token, user, ...profile });
        } catch (err) {
          if (err.status === 401) return; // l'intercepteur a déjà déconnecté
          // Problème réseau : on garde la session, les droits se rechargeront plus tard
          setState({
            isLoading: false,
            token,
            user,
            permissions: {},
            modules: [],
          });
        }
      } catch (e) {
        await logout();
      }
    })();
  }, [logout, loadProfile]);

  const login = useCallback(
    async (email, password) => {
      const { token, user } = await authApi.login(email, password);
      setAuthToken(token);
      await secureStore.setToken(token);
      await secureStore.setUser(user);
      const profile = await loadProfile();
      setState({ isLoading: false, token, user, ...profile });
    },
    [loadProfile],
  );

  // À appeler après avoir activé/désactivé un module, par exemple
  const refreshProfile = useCallback(async () => {
    const profile = await loadProfile();
    setState((s) => ({ ...s, ...profile }));
  }, [loadProfile]);

  return (
    <AuthContext.Provider value={{ ...state, login, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}
