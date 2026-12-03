import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { clearSession, loadSession, saveSession } from '../lib/sessionStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // The token and the user always change together, so they're one piece of state.
  const [session, setSession] = useState(null);
  // True until the saved session has been read. Until then, nobody knows which screens to show.
  const [isRestoring, setIsRestoring] = useState(true);

  useEffect(() => {
    restoreSession();
  }, []);

  async function restoreSession() {
    const saved = await loadSession();

    if (saved) {
      try {
        // Ask the server whether the saved token still works, and who it belongs to now.
        const { user } = await apiRequest('/auth/me', { token: saved.token });
        await startSession({ token: saved.token, user });
      } catch (error) {
        if (error.status === 401) {
          // The server rejected the token: it expired, it was changed, or the user is gone.
          await clearSession();
        } else {
          // The server couldn't answer. That says nothing about the token, so keep the session.
          setSession(saved);
        }
      }
    }

    setIsRestoring(false);
  }

  // Signing in and registering both end here: keep the session in state, and save it.
  async function startSession({ token, user }) {
    setSession({ token, user });
    await saveSession({ token, user });
  }

  async function signIn({ email, password }) {
    const { token, user } = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    await startSession({ token, user });
  }

  async function register({ name, email, password }) {
    const { token, user } = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name, email, password },
    });
    await startSession({ token, user });
  }

  async function signOut() {
    setSession(null);
    await clearSession();
  }

  const value = {
    token: session?.token ?? null,
    user: session?.user ?? null,
    isSignedIn: session !== null,
    isRestoring,
    signIn,
    register,
    signOut,
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
}
