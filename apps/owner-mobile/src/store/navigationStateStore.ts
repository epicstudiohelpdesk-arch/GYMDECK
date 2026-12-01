import { create } from 'zustand';
import { GymMemberSummary } from '../types';

export type PendingMemberTarget = Pick<GymMemberSummary, 'id'> & Partial<GymMemberSummary>;

interface NavigationState {
  activeCategory: string | null;
  setActiveCategory: (cat: string | null) => void;
  pendingOpenAddMember: boolean;
  setPendingOpenAddMember: (pending: boolean) => void;
  pendingViewMember: PendingMemberTarget | null;
  setPendingViewMember: (member: PendingMemberTarget | null) => void;
}

export const useNavigationStateStore = create<NavigationState>((set) => ({
  activeCategory: null,
  setActiveCategory: (cat) => set({ activeCategory: cat }),
  pendingOpenAddMember: false,
  setPendingOpenAddMember: (pending) => set({ pendingOpenAddMember: pending }),
  pendingViewMember: null,
  setPendingViewMember: (member) => set({ pendingViewMember: member }),
}));
