import { loadWASM } from 'onigasm';
import { Registry } from 'monaco-textmate';
import { wireTmGrammars } from 'monaco-editor-textmate';
import * as monaco from 'monaco-editor';

// 语言 ID 到 TextMate scope 的映射
const GRAMMAR_MAP = {
    javascript: {
        scopeName: 'source.js',
        path: '/grammars/javascript.tmLanguage.json',
    },
};

let isWasmLoaded = false;
let registry = null;

/**
 * 初始化 onigasm WASM 引擎（只需加载一次）
 */
async function ensureWasmLoaded() {
    if (isWasmLoaded) return;
    await loadWASM('/onigasm.wasm');
    isWasmLoaded = true;
}

/**
 * 创建 TextMate Registry
 */
function getRegistry() {
    if (registry) return registry;
    registry = new Registry({
        getGrammarDefinition: async (scopeName) => {
            const entry = Object.values(GRAMMAR_MAP).find(
                (g) => g.scopeName === scopeName
            );
            if (!entry) {
                throw new Error(`Unknown scope: ${scopeName}`);
            }
            const response = await fetch(entry.path);
            const content = await response.text();
            return { format: 'json', content };
        },
    });
    return registry;
}

/**
 * 定义兼容 TextMate token 的主题
 * Monaco 内置主题无法正确渲染 TextMate token，需要自定义
 */
function defineTextMateTheme() {
    monaco.editor.defineTheme('textmate-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [
            { token: '', foreground: 'd4d4d4' },
            // 关键字
            { token: 'keyword', foreground: 'c586c0' },
            { token: 'keyword.control', foreground: 'c586c0' },
            { token: 'keyword.operator', foreground: 'd4d4d4' },
            { token: 'keyword.operator.new', foreground: '569cd6' },
            // 存储类型 (var, let, const, function, class)
            { token: 'storage', foreground: '569cd6' },
            { token: 'storage.type', foreground: '569cd6' },
            { token: 'storage.modifier', foreground: '569cd6' },
            // 变量与常量
            { token: 'variable', foreground: '9cdcfe' },
            { token: 'variable.language', foreground: '569cd6' },
            { token: 'variable.parameter', foreground: '9cdcfe' },
            { token: 'variable.other.readwrite', foreground: '9cdcfe' },
            { token: 'constant', foreground: '4fc1ff' },
            { token: 'constant.numeric', foreground: 'b5cea8' },
            { token: 'constant.language', foreground: '569cd6' },
            { token: 'constant.character.escape', foreground: 'd7ba7d' },
            // 字符串
            { token: 'string', foreground: 'ce9178' },
            { token: 'string.template', foreground: 'ce9178' },
            { token: 'string.regexp', foreground: 'd16969' },
            // 注释
            { token: 'comment', foreground: '6a9955' },
            { token: 'comment.block', foreground: '6a9955' },
            { token: 'comment.line', foreground: '6a9955' },
            { token: 'comment.block.documentation', foreground: '6a9955' },
            // 函数
            { token: 'entity.name.function', foreground: 'dcdcaa' },
            { token: 'support.function', foreground: 'dcdcaa' },
            { token: 'meta.function-call', foreground: 'dcdcaa' },
            // 类与类型
            { token: 'entity.name.type', foreground: '4ec9b0' },
            { token: 'entity.name.class', foreground: '4ec9b0' },
            { token: 'support.class', foreground: '4ec9b0' },
            { token: 'support.type', foreground: '4ec9b0' },
            // 标点符号
            { token: 'punctuation', foreground: 'd4d4d4' },
            { token: 'punctuation.definition.tag', foreground: '808080' },
            // 属性与对象
            { token: 'variable.other.property', foreground: '9cdcfe' },
            { token: 'variable.other.object', foreground: '9cdcfe' },
            { token: 'meta.object-literal.key', foreground: '9cdcfe' },
            // 操作符
            { token: 'keyword.operator.assignment', foreground: 'd4d4d4' },
            { token: 'keyword.operator.arithmetic', foreground: 'd4d4d4' },
            { token: 'keyword.operator.comparison', foreground: 'd4d4d4' },
            { token: 'keyword.operator.logical', foreground: 'd4d4d4' },
            // JSDoc 标签
            { token: 'storage.type.class.jsdoc', foreground: '569cd6' },
            { token: 'variable.other.jsdoc', foreground: '9cdcfe' },
        ],
        colors: {
            'editor.background': '#1e1e1e',
            'editor.foreground': '#d4d4d4',
        },
    });
}

/**
 * 初始化 TextMate 语法高亮并绑定到编辑器
 * @param {import('monaco-editor').editor.IStandaloneCodeEditor} editorInstance - Monaco 编辑器实例
 */
export async function activateTextMateGrammars(editorInstance) {
    await ensureWasmLoaded();

    defineTextMateTheme();

    const grammars = new Map();
    for (const [langId, config] of Object.entries(GRAMMAR_MAP)) {
        grammars.set(langId, config.scopeName);
    }

    await wireTmGrammars(monaco, getRegistry(), grammars, editorInstance);

    // 切换到自定义主题
    monaco.editor.setTheme('textmate-dark');
}