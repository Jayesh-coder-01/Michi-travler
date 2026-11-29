import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { JOURNEYS as INITIAL_JOURNEYS } from '../data/journeys';
import { apiFetch } from '../lib/api';

const AppStateContext = createContext(null);

export function AppStateProvider({ children }) {
  const [dark, setDark] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('michi-theme') === 'dark';
  });

  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [journeys, setJourneys] = useState(INITIAL_JOURNEYS);
  const [stats, setStats] = useState({ users: 5, journeys: 5, stops: 15 });
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
      localStorage.setItem('michi-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('michi-theme', 'light');
    }
  }, [dark]);

  const showToast = useCallback((message) => {
    setToast(message);
    setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2800);
  }, []);

  const refreshJourneys = useCallback(async () => {
    try {
      const data = await apiFetch('/api/journeys?limit=12');
      if (Array.isArray(data.items)) {
        setJourneys(data.items);
      }
    } catch {
      // Keep fallback seed journeys if backend is offline
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiFetch('/api/auth/me');
      setUser(data.user || null);
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
    refreshJourneys();
    apiFetch('/api/stats')
      .then((d) => setStats(d))
      .catch(() => {});
  }, [refreshAuth, refreshJourneys]);

  const toggleTheme = () => setDark((prev) => !prev);

  const register = async (payload) => {
    const data = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: payload,
    });
    setUser(data.user);
    await refreshJourneys();
    showToast(`Welcome to MICHI, ${data.user.name.split(' ')[0]}!`);
    return data.user;
  };

  const login = async (payload) => {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: payload,
    });
    setUser(data.user);
    await refreshJourneys();
    showToast(`Welcome back, ${data.user.name.split(' ')[0]}`);
    return data.user;
  };

  const logout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
    await refreshJourneys();
    showToast('Signed out');
  };

  const updateProfile = async (updates) => {
    const data = await apiFetch('/api/users/me/profile', {
      method: 'PUT',
      body: updates,
    });
    setUser(data.user);
    await refreshJourneys();
    showToast('Profile updated');
    return data.user;
  };

  const toggleBookmark = async (id) => {
    if (!user) {
      showToast('Sign in to save paths to your atlas');
      return null;
    }
    const prevJourneys = journeys;
    setJourneys((list) =>
      list.map((j) =>
        j.id === id ? { ...j, isBookmarked: !j.isBookmarked } : j
      )
    );
    try {
      const res = await apiFetch(
        `/api/journeys/${encodeURIComponent(id)}/bookmark`,
        { method: 'POST' }
      );
      showToast(
        res.bookmarked ? 'Saved to your atlas' : 'Removed from saved paths'
      );
      return res;
    } catch (err) {
      setJourneys(prevJourneys);
      showToast(err.message);
      return null;
    }
  };

  const toggleLike = async (id) => {
    if (!user) {
      showToast('Sign in to like journeys');
      return null;
    }
    const prevJourneys = journeys;
    setJourneys((list) =>
      list.map((j) => {
        if (j.id !== id) return j;
        const nextLiked = !j.isLiked;
        const nextCount = Math.max(0, (j.likesCount || 0) + (nextLiked ? 1 : -1));
        return {
          ...j,
          isLiked: nextLiked,
          likesCount: nextCount,
          likes:
            nextCount >= 1000
              ? `${(nextCount / 1000).toFixed(1).replace(/\.0$/, '')}k`
              : String(nextCount),
        };
      })
    );
    try {
      const res = await apiFetch(`/api/journeys/${encodeURIComponent(id)}/like`, {
        method: 'POST',
      });
      setJourneys((list) =>
        list.map((j) =>
          j.id === id
            ? {
                ...j,
                isLiked: res.liked,
                likesCount: res.likesCount,
                likes: res.likes,
              }
            : j
        )
      );
      return res;
    } catch (err) {
      setJourneys(prevJourneys);
      showToast(err.message);
      return null;
    }
  };

  const toggleFollow = async (handle) => {
    if (!user) {
      showToast('Sign in to follow travellers');
      return null;
    }
    const res = await apiFetch(
      `/api/users/${encodeURIComponent(handle)}/follow`,
      { method: 'POST' }
    );
    showToast(res.following ? `Following ${handle}` : `Unfollowed ${handle}`);
    return res;
  };

  const createJourney = async (payload) => {
    const data = await apiFetch('/api/journeys', {
      method: 'POST',
      body: payload,
    });
    await refreshJourneys();
    showToast(
      data.journey.status === 'draft'
        ? 'Draft saved to your studio'
        : 'Journey published to MICHI!'
    );
    return data.journey;
  };

  const updateJourney = async (id, payload) => {
    const data = await apiFetch(`/api/journeys/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    });
    await refreshJourneys();
    showToast('Journey updated');
    return data.journey;
  };

  const deleteJourney = async (id) => {
    await apiFetch(`/api/journeys/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    await refreshJourneys();
    showToast('Journey deleted');
  };

  return (
    <AppStateContext.Provider
      value={{
        dark,
        toggleTheme,
        user,
        isSignedIn: Boolean(user),
        authLoading,
        refreshAuth,
        register,
        login,
        logout,
        updateProfile,
        journeys,
        refreshJourneys,
        stats,
        createJourney,
        updateJourney,
        deleteJourney,
        toggleBookmark,
        toggleLike,
        toggleFollow,
        showToast,
      }}
    >
      {children}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--border)] bg-[var(--foreground)] px-5 py-2.5 text-xs font-bold text-[var(--background)] shadow-xl"
        >
          {toast}
        </div>
      )}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}
