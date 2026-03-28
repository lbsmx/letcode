import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import chalk from 'chalk';

let io = null;

/**
 * 初始化 Socket.IO 服务
 * @param {import('http').Server} httpServer - HTTP Server 实例
 */
export function initSocket(httpServer) {
    // 和普通的http请求共享同一个端口
    io = new Server(httpServer, {
        cors: { origin: '*' },
    });

    io.on('connection', (socket) => {
        // 解析 token，加入用户专属房间
        const token = socket.handshake.auth?.token;
        if (token) {
            try {
                const payload = jwt.verify(token, process.env.JWT_SECRET);
                socket.join(`user:${payload.userId}`);
                socket.userId = payload.userId;
            } catch { /* token 无效，不加入房间 */ }
        }

        console.log(chalk.green(`🔌 Client connected: ${socket.id} (user: ${socket.userId || 'anonymous'})`));
        socket.on('disconnect', () => {
            console.log(chalk.yellow(`🔌 Client disconnected: ${socket.id}`));
        });
    });

    return io;
}

/**
 * 获取 Socket.IO 实例（供其他模块推送事件）
 */
export function getIO() {
    if (!io) throw new Error('Socket.IO not initialized');
    return io;
}