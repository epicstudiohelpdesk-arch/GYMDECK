import { create } from 'zustand';

interface NavigationState {
  activeCategory: string | null;
  setActiveCategory: (cat: string | null) => void;
  pendingOpenAddMember: boolean;
  setPendingOpenAddMember: (pending: boolean) => void;
}

export const useNavigationStateStore = create<NavigationState>((set) => ({
  activeCategory: null,
  setActiveCategory: (cat) => set({ activeCategory: cat }),
  pendingOpenAddMember: false,
  setPendingOpenAddMember: (pending) => set({ pendingOpenAddMember: pending }),
}));
