<template>
    <div class="copilot-chat">
        <!-- Header -->
        <div class="chat-header">
            <span class="header-title">COMATE</span>
            <div class="header-actions">
                <el-button
                    link
                    title="Clear Chat"
                    :icon="Delete"
                    @click="handleClear"
                />
                <el-button
                    link
                    title="More Actions"
                    :icon="MoreFilled"
                />
            </div>
        </div>

        <!-- 未登录：显示登录提示 -->
        <div
            v-if="!authStore.isLoggedIn"
            class="init-overlay"
        >
            <div class="login-box">
                <div class="login-box-icon">
                    <img
                        src="/vite.svg"
                        alt="Logo"
                    >
                </div>
                <h3 class="login-box-title">
                    AI 编程助手
                </h3>
                <p class="login-box-desc">
                    登录后即可与 AI 对话，获取代码解释、调试帮助和智能补全
                </p>
                <button
                    class="login-box-btn"
                    @click="authStore.loginWithGithub()"
                >
                    <svg
                        viewBox="0 0 16 16"
                        width="18"
                        height="18"
                        fill="currentColor"
                    >
                        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/>
                    </svg>
                    使用 GitHub 登录
                </button>
            </div>
        </div>

        <!-- 初始化中：全屏渐变进度条 -->
        <div
            v-else-if="initStatus === 'loading'"
            class="init-overlay"
        >
            <div class="init-loading">
                <div class="init-progress-bar">
                    <div class="init-progress-track"></div>
                </div>
                <span class="init-text">初始化中，请稍等...</span>
            </div>
        </div>

        <!-- 初始化失败：全屏重试 -->
        <div
            v-else-if="initStatus === 'error'"
            class="init-overlay"
        >
            <div
                class="init-error"
                @click="initMcp"
            >
                <span class="init-error-icon">!</span>
                <span class="init-error-text">初始化失败，请重试</span>
            </div>
        </div>

        <!-- 就绪：正常主体 UI -->
        <template v-else>
            <!-- Messages Area -->
            <el-scrollbar
                ref="scrollbarRef"
                class="chat-messages"
                @scroll="handleScroll"
            >
                <div
                    v-if="messages.length === 0"
                    class="welcome-screen"
                >
                    <div class="welcome-icon">
                        <img
                            src="/vite.svg"
                            alt="Copilot"
                        />
                    </div>
                    <h3>编程助手</h3>
                    <p>解释代码、找bug、生成代码</p>
                    <div class="shortcut-hint">
                        <kbd>{{ isMac ? '⌘' : 'Ctrl' }}</kbd> + <kbd>P</kbd> 选中代码后提问
                    </div>
                </div>

                <div 
                    v-for="(msg, index) in messages" 
                    :key="index" 
                    class="message-row"
                    :class="msg.role"
                >
                    <template v-if="msg.role === 'user'">
                        <div class="user-bubble">
                            {{ msg.content }}
                        </div>
                    </template>
                    <template v-else>
                        <div class="content-col">
                            <div
                                class="markdown-body"
                                v-html="formatMessage(msg.content)"
                            ></div>
                        </div>
                    </template>
                </div>

                <div
                    v-if="isLoading"
                    class="message-row assistant"
                >
                    <div class="content-col">
                        <div class="typing-indicator">
                            <span></span><span></span><span></span>
                        </div>
                    </div>
                </div>
            </el-scrollbar>

            <!-- Input Area -->
            <div class="chat-input-container">
                <SelectionContextTags
                    :selections="selectionContexts"
                    @remove="handleRemoveSelection"
                    @clear-all="handleClearAllSelections"
                />
                <div class="input-wrapper">
                    <el-input
                        ref="chatInputRef"
                        v-model="inputValue"
                        class="copilot-input"
                        type="textarea"
                        :rows="1"
                        autosize
                        placeholder="输入问题以开始AI coding"
                        resize="none"
                        @compositionstart="isComposing = true"
                        @compositionend="isComposing = false"
                        @keydown.enter.exact.prevent="handleEnter"
                    />
                    <div class="input-actions">
                        <el-button 
                            type="primary"
                            circle
                            size="small" 
                            :icon="Promotion" 
                            :loading="isLoading"
                            :disabled="!inputValue.trim()"
                            @click="sendMessage" 
                        />
                    </div>
                </div>
                <div class="footer-note">
                    Press Enter to send, Shift+Enter for new line
                </div>
            </div>
        </template>
    </div>
