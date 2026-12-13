import { BetterAuthReactAdapter } from '@neon/auth/react/adapters';
import { createAuthClient } from '@neon/auth';

const neonAuthUrl = import.meta.env.VITE_NEON_AUTH_URL?.trim() ?? '';

export const isNeonAuthConfigured = neonAuthUrl.length > 0;

export const authClient = createAuthClient(neonAuthUrl || 'http://localhost:3000', {
    adapter: BetterAuthReactAdapter(),
});

export function getAuthConfigurationMessage() {
    return 'Authentication is not configured yet. Add VITE_NEON_AUTH_URL to app/web/.env.';
}

export function getAuthErrorMessage(error: unknown) {
    if (error && typeof error === 'object' && 'message' in error) {
        const message = (error as { message?: unknown }).message;

        if (typeof message === 'string' && message.trim()) {
            return message;
        }
    }

    return 'Authentication could not be completed. Please try again.';
}
