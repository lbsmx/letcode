<template>
    <div class="code-editor-container">
        <div
            ref="editorContainer"
            class="editor-container"
        >
        </div>
    </div>
</template>

<script setup>
import { onMounted } from 'vue';
import { useCodeEditor } from '../hooks/useCodeEditor';

const {
    editorContainer,
    getValue,
    setValue,
    getEditor,
    initEditor,
    setModel,
    formatCode,
    onSave,
} = useCodeEditor();



onMounted(() => {
    initEditor();
});

// 暴露方法给父组件
defineExpose({
    getValue,
    setValue,
    setModel,
    getEditor,
    formatCode,
    onSave,
});
</script>

<style scoped>
.code-editor-container {
    display: flex;
    flex-direction: column;
    height: 100%;
    border-radius: 8px;
    overflow: hidden;
    background: #1e1e1e;
}

.editor-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.5rem 1rem;
    background: #2d2d2d;
    border-bottom: 1px solid #3e3e3e;
}

.toolbar-left {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.file-name {
    color: #d4d4d4;
    font-size: 0.9rem;
    font-weight: 500;
}

.language-badge {
    display: inline-block;
    padding: 0.2rem 0.5rem;
    background: #3e3e3e;
    color: #4fc3f7;
    border-radius: 4px;
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
}

.toolbar-right {
    display: flex;
    gap: 0.5rem;
}

.theme-selector,
.language-selector {
    padding: 0.4rem 0.6rem;
    background: #3e3e3e;
    color: #d4d4d4;
    border: 1px solid #4e4e4e;
    border-radius: 4px;
    font-size: 0.85rem;
    cursor: pointer;
    transition: all 0.2s;
}

.theme-selector:hover,
.language-selector:hover {
    background: #4e4e4e;
    border-color: #5e5e5e;
}

.theme-selector:focus,
.language-selector:focus {
    outline: none;
    border-color: #007acc;
}

.editor-container {
    flex: 1;
    overflow: hidden;
}

/* 暗色主题下的样式调整 */
.code-editor-container:has(.editor-container :deep(.monaco-editor.vs-light)) {
    background: #ffffff;
}

.code-editor-container:has(.editor-container :deep(.monaco-editor.vs-light)) .editor-toolbar {
    background: #f3f3f3;
    border-bottom-color: #e0e0e0;
}

.code-editor-container:has(.editor-container :deep(.monaco-editor.vs-light)) .file-name {
    color: #333333;
}

.code-editor-container:has(.editor-container :deep(.monaco-editor.vs-light)) .language-badge {
    background: #e0e0e0;
    color: #0277bd;
}

.code-editor-container:has(.editor-container :deep(.monaco-editor.vs-light)) .theme-selector,
.code-editor-container:has(.editor-container :deep(.monaco-editor.vs-light)) .language-selector {
    background: #ffffff;
    color: #333333;
    border-color: #cccccc;
}
</style>