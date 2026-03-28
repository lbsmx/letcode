<template>
    <div class="editor-group">
        <!-- 标签栏 -->
        <div class="editor-tabs">
            <div class="tab active">
                <span class="tab-icon">JS</span>
                <span>{{ tabName }}</span>
                <span v-if="isDirty" class="unsaved-dot"></span>
            </div>
        </div>

        <!-- 编辑器 -->
        <div class="editor-container">
            <CodeEditor ref="editorRef" file-name="solution.js" />
        </div>
    </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import CodeEditor from './CodeEditor.vue';
import { useProjectStore } from '../stores/project';
import { useAuthStore } from '../stores/auth';
import { useSocket } from '../hooks/useSocket';
import useBridge from '../hooks/useBridge';
import { EventMap } from '../constants/event';
import * as monaco from 'monaco-editor';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001';
const authStore = useAuthStore();
const DEFAULT_FILENAME = 'solution.js';

// 当前文件名，按题目动态变化
let currentFilename = DEFAULT_FILENAME;
const getFilename = () => currentFilename;

const props = defineProps({
    problem: { type: Object, default: null },
});
const emit = defineEmits(['active-change']);
const projectStore = useProjectStore();
const { onEvent } = useSocket();
const { on: onBridgeEvent } = useBridge();
const editorRef = ref(null);
const tabName = 'solution.js';
const isDirty = ref(false);     // 是否有未保存的修改
let fileModel = null;
let savedContent = '';           // 上次保存/加载时的内容快照
let isRemoteUpdate = false;      // 防止远程更新触发再次同步

const DEFAULT_CONTENT = `/**
 * 实现一个防抖函数
 * @param {Function} fn - 需要防抖的函数
 * @param {number} delay - 延迟时间（毫秒）
 * @returns {Function}
 */
function debounce(fn, delay) {
    let timer = null;
    return function (...args) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
            fn.apply(this, args);
            timer = null;
        }, delay);
    };
}
`;

// 保存代码到服务端（需要登录）
const saveToServer = async (content) => {
    if (!authStore.isLoggedIn) return;
    try {
        await fetch(`${API_BASE}/api/code/${getFilename()}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', ...authStore.getAuthHeaders() },
            body: JSON.stringify({ content, language: 'javascript' }),
        });
        savedContent = content;
        isDirty.value = false;
    } catch (err) {
        console.warn('代码保存失败:', err.message);
    }
};

// 从服务端加载代码（需要登录）
const loadFromServer = async () => {
    if (!authStore.isLoggedIn) return null;
    try {
        const res = await fetch(`${API_BASE}/api/code/${getFilename()}`, {
            headers: authStore.getAuthHeaders(),
        });
        if (res.ok) {
            const data = await res.json();
            return data.content;
        }
    } catch { /* 忽略，使用默认内容 */ }
    return null;
};

const initModel = async () => {
    // 根据当前题目设置文件名
    if (props.problem) {
        currentFilename = `problem_${props.problem._id}.js`;
    }

    // 优先从服务端加载已有代码，其次用当前题目模板，最后用默认代码
    const serverContent = await loadFromServer();
    const initialContent = serverContent ?? props.problem?.template ?? DEFAULT_CONTENT;

    const uri = monaco.Uri.parse(`file:///${DEFAULT_FILENAME}`);
    fileModel = monaco.editor.getModel(uri);
    if (!fileModel) {
        fileModel = monaco.editor.createModel(initialContent, 'javascript', uri);
    } else {
        fileModel.setValue(initialContent);
    }
    fileModel.updateOptions({ tabSize: 4, detectIndentation: false });

    fileModel.onDidChangeContent(() => {
        const content = fileModel.getValue();
        projectStore.setCode(content);
        emit('active-change', { content, language: 'javascript' });

        // 用户编辑时标记为未保存（远程更新不标记）
        if (!isRemoteUpdate) {
            isDirty.value = content !== savedContent;
        }
    });

    if (editorRef.value) {
        editorRef.value.setModel(fileModel);
    }

    // 记录初始内容为已保存快照
    savedContent = initialContent;
    isDirty.value = false;
    projectStore.setCode(initialContent);
    emit('active-change', { content: initialContent, language: 'javascript' });

    // 如果已登录且服务端没有这个文件，上传默认内容
    if (!serverContent && authStore.isLoggedIn) {
        saveToServer(initialContent);
    }
};

// 监听服务端推送的代码更新（MCP 工具修改了代码）
onEvent('code_update', (data) => {
    if (data.filename === getFilename() && fileModel) {
        const currentContent = fileModel.getValue();
        if (data.content !== currentContent) {
            isRemoteUpdate = true;
            fileModel.setValue(data.content);
            savedContent = data.content;
            isDirty.value = false;
            isRemoteUpdate = false;
        }
    }
});

// 监听 ChatBox 发来的保存请求（发 chat 前强制保存当前代码，确保后端拥有最新内容）
onBridgeEvent(EventMap.SAVE_CODE, async (resolve) => {
    if (fileModel) {
        await saveToServer(fileModel.getValue());
    }
    resolve();
});

onMounted(() => {
    // 如果 problem 已经就绪（不太可能但防御性处理），立即初始化
    // 否则由 watch 在 problem 到达时触发 initModel
    if (props.problem) {
        initModel();
    }
});

// 题目变化时：首次到达时初始化 model，后续切换时保存旧代码并加载新代码
watch(() => props.problem, async (newProblem) => {
    if (!newProblem) return;

    if (!fileModel) {
        // 首次：problem 到达，但 model 尚未创建 → 执行初始化
        await initModel();
    } else {
        // 后续切换题目：保存当前题目，加载新题目
        if (isDirty.value) {
            await saveToServer(fileModel.getValue());
        }

        currentFilename = `problem_${newProblem._id}.js`;

        const serverContent = await loadFromServer();
        const content = serverContent ?? newProblem.template;
        isRemoteUpdate = true;
        fileModel.setValue(content);
        savedContent = content;
        isDirty.value = false;
        isRemoteUpdate = false;
    }
});

watch(() => editorRef.value, (val) => {
    if (val && fileModel) {
        val.setModel(fileModel);
    }
    if (val) {
        val.onSave(() => {
            if (isDirty.value && fileModel) {
                saveToServer(fileModel.getValue());
            }
        });
    }
});

onBeforeUnmount(() => {
    if (fileModel) {
        fileModel.dispose();
        fileModel = null;
    }
});

const getCode = () => fileModel?.getValue() || '';

defineExpose({ getCode, getFilename });
</script>

<style scoped>
.editor-group {
    display: flex;
    flex-direction: column;
    height: 100%;
    background-color: #1e1e1e;
    overflow: hidden;
}

.editor-tabs {
    background-color: #252526;
    height: 35px;
    display: flex;
    align-items: center;
    border-bottom: 1px solid #2b2b2b;
    flex-shrink: 0;
}

.tab {
    height: 35px;
    line-height: 35px;
    padding: 0 12px;
    font-size: 13px;
    color: #969696;
    background-color: #2d2d2d;
    border-right: 1px solid #1e1e1e;
    display: flex;
    align-items: center;
    gap: 6px;
}

.tab.active {
    background-color: #1e1e1e;
    color: #ffffff;
    border-top: 1px solid #007acc;
}

.tab-icon {
    font-size: 11px;
    font-weight: bold;
    color: #f0db4f;
}

.unsaved-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background-color: #ffffff;
    flex-shrink: 0;
}

.editor-container {
    flex: 1;
    overflow: hidden;
    background-color: #1e1e1e;
}
</style>