</template>

<script setup>
import { ref, nextTick, watch, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { Delete, MoreFilled, Promotion } from '@element-plus/icons-vue';
import { marked } from 'marked';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import 'highlight.js/styles/github-dark.css';
import { useGenAi } from '../hooks/useGenAi';
import useBridge from '../hooks/useBridge.js';
import { EventMap } from '../constants/event';
import { useCodeEditor } from '../hooks/useCodeEditor';
import { useAuthStore } from '../stores/auth';
import SelectionContextTags from './SelectionContextTags.vue';

hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('js', javascript);

marked.setOptions({
    highlight(code, lang) {
        if (lang && hljs.getLanguage(lang)) {
            return hljs.highlight(code, { language: lang }).value;
        }
        return hljs.highlightAuto(code).value;
    },
    breaks: true,
});

// Props
const props = defineProps({
    contextCode: {
        type: String,
        default: ''
    },
    currentLanguage: {
        type: String,
        default: 'javascript'
    },
    currentFilename: {
        type: String,
        default: 'solution.js'
    },
    problemId: {
        type: String,
        default: null
    }
});

// Hooks
const { init, chatWithAi, createConversation } = useGenAi();
// 初始化状态: 'idle' | 'loading' | 'ready' | 'error'
const initStatus = ref('idle');
const { on, emit: emitBridge } = useBridge();
const { getSelectionContext } = useCodeEditor();
const authStore = useAuthStore();

// State
const messages = ref([]);
const inputValue = ref('');
const isLoading = ref(false);
const isComposing = ref(false);
const scrollbarRef = ref(null);
const chatInputRef = ref(null);
const selectionContexts = ref([]); // 存储多个选区引用信息
const conversationId = ref(null); // 当前会话ID

// 初始化 MCP 链路
const initMcp = async () => {
    // 未登录时不初始化 MCP，等登录后再触发
    if (!authStore.isLoggedIn) {
        initStatus.value = 'idle';
        return;
    }
    initStatus.value = 'loading';
    const result = await init();
    initStatus.value = result.success ? 'ready' : 'error';

    // 登录回来后，自动续发之前暂存的消息
    if (initStatus.value === 'ready') {
        const pending = authStore.consumePendingMessage();
        if (pending) {
            inputValue.value = pending;
            await nextTick();
            sendMessage();
        }
    }
};

onMounted(initMcp);

// Suggestions
const isMac = navigator.platform.toUpperCase().includes('MAC');

/**
 * 生成唯一ID
 */
const generateId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

/**
 * 处理选区事件，添加新的选区引用
 */
const handleSelectionToAi = () => {
    // 使用封装好的方法获取选区完整上下文
    const context = getSelectionContext();
    if (!context) return;

    const newItem = {
        id: generateId(),
        ...context,
        isFullFile: false
    };
    
    // 检查是否已存在相同文件和行号的选区，避免重复添加
    const isDuplicate = selectionContexts.value.some(item => 
        item.fileName === newItem.fileName &&
        item.startLine === newItem.startLine &&
        item.endLine === newItem.endLine
    );
    
    if (!isDuplicate) {
        selectionContexts.value.push(newItem);
    }

    nextTick(() => {
        chatInputRef.value?.focus();
    });
};

/**
 * 移除单个选区引用
 */
const handleRemoveSelection = (id) => {
    const index = selectionContexts.value.findIndex(item => item.id === id);
    if (index > -1) {
        selectionContexts.value.splice(index, 1);
    }
};

/**
 * 清空所有选区引用
 */
const handleClearAllSelections = () => {
    selectionContexts.value = [];
};

// 监听各类事件
const initEvents = () => {
    on(EventMap.ASSISTANT_SELECTION_TO_AI, handleSelectionToAi);
};

initEvents();

// 自动滚动控制：用户手动上滚时暂停，回到底部时恢复
const userScrolledUp = ref(false);

const handleScroll = ({ scrollTop }) => {
    const wrap = scrollbarRef.value?.wrapRef;
    if (!wrap) return;
    // 距离底部 30px 以内视为"在底部"
    const atBottom = wrap.scrollHeight - scrollTop - wrap.clientHeight < 30;
    userScrolledUp.value = !atBottom;
};

// Methods
const scrollToBottom = (force = false) => {
    if (!force && userScrolledUp.value) return;
    nextTick(() => {
        scrollbarRef.value?.setScrollTop(999999);
    });
};

const formatMessage = (content) => {
    if (!content) return '';
    return marked.parse(content);
};

const handleClear = () => {
    messages.value = [];
    conversationId.value = null;
};

const handleQuickAction = (action) => {
    if (!props.contextCode) {
        ElMessage.warning('Please select some code first.');
        return;
    }
    
    const actionMap = {
        explain: 'Please explain the following code:',
        fix: 'Please fix bugs in the following code:',
        optimize: 'Please optimize the following code:',
        comment: 'Please add comments to the following code:'
    };

    const prompt = `${actionMap[action]}\n\`\`\`${props.currentLanguage}\n${props.contextCode}\n\`\`\``;
    inputValue.value = prompt; // 或者直接发送
    sendMessage();
};

const handleEnter = () => {
    if (isComposing.value) return;
    sendMessage();
};

const sendMessage = async () => {
    const text = inputValue.value.trim();
    if (!text || isLoading.value) return;

    if (initStatus.value !== 'ready') {
        ElMessage.warning('AI 服务尚未就绪，请稍候...');
        return;
    }

    // 传当前题目ID、文件名、选区行号，代码内容由后端从 DB 读取
    const hasSelections = selectionContexts.value.length > 0;
    const editorContext = {
        problemId: props.problemId,
        filename: props.currentFilename,
        ...(hasSelections ? {
            selections: selectionContexts.value.map(s => ({
                startLine: s.startLine,
                endLine: s.endLine,
            })),
        } : {}),
    };

    // Add User Message
    messages.value.push({
        role: 'user',
        content: text,
        time: new Date()
    });

    inputValue.value = '';
    selectionContexts.value = [];
    isLoading.value = true;
    userScrolledUp.value = false;
    scrollToBottom(true);

    // 发送 chat 前先保存代码文件
    await new Promise(resolve => emitBridge(EventMap.SAVE_CODE, resolve));

    // 如果没有会话，自动创建
    if (!conversationId.value) {
        const conv = await createConversation();
        if (conv.error) {
            ElMessage.error('创建会话失败');
            isLoading.value = false;
            return;
        }
        conversationId.value = conv.id;
    }

    // 预先插入 assistant 消息占位，流式追加内容
    messages.value.push({
        role: 'assistant',
        content: '',
        time: new Date()
    });
    // 从响应式数组中获取 Proxy 引用，确保修改能触发视图更新
    const assistantMsg = messages.value[messages.value.length - 1];

    await chatWithAi(conversationId.value, text, editorContext, {
        onText(content) {
            assistantMsg.content += content;
            scrollToBottom();
        },
        onToolCall(name) {
            assistantMsg.content += `\n\n> 🔧 调用工具: ${name}...\n`;
            scrollToBottom();
        },
        onToolResult(name, result, isError) {
            assistantMsg.content += `> ${isError ? '❌' : '✅'} ${name} 执行完成\n`;
            if (result) {
                assistantMsg.content += `\n\`\`\`\n${result}\n\`\`\`\n`;
            }
            scrollToBottom();
        },
        onDone() {
            isLoading.value = false;
            scrollToBottom();
        },
        onError(msg) {
            assistantMsg.content += msg || '抱歉，发生了错误。';
            isLoading.value = false;
            scrollToBottom();
        },
    });

    isLoading.value = false;
};

// Watchers
watch(() => messages.value.length, scrollToBottom);

</script>

<style scoped>
.copilot-chat {
    display: flex;
    flex-direction: column;
    height: 100%;
    background-color: #1e1e1e; /* VS Code Sidebar Background */
    color: #cccccc;
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
}

.chat-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 35px;
    padding: 0 16px;
    border-bottom: 1px solid #2b2b2b;
    background-color: #252526;
    flex-shrink: 0;
}

