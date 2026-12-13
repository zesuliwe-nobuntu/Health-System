
import { create } from 'zustand';

type AuthUser = {
  id: string;
  role: string;
  email: string;
  fullName: string;
  hospitalId: string | null;
  ambulanceId: string | null;
};

type AuthState = {
  accessToken: string | null;
  user: AuthUser | null;
  role: string | null;
  isAuthenticated: boolean;

  setAuth: (accessToken: string, user: AuthUser) => void;
  logout: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  role: null,
  isAuthenticated: false,

  setAuth: (accessToken, user) =>
    set({
      accessToken,
      user,
      role: user.role,
      isAuthenticated: true,
    }),

  logout: () =>
    set({
      accessToken: null,
      user: null,
      role: null,
      isAuthenticated: false,
    }),
}));
