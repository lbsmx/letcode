import './env.js';

import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import chalk from 'chalk';
import { getSessionCount } from './mcp/server/index.js';
import mcpRouter from './routes/mcp.js';
import chatRouter from './routes/chat.js';
import conversationRouter from './routes/conversation.js';
import codeRouter from './routes/code.js';
import authRouter from './routes/auth.js';
import problemRouter from './routes/problem.js';
import { requireAuth } from './middleware/auth.js';
import { connectDB } from './db.js';
import { initSocket } from './socket.js';

// 创建express实例和HTTP Server（供socket.io共享端口）
const app = express();
// createServer 返回一个 http.Server 实例，供 socket.io 使用
// app本身是一个函数 作为回调函数放入到createServer中，接管http服务
const httpServer = createServer(app);
const PORT = process.env.PORT || 3001;

// 中间件

// 允许跨域 响应头会加上 Access-Control-Allow-Origin: *
app.use(cors());
// 解析json格式的请求体
app.use(express.json());
// 解析 cookie
app.use(cookieParser());

// 公开路由（无需登录）
app.use('/api/auth', authRouter);
app.use('/api/problems', problemRouter);

// 挂载 MCP 路由（MCP 协议内部通信，无需用户认证）
app.use('/mcp', mcpRouter);

// 以下路由需要登录
app.use('/api', requireAuth, chatRouter);
app.use('/api/conversations', requireAuth, conversationRouter);
app.use('/api/code', requireAuth, codeRouter);

/**
 * 健康检查
 */
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        timestamp: new Date().toISOString(),
        sessions: getSessionCount()
    });
});

// 连接数据库后启动服务
connectDB().then(() => {
    initSocket(httpServer);
    httpServer.listen(PORT, () => {
        console.log(chalk.green(`🚀 MCP Server running on http://localhost:${PORT}`));
        console.log(chalk.cyan(`📡 MCP endpoint: http://localhost:${PORT}/mcp`));
        console.log(chalk.cyan(`🔌 WebSocket ready on http://localhost:${PORT}`));
    });
}).catch((err) => {
    console.error(chalk.red('❌ MongoDB connection failed:'), err.message);
    process.exit(1);
});