.header-title {
    font-size: 11px;
    font-weight: bold;
    color: #bbbbbb;
    letter-spacing: 0.5px;
}

.chat-messages {
    flex: 1;
    padding: 16px;
    overflow-x: hidden;
}

/* Welcome Screen */
.welcome-screen {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    text-align: center;
    color: #8b949e;
    padding: 20px;
}

.welcome-icon img {
    width: 48px;
    height: 48px;
    margin-bottom: 16px;
    opacity: 0.8;
}

.welcome-screen h3 {
    margin: 0 0 8px 0;
    color: #e6edf3;
    font-size: 16px;
}

.welcome-screen p {
    font-size: 13px;
    margin-bottom: 24px;
}

.suggestion-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: center;
}

.chip {
    padding: 6px 12px;
    background-color: #2b2d31;
    border: 1px solid #3e4451;
    border-radius: 16px;
    font-size: 12px;
    color: #c9d1d9;
    cursor: pointer;
    transition: all 0.2s;
}

.chip:hover {
    background-color: #3e4451;
    border-color: #8b949e;
}

.shortcut-hint {
    margin-top: 12px;
    font-size: 12px;
    color: #6a737d;
}

.shortcut-hint kbd {
    display: inline-block;
    padding: 2px 6px;
    font-size: 11px;
    font-family: inherit;
    color: #c9d1d9;
    background-color: #2b2d31;
    border: 1px solid #3e4451;
    border-radius: 4px;
    line-height: 1.4;
}

