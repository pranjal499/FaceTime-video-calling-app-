import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { RoomManager } from '../managers/RoomManager.js';
import { MediaResourceManager } from './media.resources.js';
import { socketAuthMiddleware } from './socket.auth.js';
import { registerSocketHandlers } from './socket.handlers.js';
import { socketConnectionRateLimit } from './socket.limits.js';

export function createRealtimeServer(httpServer: HttpServer) {
    const io = new Server(httpServer, {
        cors: {
            origin: process.env.FRONTEND_URL?.trim() || false,
            credentials: true,
        },
    });
    const roomManager = new RoomManager();
    const mediaManager = new MediaResourceManager();

    io.use(socketConnectionRateLimit);
    io.use(socketAuthMiddleware);
    io.on('connection', (socket) => {
        registerSocketHandlers(socket, roomManager, undefined, mediaManager);
    });

    return { io, roomManager, mediaManager };
}
