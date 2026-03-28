import { randomUUID } from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import chalk from 'chalk';
import { registerTools } from './tools/index.js';

// 存储 transport 会话
const transports = {};

/**
 * 创建并配置 MCP Server 实例
 */
function createMcpServer() {
    const server = new McpServer({
        name: 'gen-ai-agent',
        version: '1.0.0',
    });

    registerTools(server);

    return server;
}

/**
 * 获取当前活跃会话数
 */
export function getSessionCount() {
    return Object.keys(transports).length;
}

/**
 * 根据 sessionId 获取已有 transport
 */
export function getTransport(sessionId) {
    return sessionId ? transports[sessionId] : undefined;
}

/**
 * 判断是否为 MCP 初始化请求
 */
export { isInitializeRequest };

/**
 * 创建新的 MCP 会话（transport + server）
 * @returns {StreamableHTTPServerTransport}
 */
export async function createSession() {
    const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (newSessionId) => {
            transports[newSessionId] = transport;
            console.log(chalk.green(`✅ New MCP session: ${newSessionId}`));
        }
    });

    transport.onclose = () => {
        if (transport.sessionId) {
            delete transports[transport.sessionId];
            console.log(chalk.yellow(`❌ Session closed: ${transport.sessionId}`));
        }
    };

    const server = createMcpServer();
    await server.connect(transport);

    return transport;
}