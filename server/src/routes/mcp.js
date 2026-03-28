import { Router } from 'express';
import chalk from 'chalk';
import { getTransport, createSession, isInitializeRequest } from '../mcp/server/index.js';

const router = Router();

/**
 * POST /mcp - 处理客户端到服务端的通信
 */
router.post('/', async (req, res) => {
    const sessionId = req.headers['mcp-session-id'];
    console.log(chalk.cyan('mcp-session-id'), sessionId);
    let transport = getTransport(sessionId);

    if (transport) {
        // 复用已有 transport
    } else if (!sessionId && isInitializeRequest(req.body)) {
        // 新的初始化请求
        transport = await createSession();
    } else {
        res.status(400).json({
            jsonrpc: '2.0',
            error: {
                code: -32000,
                message: 'Bad Request: No valid session ID provided',
            },
            id: null,
        });
        return;
    }

    await transport.handleRequest(req, res, req.body);
});

/**
 * GET /mcp - SSE 通知通道
 */
router.get('/', async (req, res) => {
    const sessionId = req.headers['mcp-session-id'];
    const transport = getTransport(sessionId);
    if (!transport) {
        res.status(400).send('Invalid or missing session ID');
        return;
    }
    await transport.handleRequest(req, res);
});

/**
 * DELETE /mcp - 终止会话
 */
router.delete('/', async (req, res) => {
    const sessionId = req.headers['mcp-session-id'];
    const transport = getTransport(sessionId);
    if (!transport) {
        res.status(400).send('Invalid or missing session ID');
        return;
    }
    await transport.handleRequest(req, res);
});

export default router;