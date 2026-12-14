import http from 'http';
import app from './app.js';
import { createRealtimeServer } from './realtime/socket.server.js';

const port = Number(process.env.SERVER_PORT ?? 3000);
const server = http.createServer(app);
createRealtimeServer(server);

server.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});
