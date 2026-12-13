import { authClient, getAuthConfigurationMessage, getAuthErrorMessage, isNeonAuthConfigured } from './auth-client';
import { AuthContext, type AuthProviderProps } from './auth-context';

export function AuthProvider({ children }: AuthProviderProps) {
    const session = authClient.useSession();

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
                isLoading: session.isPending,
                isConfigured: isNeonAuthConfigured,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}
