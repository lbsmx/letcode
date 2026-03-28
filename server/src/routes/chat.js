import { Router } from 'express';
import chalk from 'chalk';
import { getMcpClient } from '../mcp/client/index.js';
import { chatWithToolsStream } from '../mcp/client/llm.js';
import Conversation from '../models/Conversation.js';
import CodeFile from '../models/CodeFile.js';
import Problem from '../models/Problem.js';

const router = Router();

// MCP Server 地址（本服务自身的 MCP 端点）
const MCP_SERVER_URL = process.env.MCP_SERVER_URL || 'http://localhost:3001/mcp';

// 系统提示词（基础部分）
const BASE_SYSTEM_PROMPT = `你是一个 JavaScript 编程助手，专注于帮助用户解决 JS 手撕题。
不依赖任何第三方库，只使用原生 JavaScript。
纯概念性问题直接回答，不需要调用工具。

## 工具使用说明
你有以下 4 个工具，必须严格按照场景使用：

### read_code
读取编辑器中的代码文件。
- 当用户的问题涉及代码但消息中未附带代码时，必须先调用此工具获取代码再回答
- 绝对不要反过来要求用户提供代码
- 必须使用当前编辑器上下文中的文件名，不要使用默认值

### edit_code
修改编辑器中的代码文件，修改会实时同步到用户的编辑器。
- 当用户要求修改、修复、重构代码时使用
- 必须传入修改后的完整代码内容
- 必须使用当前编辑器上下文中的文件名

### run_tests
用测试用例验证纯函数（同步、无副作用、输入→输出直接映射的函数）。
适用场景：twoSum、flatten、deepClone、curry 等纯函数。
- functionName 必须与代码中的函数名完全一致
- input 参数类型必须与函数签名匹配（函数类型参数用箭头函数字符串表示，如 "(x) => x * 2"）
- expected 必须是基于代码逻辑推导出的正确返回值
- 默认只生成 1 个测试用例，用户要求更多时再增加，最多 10 个

### run_code
直接执行一段 JavaScript 代码并返回输出结果。
适用场景：
- 用户要求"运行代码"或"执行代码"时
- 测试涉及异步、定时器、回调、状态、返回函数的复杂函数（如 debounce、throttle、Promise.all、EventEmitter 等），编写完整测试脚本
- 用 console.log 输出执行结果

## 输出要求
测试运行后，必须向用户展示完整的测试结果（通过/失败、输入、期望值、实际值），不要只提供测试用例而不运行。`;

/**
 * 根据编辑器上下文构建完整系统提示词
 * 动态注入当前题目和文件名信息，让 LLM 知道用户正在做什么
 */
const buildSystemPrompt = async (editorContext = {}) => {
    const { problemId, filename = 'solution.js' } = editorContext;

    let contextSection = `\n\n## 当前编辑器上下文\n- 当前文件名: ${filename}`;

    if (problemId) {
        try {
            const problem = await Problem.findById(problemId);
            if (problem) {
                contextSection += `\n- 当前题目: ${problem.order}. ${problem.title}（${problem.difficulty}）`;
                contextSection += `\n- 题目描述:\n${problem.description}`;
            }
        } catch { /* 题目查询失败不影响主流程 */ }
    }

    contextSection += `\n\n调用 read_code 或 edit_code 时，filename 参数必须传 "${filename}"。`;

    return BASE_SYSTEM_PROMPT + contextSection;
};

/**
 * 根据编辑器上下文构建用户消息
 * 前端仅传选区行号，代码内容由后端从 DB 读取
 * @param {string} message - 用户输入的问题
 * @param {Object} editorContext - { selections: [{ startLine, endLine }] }
 * @returns {Promise<string>} 拼装后的用户消息
 */
