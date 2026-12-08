
import { create } from 'zustand';

type UserRole = 'PATIENT' | 'CREW';

type AuthState = {
  accessToken: string | null;
  role: UserRole | null;
  isAuthenticated: boolean;

  setAuth: (accessToken: string, role: UserRole) => void;
  logout: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  role: null,
  isAuthenticated: false,

  setAuth: (accessToken, role) =>
    set({
      accessToken,
      role,
      isAuthenticated: true,
    }),

  logout: () =>
    set({
      accessToken: null,
      role: null,
      isAuthenticated: false,
    }),
}));
