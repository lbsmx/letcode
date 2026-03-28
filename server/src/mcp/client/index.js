import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import chalk from 'chalk';

/**
 * MCP Client - 负责连接 MCP Server，获取工具列表，执行工具调用
 */
class McpClient {
    constructor(serverUrl) {
        // MCP Server 的地址
        this.serverUrl = serverUrl;
        // SDK Client 实例
        this.client = null;
        // 传输层实例
        this.transport = null;
        // 缓存的工具列表
        this.tools = [];
        // 连接状态
        this.connected = false;
    }

    /**
     * 连接到 MCP Server
     */
    async connect() {
        if (this.connected) return;

        this.client = new Client({
            name: 'gen-ai-mcp-client',
            version: '1.0.0',
        });

        this.transport = new StreamableHTTPClientTransport(
            new URL(this.serverUrl)
        );

        /**
         * 在这里 client向server发送了初始化的rpc请求
         * 类似下面这样
         * {
                "jsonrpc": "2.0",
                "id": 1,
                "method": "initialize",
                "params": {
                    "protocolVersion": "2024-11-05",
                    "clientInfo": { "name": "gen-ai-mcp-client", "version": "1.0.0" },
                    "capabilities": {}
                }
            }
            所以需要理解的是server就是一个底层的工具人 不会和模型本身有任何直接交互
         */
        // 这是通过http post请求借用后端接口来连通mcp server 并获取到sessionId等关键信息
        await this.client.connect(this.transport);
        this.connected = true;

        // 获取并缓存工具列表
        await this.refreshTools();

        console.log(chalk.green(`✅ MCP Client connected to ${this.serverUrl}`));
    }

    /**
     * 刷新工具列表
     */
    async refreshTools() {
        /**
         * listTools 方法是client向server发送rpc请求获取工具的方法 对应的是tools/list方法
         * {
                "jsonrpc": "2.0",
                "id": 1,
                "method": "tools/list",
                "params": {}
            }
         */
        const result = await this.client.listTools();
        this.tools = result.tools || [];
        console.log(chalk.cyan(`🔧 Available tools: ${this.tools.map(t => t.name).join(', ')}`));
    }

    /**
     * 获取工具列表（转换为 OpenAI function calling 格式）
     * 适用于 OpenAI / 兼容 API
     */
    getToolsForLLM() {
        return this.tools.map(tool => ({
            type: 'function',
            function: {
                name: tool.name,
                description: tool.description || '',
                parameters: tool.inputSchema || { type: 'object', properties: {} },
            },
        }));
    }

    /**
     * 调用 MCP Server 上的工具
     * @param {string} toolName - 工具名称
     * @param {object} args - 工具参数
     * @returns {string} - 工具执行结果文本
     */
    async callTool(toolName, args) {
        if (!this.connected) {
            throw new Error('MCP Client not connected');
        }

        const result = await this.client.callTool({
            name: toolName,
            arguments: args,
        });

        // 提取文本内容
        const textContent = result.content
            ?.filter(c => c.type === 'text')
            .map(c => c.text)
            .join('\n');

        return {
            text: textContent || '',
            isError: result.isError || false,
        };
    }

    /**
     * 断开连接
     */
    async disconnect() {
        if (this.transport) {
            await this.transport.close();
        }
        this.connected = false;
        console.log(chalk.yellow('MCP Client disconnected'));
    }
}

// 单例实例
let mcpClientInstance = null;

/**
 * 获取 MCP Client 单例
 * @param {string} serverUrl - MCP Server 地址
 */
export async function getMcpClient(serverUrl) {
    if (!mcpClientInstance || !mcpClientInstance.connected) {
        mcpClientInstance = new McpClient(serverUrl);
        await mcpClientInstance.connect();
    }
    return mcpClientInstance;
}

export default McpClient;