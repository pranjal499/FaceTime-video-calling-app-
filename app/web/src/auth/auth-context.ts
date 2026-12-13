import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

export type AuthContextValue = {
    user: { name?: string | null; email?: string | null } | null;
    isLoading: boolean;
    isConfigured: boolean;
    logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error('useAuth must be used inside AuthProvider.');
    }

    return context;
}

export type AuthProviderProps = { children: ReactNode };
