import { useEffect, useState } from 'react';
import { authClient, getAuthConfigurationMessage, getAuthErrorMessage, isNeonAuthConfigured } from './auth-client';
import { AuthContext, type ApplicationUser, type AuthProviderProps } from './auth-context';

const apiUrl = (import.meta.env.VITE_API_URL?.trim() || 'http://localhost:3000').replace(/\/$/, '');

export function AuthProvider({ children }: AuthProviderProps) {
    const session = authClient.useSession();
    const [applicationUser, setApplicationUser] = useState<ApplicationUser | null>(null);
    const [isApplicationUserLoading, setIsApplicationUserLoading] = useState(false);
    const [applicationUserError, setApplicationUserError] = useState<string | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        const authUser = session.data?.user;
        const sessionToken = session.data?.session?.token;

        const syncApplicationUser = async () => {
            if (session.isPending) {
                return;
            }

            if (!authUser) {
                setApplicationUser(null);
                setApplicationUserError(null);
                setIsApplicationUserLoading(false);
                return;
            }

            setIsApplicationUserLoading(true);
            setApplicationUserError(null);

            try {
                const response = await fetch(`${apiUrl}/api/user/sync`, {
                    method: 'POST',
                    credentials: 'include',
                    signal: controller.signal,
                    headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : undefined,
                });
                const body = await response.json() as {
                    data?: ApplicationUser;
                    error?: { message?: string };
                };

                if (!response.ok || !body.data) {
                    throw new Error(body.error?.message || 'Application user synchronization failed.');
                }

                setApplicationUser(body.data);
            } catch (error) {
                if (!controller.signal.aborted) {
                    setApplicationUserError(getAuthErrorMessage(error));
                    setApplicationUser(null);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setIsApplicationUserLoading(false);
                }
            }
        };

        void syncApplicationUser();

        return () => controller.abort();
    }, [session.data?.session?.token, session.data?.user, session.isPending]);

    const logout = async () => {
        if (!isNeonAuthConfigured) {
            throw new Error(getAuthConfigurationMessage());
        }

        const result = await authClient.signOut();

        if (result.error) {
            throw new Error(getAuthErrorMessage(result.error));
        }
    };

    return (
        <AuthContext.Provider
            value={{
                user: session.data?.user ?? null,
                applicationUser,
                isLoading: session.isPending,
                isApplicationUserLoading,
                applicationUserError,
                isConfigured: isNeonAuthConfigured,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}
