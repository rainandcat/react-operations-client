import { useHttp } from '@/services/httpTransport';
import { create, type StateCreator } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { DemoClientSession } from './demoAuth';

interface ClientSessionState {
  session: DemoClientSession | null;
  signIn: (session: DemoClientSession) => void;
  signOut: () => void;
}

const sessionState: StateCreator<ClientSessionState> = (set) => ({
  session: null,
  signIn: (session) => set({ session }),
  signOut: () => set({ session: null })
});

export const useClientSession = useHttp
  ? create(sessionState)
  : create<ClientSessionState>()(
      persist(sessionState, {
        name: 'operations-client-demo-session',
        storage: createJSONStorage(() => sessionStorage),
        partialize: (state) => ({ session: state.session })
      })
    );
