/**
 * LLM 服务模块 - 负责与大模型 API 交互
 * 支持 OpenAI 兼容的 API（OpenAI / DeepSeek / 通义千问等）
 */

import chalk from 'chalk';

/**
 * 调用 LLM 的 chat completions 接口
 * @param {Array} messages - 消息数组 [{ role, content }]
 * @param {Array} tools - 工具定义数组（OpenAI function calling 格式）
 * @returns {object} - LLM 响应
 */
export async function chatCompletion(messages, tools = []) {
    const LLM_API_URL = process.env.LLM_API_URL || 'https://api.openai.com/v1/chat/completions';
    const LLM_API_KEY = process.env.LLM_API_KEY || '';
    const LLM_MODEL = process.env.LLM_MODEL || 'gpt-4o-mini';

    const body = {
        model: LLM_MODEL,
        messages,
    };

    // 如果有工具可用，传给 LLM 让它决定是否调用
    if (tools.length > 0) {
        body.tools = tools;
        // auto: LLM 自行决定是否调用工具
        body.tool_choice = 'auto';
    }

    const response = await fetch(LLM_API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${LLM_API_KEY}`,
        },
        body: JSON.stringify(body),
    });
    console.log(chalk.gray('🚀 ~ chatCompletion ~ response:'), response);
    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`LLM API error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    return data.choices[0].message;
}

/**
 * 流式调用 LLM 的 chat completions 接口
 * @param {Array} messages - 消息数组
 * @param {Array} tools - 工具定义数组
 * @returns {object} - { stream: ReadableStream, response: Response }
 */
export async function chatCompletionStream(messages, tools = []) {
    const LLM_API_URL = process.env.LLM_API_URL || 'https://api.openai.com/v1/chat/completions';
    const LLM_API_KEY = process.env.LLM_API_KEY || '';
    const LLM_MODEL = process.env.LLM_MODEL || 'gpt-4o-mini';

    const body = {
        model: LLM_MODEL,
        messages,
        stream: true,
    };

    if (tools.length > 0) {
        body.tools = tools;
        body.tool_choice = 'auto';
    }

    const response = await fetch(LLM_API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${LLM_API_KEY}`,
        },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`LLM API error (${response.status}): ${errorText}`);
    }

    return response;
}

/**
 * 解析 DSML 工具调用块并转换为 OpenAI tool_calls
 * @param {string} content - 原始文本内容
 * @returns {{ toolCalls: Array, cleanedContent: string } | null}
 */
function parseDsmlToolCalls(content) {
    const blockMatch = content.match(/(<｜DSML｜function_calls>([\s\S]*?))<\/｜DSML｜function_calls>/);
    if (!blockMatch) return null;

    const toolCalls = [];
    const block = blockMatch[1];
    const invokeRegex = /<｜DSML｜invoke name="([^"]+)">([\s\S]*?)<\/｜DSML｜invoke>/g;
    let invokeMatch;
    let index = 0;

    while ((invokeMatch = invokeRegex.exec(block)) !== null) {
        const name = invokeMatch[1];
        const invokeBody = invokeMatch[2];
        const args = {};

        const paramRegex = /<｜DSML｜parameter name="([^"]+)"(?:\s+string="([^"]+)")?>([\s\S]*?)<\/｜DSML｜parameter>/g;
        let paramMatch;

        while ((paramMatch = paramRegex.exec(invokeBody)) !== null) {
            const paramName = paramMatch[1];
            const stringFlag = paramMatch[2];
            const rawValue = paramMatch[3];
            const trimmedValue = rawValue.trim();

            if (stringFlag !== 'true' && trimmedValue) {
                const looksJson =
                    (trimmedValue.startsWith('{') && trimmedValue.endsWith('}')) ||
                    (trimmedValue.startsWith('[') && trimmedValue.endsWith(']')) ||
                    (trimmedValue.startsWith('"') && trimmedValue.endsWith('"'));
                if (looksJson) {
                    try {
                        args[paramName] = JSON.parse(trimmedValue);
                        continue;
                    } catch {
                        // Fallback to raw string
                    }
                }
            }

            args[paramName] = rawValue;
        }

        toolCalls.push({
            id: `dsml_${index + 1}`,
            type: 'function',
            function: {
                name,
                arguments: JSON.stringify(args),
            },
        });
        index += 1;
    }

    const cleanedContent = content.replace(blockMatch[0], '').trim();
    return { toolCalls, cleanedContent };
}

/**
 * 解析 SSE 流，逐块提取 delta 数据
 * @param {Response} response - fetch 响应对象
 * @param {function} onDelta - 回调 (delta, choice) => void
 * @returns {object} - 完整的 assistant message（合并后）
 */
export async function parseSSEStream(response, onDelta) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    // 累积完整消息
    const message = { role: 'assistant', content: '', tool_calls: [] };
    const toolCallBuffers = {};

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop(); // 保留未完成的行

        for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const data = line.slice(6).trim();
            if (data === '[DONE]') break;

            let parsed;
            try {
                parsed = JSON.parse(data);
            } catch {
                continue;
            }

            // delta 意味着增量更新
            const delta = parsed.choices?.[0]?.delta;
            if (!delta) continue;

            // 文本内容
            if (delta.content) {
                message.content += delta.content;
            }

            // 工具调用（流式分块到达）
            // 这部分的逻辑主要是处理工具调用消息分块返回的情况，
            // 对于未记录的工具调用要先初始化一个空对象，再逐步拼接字段
            // 对于已经记录的工具调用，则直接拼接字段
            if (delta.tool_calls) {
                for (const tc of delta.tool_calls) {
                    const idx = tc.index;
                    if (!toolCallBuffers[idx]) {
                        toolCallBuffers[idx] = {
                            id: tc.id || '',
                            type: tc.type || 'function',
                            function: { name: '', arguments: '' },
                        };
                    }
                    if (tc.id) toolCallBuffers[idx].id = tc.id;
                    if (tc.type) toolCallBuffers[idx].type = tc.type;
                    if (tc.function?.name) toolCallBuffers[idx].function.name += tc.function.name;
                    if (tc.function?.arguments) toolCallBuffers[idx].function.arguments += tc.function.arguments;
                }
            }

            onDelta(delta);
        }
    }

    // 合并工具调用
    const toolCallArray = Object.values(toolCallBuffers);
    if (toolCallArray.length > 0) {
        message.tool_calls = toolCallArray;
    } else if (message.content.includes('<｜DSML｜function_calls>')) {
        const dsmlResult = parseDsmlToolCalls(message.content);
        if (dsmlResult?.toolCalls?.length) {
            message.tool_calls = dsmlResult.toolCalls;
            message.content = dsmlResult.cleanedContent;
        }
    }

    return message;
}

/**
 * 带工具调用循环的流式 chat 方法
 * 文本部分实时流式输出，工具调用阶段发送状态事件
 *
 * @param {Array} messages - 消息历史
 * @param {Array} tools - 工具定义（OpenAI 格式）
 * @param {function} toolExecutor - 工具执行函数 (name, args) => result
 * @param {function} emitSSE - SSE 事件发送函数 (event, data) => void
 * @param {number} maxIterations - 最大工具调用轮次
 */
export async function chatWithToolsStream(messages, tools, toolExecutor, emitSSE, maxIterations = 10) {
    const allToolCalls = [];
    const conversationMessages = [...messages];
    const DEBUG_TOOL = process.env.DEBUG_TOOL === '1';

    for (let i = 0; i < maxIterations; i++) {
        const response = await chatCompletionStream(conversationMessages, tools);

        // 流式解析，实时推送文本
        const assistantMessage = await parseSSEStream(response, (delta) => {
            if (delta.content) {
                emitSSE('text', { content: delta.content });
            }
        });

        // 没有工具调用，流结束
        if (!assistantMessage.tool_calls || assistantMessage.tool_calls.length === 0) {
            emitSSE('done', { toolCalls: allToolCalls });
            return;
        }

        // 有工具调用 - 加入上下文
        conversationMessages.push(assistantMessage);

        for (const [toolIndex, toolCall] of assistantMessage.tool_calls.entries()) {
            const { name } = toolCall.function;
            let args;
            try {
                args = JSON.parse(toolCall.function.arguments);
            } catch {
                args = { code: toolCall.function.arguments };
            }

            if (DEBUG_TOOL) {
                console.log(chalk.cyan('[tool] start'), {
                    name,
                    args,
                    iter: i,
                    toolIndex,
                    toolCallId: toolCall.id,
                });
            }
            emitSSE('tool_call', { name, args });

            const startAt = Date.now();
            let result;
            try {
                result = await toolExecutor(name, args);
            } catch (error) {
                if (DEBUG_TOOL) {
                    console.error(chalk.red('[tool] error'), {
                        name,
                        iter: i,
                        toolIndex,
                        toolCallId: toolCall.id,
                        error,
                    });
                }
                throw error;
            }

            if (DEBUG_TOOL) {
                console.log(chalk.green('[tool] done'), {
                    name,
                    ms: Date.now() - startAt,
                    isError: result?.isError,
                    preview: result?.text?.slice(0, 200),
                });
            }

            allToolCalls.push({
                tool: name,
                args,
                result: result.text,
                isError: result.isError,
            });

            emitSSE('tool_result', { name, result: result.text, isError: result.isError });

            conversationMessages.push({
                role: 'tool',
                tool_call_id: toolCall.id,
                content: result.text,
            });
        }
    }

    // 超过最大轮次，最终调用（也流式）
    const response = await chatCompletionStream(conversationMessages, []);
    await parseSSEStream(response, (delta) => {
        if (delta.content) {
            emitSSE('text', { content: delta.content });
        }
    });
    emitSSE('done', { toolCalls: allToolCalls });
}