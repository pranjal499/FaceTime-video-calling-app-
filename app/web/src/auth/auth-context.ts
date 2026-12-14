import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

export type AuthContextValue = {
    user: { name?: string | null; email?: string | null } | null;
    applicationUser: ApplicationUser | null;
    isLoading: boolean;
    isApplicationUserLoading: boolean;
    applicationUserError: string | null;
    isConfigured: boolean;
    logout: () => Promise<void>;
};

export type ApplicationUser = {
    id: string;
    username: string | null;
    displayName: string | null;
    avatarUrl: string | null;
    createdAt: string;
    updatedAt: string;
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
