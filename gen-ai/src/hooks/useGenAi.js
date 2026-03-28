import { useAuthStore } from '../stores/auth';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001';

export const useGenAi = () => {
    const authStore = useAuthStore();

    /**
     * 获取带认证的请求头
     */
    const getHeaders = (extra = {}) => ({
        ...authStore.getAuthHeaders(),
        ...extra,
    });

    /**
     * 统一的错误处理函数
     * @param {Error} error - 捕获的错误对象
     * @returns {Object} 标准化的错误响应
     */
    const handleApiError = (error) => {
        console.error('API 调用失败:', error);

        let errorMessage = '抱歉，AI 服务暂时不可用。';

        if (error.status === 401) {
            errorMessage = '登录已过期，请重新登录。';
            authStore.logout();
        } else if (error.status === 429) {
            errorMessage = '请求过于频繁，请稍后再试。';
        } else if (error.message?.includes('Failed to fetch') || error.message?.includes('NetworkError')) {
            errorMessage = '无法连接到后端服务，请确认服务是否启动。';
        }

        return {
            error: true,
            text: errorMessage,
        };
    };

    /**
     * 初始化 - 连接后端 MCP Client 并获取可用工具列表
     * 应在组件挂载时调用，确保 MCP 链路就绪
     * @returns {Promise<Object>} { success: boolean }
     */
    const init = async () => {
        try {
            const response = await fetch(`${API_BASE}/api/init`, {
                method: 'POST',
                headers: getHeaders(),
            });

            if (!response.ok) {
                const error = new Error(`Init failed: HTTP ${response.status}`);
                error.status = response.status;
                throw error;
            }

            const data = await response.json();
            return { success: data.success };
        } catch (error) {
            return handleApiError(error);
        }
    };

    /**
     * 创建新会话
     * @param {string} [title] - 会话标题
     * @returns {Promise<Object>} { id, title }
     */
    const createConversation = async (title) => {
        try {
            const response = await fetch(`${API_BASE}/api/conversations`, {
                method: 'POST',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ title }),
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (error) {
            return handleApiError(error);
        }
    };

    /**
     * 获取会话列表
     * @returns {Promise<Array>}
     */
    const getConversations = async () => {
        try {
            const response = await fetch(`${API_BASE}/api/conversations`, {
                headers: getHeaders(),
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (error) {
            return handleApiError(error);
        }
    };

    /**
     * 获取单个会话详情（含消息历史）
     * @param {string} id - 会话ID
     * @returns {Promise<Object>}
     */
    const getConversation = async (id) => {
        try {
            const response = await fetch(`${API_BASE}/api/conversations/${id}`, {
                headers: getHeaders(),
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (error) {
            return handleApiError(error);
        }
    };

    /**
     * 删除会话
     * @param {string} id - 会话ID
     * @returns {Promise<Object>}
     */
    const deleteConversation = async (id) => {
        try {
            const response = await fetch(`${API_BASE}/api/conversations/${id}`, {
                method: 'DELETE',
                headers: getHeaders(),
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (error) {
            return handleApiError(error);
        }
    };

    /**
     * 流式对话 - 通过 SSE 流式获取 LLM 回复
     * @param {string} conversationId - 会话ID
     * @param {string} query - 用户问题
     * @param {Object} editorContext - 编辑器上下文 { selections: [{ startLine, endLine }] }
     * @param {Object} callbacks - 回调函数
     *   - onText(content): 收到文本片段
     *   - onToolCall(name, args): 工具调用开始
     *   - onToolResult(name, result, isError): 工具调用结果
     *   - onDone(toolCalls): 流结束
     *   - onError(message): 错误
     */
    const chatWithAi = async (conversationId, query, editorContext = {}, callbacks = {}) => {
        try {
            const response = await fetch(`${API_BASE}/api/chat`, {
                method: 'POST',
                headers: getHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ conversationId, message: query, editorContext }),
            });

            if (!response.ok) {
                const error = new Error(`HTTP ${response.status}`);
                error.status = response.status;
                throw error;
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop();

                let currentEvent = '';
                for (const line of lines) {
                    if (line.startsWith('event: ')) {
                        currentEvent = line.slice(7).trim();
                    } else if (line.startsWith('data: ')) {
                        const data = JSON.parse(line.slice(6));
                        switch (currentEvent) {
                        case 'text':
                            callbacks.onText?.(data.content);
                            break;
                        case 'tool_call':
                            callbacks.onToolCall?.(data.name, data.args);
                            break;
                        case 'tool_result':
                            callbacks.onToolResult?.(data.name, data.result, data.isError);
                            break;
                        case 'done':
                            callbacks.onDone?.(data.toolCalls);
                            break;
                        case 'error':
                            callbacks.onError?.(data.message);
                            break;
                        }
                    }
                }
            }
        } catch (error) {
            const result = handleApiError(error);
            callbacks.onError?.(result.text);
        }
    };

    return {
        init,
        chatWithAi,
        createConversation,
        getConversations,
        getConversation,
        deleteConversation,
    };
};