const buildUserMessage = async (message, editorContext = {}, userId = null) => {
    const { selections = [], filename = 'solution.js' } = editorContext;
    if (selections.length === 0) return message;

    // 从 DB 读取代码文件，按行号提取选区
    const file = await CodeFile.findOne({ filename, userId });
    if (!file?.content) return message;

    const lines = file.content.split('\n');
    const selectionText = selections
        .map(s => {
            const selected = lines.slice(s.startLine - 1, s.endLine).join('\n');
            return `第${s.startLine}-${s.endLine}行：\n\`\`\`javascript\n${selected}\n\`\`\``;
        })
        .join('\n');

    return `${message}\n\n用户选中的代码：\n${selectionText}`;
};

/**
 * POST /api/chat (SSE 流式响应)
 * 请求体: { conversationId: string, message: string, editorContext?: Object }
 * 响应: SSE 事件流
 *   - event: text,        data: { content: string }
 *   - event: tool_call,   data: { name: string, args: object }
 *   - event: tool_result, data: { name: string, result: string, isError: boolean }
 *   - event: done,        data: { toolCalls: Array }
 *   - event: error,       data: { message: string }
 */
router.post('/chat', async (req, res) => {
    // 设置 SSE 响应头
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    // 这行代码的作用是立即发送响应头，而不是等待所有数据都准备好 flush意味着将缓存区的数据强制推送出去
    res.flushHeaders();

    const emitSSE = (event, data) => {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        if (typeof res.flush === 'function') res.flush();
    };

    try {
        const { conversationId, message, editorContext = {} } = req.body;

        if (!message) {
            emitSSE('error', { message: 'message is required' });
            res.end();
            return;
        }

        if (!conversationId) {
            emitSSE('error', { message: 'conversationId is required' });
            res.end();
            return;
        }

        // 从数据库加载会话历史
        const conversation = await Conversation.findById(conversationId);
        if (!conversation) {
            emitSSE('error', { message: 'Conversation not found' });
            res.end();
            return;
        }

        const mcpClient = await getMcpClient(MCP_SERVER_URL);
        const tools = mcpClient.getToolsForLLM();

        const userContent = await buildUserMessage(message, editorContext, req.userId);

        // 将历史消息转为 LLM 格式
        const history = conversation.messages.map(msg => ({
            role: msg.role,
            content: msg.content,
        }));

        const systemPrompt = await buildSystemPrompt(editorContext);
        const messages = [
            { role: 'system', content: systemPrompt },
            ...history,
            { role: 'user', content: userContent },
        ];

        // 存入用户消息并立即保存，确保不丢失
        conversation.messages.push({ role: 'user', content: userContent });
        // 初始化的对话，设置标题
        if (conversation.messages.length === 1) {
            conversation.title = message.slice(0, 20) + (message.length > 20 ? '...' : '');
        }
        await conversation.save();

        const toolExecutor = async (name, args) => {
            // 为代码相关工具注入当前用户 ID 和正确的文件名
            if (name === 'read_code' || name === 'edit_code') {
                const { filename = 'solution.js' } = editorContext;
                args = { ...args, filename, userId: req.userId };
            }
            return await mcpClient.callTool(name, args);
        };

        // 收集完整的 assistant 回复内容
        let assistantContent = '';

        await chatWithToolsStream(messages, tools, toolExecutor, (event, data) => {
            emitSSE(event, data);
            if (event === 'text') {
                assistantContent += data.content;
            }
        });

        // 流结束后，存入 assistant 回复
        conversation.messages.push({ role: 'assistant', content: assistantContent });
        await conversation.save();
    } catch (error) {
        console.error(chalk.red('Chat error:'), error);
        emitSSE('error', { message: error.message });
    } finally {
        res.end();
    }
});

/**
 * POST /api/init
 * 初始化 MCP Client：连接 MCP Server，获取可用工具列表
 * 应在前端组件挂载时调用
 */
router.post('/init', async (req, res) => {
    try {
        const mcpClient = await getMcpClient(MCP_SERVER_URL);
        res.json({
            success: true,
            message: 'MCP Client initialized and connected',
            toolCount: mcpClient.tools.length,
        });
    } catch (error) {
        console.error(chalk.red('Init mcp error:'), error);
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
});

export default router;