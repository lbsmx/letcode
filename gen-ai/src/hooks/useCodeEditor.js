import { ref, shallowRef } from 'vue';
import * as monaco from 'monaco-editor';
import { activateTextMateGrammars } from '../utils/textmate';
import { registerCodeLens } from '../utils/codeLens';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import TsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';

// 配置 Monaco Worker，使 JS/TS 语言服务生效（补全、诊断等）
self.MonacoEnvironment = {
    getWorker(_, label) {
        if (label === 'typescript' || label === 'javascript') {
            return new TsWorker();
        }
        return new EditorWorker();
    },
};

// 配置 JavaScript 语言服务：启用诊断（纠错飘红）和补全
monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: false,
    noSyntaxValidation: false,
});

monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
    target: monaco.languages.typescript.ScriptTarget.ESNext,
    allowNonTsExtensions: true,
    allowJs: true,
    checkJs: true,
});

/**
 * Monaco Editor Hook
 * 封装 Monaco Editor 的初始化、配置和生命周期管理
 * @returns {Object} 编辑器相关的方法和状态
 */
// Refs
// 使用 shallowRef 避免 Vue 深度代理 Monaco 实例，防止 setModel 等操作卡死
const editor = shallowRef(null);
const editorContainer = ref();

export const useCodeEditor = () => {

    // 内部状态管理
    let contentChangeDisposable = null;
    let onSaveCallback = null;
    let codeLensDisposable = null;

    /**
     * 初始化编辑器实例
     */
    const initEditor = () => {
        if (!editorContainer.value) {
            console.warn('编辑器容器未找到');
            return;
        }

        // 如果编辑器已存在，先销毁
        if (editor.value) {
            editor.value.dispose();
            editor.value = null;
        }

        // 清理之前的监听器
        if (contentChangeDisposable) {
            contentChangeDisposable.dispose();
            contentChangeDisposable = null;
        }

        // 创建编辑器实例
        editor.value = monaco.editor.create(editorContainer.value, {
            theme: 'vs-dark',
            automaticLayout: true,
            fontSize: 14,
            lineNumbers: 'on',
            roundedSelection: true,
            scrollBeyondLastLine: false,
            readOnly: false,
            minimap: {
                enabled: true
            },
            // 代码折叠
            folding: true,
            // 括号匹配
            matchBrackets: 'always',
            // 自动补全
            quickSuggestions: true,
            // 显示空格
            renderWhitespace: 'selection',
            // 平滑滚动
            smoothScrolling: true,
        });

        // 添加快捷键
        setupKeyboardShortcuts();

        // 激活 TextMate 语法高亮
        activateTextMateGrammars(editor.value).catch((err) => {
            console.warn('TextMate 语法高亮初始化失败，使用内置高亮:', err);
        });

        // 注册 CodeLens（代码解释 | 函数注释）
        if (codeLensDisposable) codeLensDisposable.dispose();
        codeLensDisposable = registerCodeLens(editor.value);
    };

    /**
     * 设置键盘快捷键
     */
    const setupKeyboardShortcuts = () => {
        if (!editor.value) return;

        // Ctrl/Cmd + S 保存
        editor.value.addCommand(
            monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
            () => {
                if (onSaveCallback) onSaveCallback();
            }
        );
    };

    /**
     * 更新编辑器内容
     * @param {string} value - 新内容
     */
    const setValue = (value) => {
        if (!editor.value) return;

        const model = editor.value.getModel();
        if (model && model.getValue() !== value) {
            // 使用 pushEditOperations 或 setValue，这里保持 setValue 但加了检查
            editor.value.setValue(value);
        }
    };

    /**
     * 设置当前编辑器使用的 Model
     * @param {Object} model - Monaco Model 对象
     */
    const setModel = (model) => {
        if (!editor.value) return;

        editor.value.setModel(model);
    };

    /**
     * 获取编辑器内容
     * @returns {string} 当前内容
     */
    const getValue = () => {
        return editor.value?.getValue() || '';
    };

    /**
     * 获取编辑器实例（用于高级操作）
     * @returns {Object} Monaco Editor 实例
     */
    const getEditor = () => {
        return editor.value;
    };

    /**
     * 格式化代码
     */
    const formatCode = () => {
        if (!editor.value) return;

        editor.value.getAction('editor.action.formatDocument')?.run();
    };

    /**
     * 获取当前选区范围
     * @returns {Object|null} 包含 startLineNumber, endLineNumber 的对象
     */
    const getSelectionRange = () => {
        if (!editor.value) return null;
        
        const selection = editor.value.getSelection();
        if (!selection) return null;

        return {
            startLineNumber: selection.startLineNumber,
            endLineNumber: selection.endLineNumber,
            startColumn: selection.startColumn,
            endColumn: selection.endColumn
        };
    };

    /**
     * 获取当前文件的基础信息
     * @returns {Object|null} 包含 fileName, filePath, language
     */
    const getFileInfo = () => {
        if (!editor.value) return null;
        
        const model = editor.value.getModel();
        if (!model) return null;

        const filePath = model.uri?.path || '';
        const fileName = filePath ? filePath.split('/').pop() : 'Untitled';
        const language = model.getLanguageId() || 'plaintext';

        return { fileName, filePath, language };
    };

    /**
     * 获取指定范围的代码内容
     * @param {Object} range - { startLineNumber, startColumn, endLineNumber, endColumn }
     * @returns {string} 选中的代码内容
     */
    const getTextInRange = (range) => {
        if (!editor.value) return '';
        
        const model = editor.value.getModel();
        if (!model) return '';

        return model.getValueInRange(range);
    };

    /**
     * 获取当前选区的完整上下文（文件信息 + 选中代码）
     * @returns {Object|null} 包含 fileName, filePath, language, startLine, endLine, code
     */
    const getSelectionContext = () => {
        const range = getSelectionRange();
        if (!range) return null;

        const { startLineNumber, endLineNumber, startColumn, endColumn } = range;
        // 无有效选区
        if (startColumn === endColumn && startLineNumber === endLineNumber) return null;

        const fileInfo = getFileInfo();
        if (!fileInfo) return null;

        const code = getTextInRange(range);

        return {
            ...fileInfo,
            startLine: startLineNumber,
            endLine: endLineNumber,
            code
        };
    };

    /**
     * 注册保存回调（Cmd+S 触发时调用）
     * @param {Function} callback
     */
    const onSave = (callback) => {
        onSaveCallback = callback;
    };

    /**
     * 清理资源
     */
    const cleanup = () => {

// 清理 CodeLens
        if (codeLensDisposable) {
            codeLensDisposable.dispose();
            codeLensDisposable = null;
        }

        // 清理内容变化监听器
        if (contentChangeDisposable) {
          contentChangeDisposable.dispose();
            contentChangeDisposable = null;
        }

        // 销毁编辑器实例
        if (editor.value) {
            editor.value.dispose();
            editor.value = null;
        }
    };

    return {
        // Refs
        editorContainer,
        editor,

        // Methods
        initEditor,
        setValue,
        setModel,
        getValue,
        getEditor,
        formatCode,
        getSelectionRange,
        getFileInfo,
        getTextInRange,
        getSelectionContext,
        onSave,
        cleanup
    };
};