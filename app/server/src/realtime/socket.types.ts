export type SocketAuthData = {
    authUserId: string;
    sessionId?: string;
    transport: 'bearer' | 'cookie';
};

export type RealtimeSocket = {
    id: string;
    data: SocketAuthData;
    handshake: {
        auth?: Record<string, unknown>;
        headers: Record<string, string | string[] | undefined>;
    };
    on(event: string, listener: (...args: any[]) => void): unknown;
    emit(event: string, ...args: any[]): boolean;
    join(room: string): Promise<void> | void;
    leave(room: string): Promise<void> | void;
    to(room: string): { emit(event: string, ...args: any[]): boolean };
    disconnect(close?: boolean): void;
};
