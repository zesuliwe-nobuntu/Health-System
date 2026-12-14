
import { create } from 'zustand';
import { deleteToken, deleteRefreshToken } from '../services/api/tokenStorage';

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
  logout: () => Promise<void>;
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

  logout: async () => {
    await deleteToken();
    await deleteRefreshToken();
    set({
      accessToken: null,
      user: null,
      role: null,
      isAuthenticated: false,
    });
  },
}));