/* Message Rows */
.message-row {
    display: flex;
    margin-bottom: 16px;
    animation: fadeIn 0.3s ease;
}

.message-row.user {
    justify-content: flex-end;
}

.user-bubble {
    max-width: 80%;
    background-color: #3e4451;
    color: #e6edf3;
    padding: 8px 14px;
    border-radius: 12px 12px 2px 12px;
    font-size: 13px;
    line-height: 1.5;
    word-break: break-word;
    white-space: pre-wrap;
}

.content-col {
    flex: 1;
    min-width: 0;
}

.markdown-body {
    font-size: 13px;
    line-height: 1.5;
    color: #e6edf3;
}

.markdown-body :deep(pre) {
    background-color: #161b22;
    padding: 12px;
    border-radius: 6px;
    overflow-x: auto;
    margin: 8px 0;
    border: 1px solid #30363d;
}

.markdown-body :deep(pre code) {
    font-family: 'Consolas', 'Monaco', monospace;
    font-size: 12px;
    background: none;
    padding: 0;
    border-radius: 0;
    color: inherit;
}

.markdown-body :deep(code) {
    font-family: 'Consolas', 'Monaco', monospace;
    font-size: 12px;
    background-color: #2d333b;
    padding: 2px 6px;
    border-radius: 4px;
    color: #e6edf3;
}

.markdown-body :deep(p) {
    margin: 4px 0;
}

.markdown-body :deep(ul),
.markdown-body :deep(ol) {
    padding-left: 20px;
    margin: 4px 0;
}

.markdown-body :deep(blockquote) {
    border-left: 3px solid #3e4451;
    padding-left: 12px;
    color: #8b949e;
    margin: 8px 0;
}

/* Input Area */
.chat-input-container {
    padding: 12px 16px;
    background-color: #1e1e1e;
    border-top: 1px solid #2b2b2b;
    flex-shrink: 0;
}

