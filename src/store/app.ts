import { create } from 'zustand'
import type { CaseItem, WindowKey } from '../types'

interface AppState {
  currentWindow: WindowKey
  setCurrentWindow: (w: WindowKey) => void
  currentCase: CaseItem | null
  setCurrentCase: (c: CaseItem | null) => void
  refreshTrigger: number
  triggerRefresh: () => void
}

export const useAppStore = create<AppState>((set) => ({
  currentWindow: 'cases',
  setCurrentWindow: (w) => set({ currentWindow: w }),
  currentCase: null,
  setCurrentCase: (c) => set({ currentCase: c }),
  refreshTrigger: 0,
  triggerRefresh: () => set((s) => ({ refreshTrigger: s.refreshTrigger + 1 })),
}))
