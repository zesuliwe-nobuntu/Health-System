import { create } from 'zustand';

type AppState = {
  isSidebarOpen: boolean;
  selectedCaseId: string | null;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  selectCase: (caseId: string | null) => void;
};

// This store is for small shared interface state, not API response data.
export const useAppStore = create<AppState>((set) => ({
  isSidebarOpen: false,
  selectedCaseId: null,
  setSidebarOpen: (open) => set({ isSidebarOpen: open }),
  toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
  selectCase: (caseId) => set({ selectedCaseId: caseId }),
}));