.input-wrapper {
    position: relative;
    background-color: #2b2d31; /* Input background */
    border: 1px solid #3e4451;
    border-radius: 8px;
    padding: 4px;
    display: flex;
    align-items: flex-end;
}

.input-wrapper:focus-within {
    border-color: #0969da; /* Focus color */
    box-shadow: 0 0 0 1px #0969da;
}

.copilot-input :deep(.el-textarea__inner) {
    background-color: transparent !important;
    border: none !important;
    box-shadow: none !important;
    color: #e6edf3;
    padding: 8px;
    min-height: 32px !important;
    line-height: 1.4;
}

.copilot-input :deep(.el-textarea__inner::placeholder) {
    color: #8b949e;
}

.input-actions {
    padding: 4px;
    flex-shrink: 0;
}

.footer-note {
    margin-top: 6px;
    font-size: 10px;
    color: #6e7681;
    text-align: right;
}

/* Typing Indicator */
.typing-indicator {
    display: flex;
    gap: 4px;
    padding: 4px 0;
}

.typing-indicator span {
    width: 6px;
    height: 6px;
    background-color: #8b949e;
    border-radius: 50%;
    animation: blink 1.4s infinite both;
}

.typing-indicator span:nth-child(2) { animation-delay: 0.2s; }
.typing-indicator span:nth-child(3) { animation-delay: 0.4s; }

@keyframes blink {
    0%, 100% { opacity: 0.2; }
    20% { opacity: 1; }
}

@keyframes fadeIn {
    from { opacity: 0; transform: translateY(5px); }
    to { opacity: 1; transform: translateY(0); }
}

/* Init Overlay */
.init-overlay {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 32px;
}

.init-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 60%;
    gap: 12px;
}

.init-progress-bar {
    width: 100%;
    height: 4px;
    background-color: #21262d;
    border-radius: 4px;
    overflow: hidden;
    box-shadow: inset 0 0 4px rgba(0, 0, 0, 0.3);
}

.init-progress-track {
    width: 40%;
    height: 100%;
    border-radius: 4px;
    background: linear-gradient(90deg, #0969da, #58a6ff, #56d4dd, #58a6ff, #0969da);
    background-size: 200% 100%;
    box-shadow: 0 0 8px rgba(56, 139, 253, 0.6), 0 0 16px rgba(86, 212, 221, 0.3);
    animation: progressSlide 1.8s ease-in-out infinite;
}

@keyframes progressSlide {
    0% { transform: translateX(-100%); }
    100% { transform: translateX(350%); }
}

.init-text {
    font-size: 12px;
    color: #8b949e;
    letter-spacing: 0.5px;
}

/* Init Error */
.init-error {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: 24px 32px;
    cursor: pointer;
    border-radius: 8px;
    border: 1px dashed #3e4451;
    transition: all 0.2s;
}

.init-error:hover {
    border-color: #0969da;
    background-color: rgba(9, 105, 218, 0.06);
}

.init-error-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background-color: #da3633;
    color: #fff;
    font-size: 12px;
    font-weight: bold;
    flex-shrink: 0;
}

.init-error-text {
    font-size: 12px;
    color: #8b949e;
}

.init-error:hover .init-error-text {
    color: #c9d1d9;
}

/* Login Box */
.login-box {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    max-width: 260px;
    animation: loginFadeIn 0.4s ease;
}

@keyframes loginFadeIn {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
}

.login-box-icon img {
    width: 48px;
    height: 48px;
    opacity: 0.85;
    margin-bottom: 16px;
}

.login-box-title {
    margin: 0 0 8px 0;
    font-size: 16px;
    font-weight: 600;
    color: #e6edf3;
}

.login-box-desc {
    margin: 0 0 24px 0;
    font-size: 13px;
    color: #8b949e;
    line-height: 1.5;
}

.login-box-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    padding: 10px 20px;
    background-color: #f0f0f0;
    border: none;
    border-radius: 6px;
    color: #24292f;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: background-color 0.15s;
}

.login-box-btn:hover {
    background-color: #ffffff;
}

.login-box-btn:active {
    background-color: #d8d8d8;
}



</style>