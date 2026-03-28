import * as monaco from 'monaco-editor';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001';

// 注入 ViewZone 样式（仅执行一次）
let styleInjected = false;
function injectStyles() {
    if (styleInjected) return;
    styleInjected = true;
    const style = document.createElement('style');
    style.textContent = `
        .codelens-viewzone {
            background: #1a2332;
            border-left: 3px solid #007acc;
            padding: 8px 12px;
            font-family: 'Consolas', 'Courier New', monospace;
            font-size: 12px;
            color: #a9b7c6;
            overflow-y: auto;
            box-sizing: border-box;
            height: 100%;
        }
        .codelens-viewzone-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 6px;
            font-size: 11px;
            color: #6a8099;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        .codelens-viewzone-close {
            background: none;
            border: none;
            color: #6a8099;
            cursor: pointer;
            font-size: 14px;
            padding: 0 4px;
            line-height: 1;
        }
        .codelens-viewzone-close:hover {
            color: #ffffff;
        }
        .codelens-viewzone-body {
            line-height: 1.6;
            white-space: pre-wrap;
            word-break: break-word;
        }
        .codelens-cursor {
            animation: codelens-blink 0.8s infinite;
            color: #007acc;
        }
        @keyframes codelens-blink {
            0%, 50% { opacity: 1; }
            51%, 100% { opacity: 0; }
        }
    `;
    document.head.appendChild(style);
}

// 匹配函数/类声明的正则
const FUNCTION_PATTERNS = [
    /^\s*(export\s+)?(async\s+)?function\s+\w+/,
    /^\s*(export\s+)?(const|let|var)\s+\w+\s*=\s*(async\s+)?\(/,
    /^\s*(export\s+)?(const|let|var)\s+\w+\s*=\s*(async\s+)?function/,
    /^\s*(export\s+)?(const|let|var)\s+\w+\s*=\s*(async\s+)?\w+\s*=>/,
    /^\s*(export\s+)?class\s+\w+/,
];

// 跟踪活跃的 ViewZone（每个行号最多一个）
const activeZones = new Map();

/**
 * 检测某一行是否是函数/类声明
 */
function isFunctionDeclaration(lineContent) {
    return FUNCTION_PATTERNS.some(pattern => pattern.test(lineContent));
}

/**
 * 获取函数体的结束行号（简易大括号匹配）
 */
function getFunctionEndLine(model, startLine) {
    let braceCount = 0;
    let started = false;
    for (let i = startLine; i <= model.getLineCount(); i++) {
        const line = model.getLineContent(i);
        for (const ch of line) {
            if (ch === '{') { braceCount++; started = true; }
            if (ch === '}') braceCount--;
            if (started && braceCount === 0) return i;
        }
    }
    return startLine;
}

/**
 * 调用 AI 流式接口，收集完整文本响应
 */
async function generateWithAI(prompt, onChunk) {
    // 创建临时会话
    const convRes = await fetch(`${API_BASE}/api/conversations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'CodeLens' }),
    });
    if (!convRes.ok) throw new Error('创建会话失败');
    const conv = await convRes.json();

    // 发送 chat 请求
    const response = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: conv.id, message: prompt, editorContext: {} }),
    });
    if (!response.ok) throw new Error('AI 请求失败');

    // 解析 SSE 流
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let result = '';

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
                try {
                    const data = JSON.parse(line.slice(6));
                    if (currentEvent === 'text') {
                        result += data.content;
                        onChunk?.(result);
                    }
                } catch { /* ignore parse errors */ }
            }
        }
    }

    // 清理临时会话
    fetch(`${API_BASE}/api/conversations/${conv.id}`, { method: 'DELETE' }).catch(() => {});

    return result;
}

/**
 * 移除指定行的 ViewZone
 */
function removeZone(editor, lineNumber) {
    const zoneInfo = activeZones.get(lineNumber);
    if (!zoneInfo) return;
    editor.changeViewZones(accessor => accessor.removeZone(zoneInfo.zoneId));
    activeZones.delete(lineNumber);
}

/**
 * 在指定行下方插入/更新 ViewZone 显示内容
 */
function showViewZone(editor, lineNumber, text, isLoading = false) {
    // 先移除已有的
    removeZone(editor, lineNumber);

    const domNode = document.createElement('div');
    domNode.className = 'codelens-viewzone';
    domNode.innerHTML = `
        <div class="codelens-viewzone-header">
            <span>${isLoading ? 'AI 生成中...' : 'AI 代码解释'}</span>
            <button class="codelens-viewzone-close" title="关闭">✕</button>
        </div>
        <div class="codelens-viewzone-body">${escapeHtml(text)}${isLoading ? '<span class="codelens-cursor">|</span>' : ''}</div>
    `;

    // 关闭按钮
    domNode.querySelector('.codelens-viewzone-close').addEventListener('click', () => {
        removeZone(editor, lineNumber);
    });

    editor.changeViewZones(accessor => {
        const zoneId = accessor.addZone({
            afterLineNumber: lineNumber,
            heightInPx: Math.max(60, Math.min(text.split('\n').length * 20 + 40, 300)),
            domNode,
        });
        activeZones.set(lineNumber, { zoneId, domNode });
    });
}

function escapeHtml(text) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');
}

/**
 * 在函数上方插入 JSDoc 注释
 */
function insertComment(editor, model, lineNumber, comment) {
    const indent = model.getLineContent(lineNumber).match(/^(\s*)/)[1];
    const commentLines = comment.split('\n').map(line => indent + line).join('\n');
    const insertText = commentLines + '\n';

    editor.executeEdits('codeLens.addComment', [{
        range: new monaco.Range(lineNumber, 1, lineNumber, 1),
        text: insertText,
        forceMoveMarkers: true,
    }]);
}

/**
 * 注册 CodeLens 到编辑器
 * @param {monaco.editor.IStandaloneCodeEditor} editor - 编辑器实例
 * @returns {monaco.IDisposable} disposable
 */
export function registerCodeLens(editor) {
    injectStyles();

    // 注册命令：代码解释
    const explainCommandId = editor.addCommand(0, async (_ctx, lineNumber) => {
        const model = editor.getModel();
        if (!model) return;

        const endLine = getFunctionEndLine(model, lineNumber);
        const code = model.getValueInRange(
            new monaco.Range(lineNumber, 1, endLine, model.getLineMaxColumn(endLine))
        );

        showViewZone(editor, lineNumber - 1, '正在分析...', true);

        try {
            await generateWithAI(
                `请用中文简洁地解释以下代码的功能和实现思路，不要重复代码本身，直接给出解释：\n\`\`\`\n${code}\n\`\`\``,
                (partial) => showViewZone(editor, lineNumber - 1, partial, true)
            ).then((fullText) => {
                showViewZone(editor, lineNumber - 1, fullText, false);
            });
        } catch (err) {
            showViewZone(editor, lineNumber - 1, '生成失败: ' + err.message, false);
        }
    });

    // 注册命令：函数注释
    const commentCommandId = editor.addCommand(0, async (_ctx, lineNumber) => {
        const model = editor.getModel();
        if (!model) return;

        const endLine = getFunctionEndLine(model, lineNumber);
        const code = model.getValueInRange(
            new monaco.Range(lineNumber, 1, endLine, model.getLineMaxColumn(endLine))
        );

        // 检查上方是否已有 JSDoc 注释
        if (lineNumber > 1) {
            const prevLine = model.getLineContent(lineNumber - 1).trim();
            if (prevLine.endsWith('*/')) {
                return; // 已有注释，不重复生成
            }
        }

        showViewZone(editor, lineNumber - 1, '正在生成注释...', true);

        try {
            const comment = await generateWithAI(
                `请为以下代码生成 JSDoc 注释，只输出注释本身（以 /** 开头，*/ 结尾），不要输出代码，不要用 markdown 代码块包裹：\n\`\`\`\n${code}\n\`\`\``
            );

            removeZone(editor, lineNumber - 1);

            // 提取 JSDoc 部分
            const jsdocMatch = comment.match(/\/\*\*[\s\S]*?\*\//);
            if (jsdocMatch) {
                insertComment(editor, model, lineNumber, jsdocMatch[0]);
            }
        } catch (err) {
            showViewZone(editor, lineNumber - 1, '生成失败: ' + err.message, false);
        }
    });

    // 注册 CodeLens Provider
    const provider = monaco.languages.registerCodeLensProvider('javascript', {
        provideCodeLenses(model) {
            const lenses = [];
            for (let i = 1; i <= model.getLineCount(); i++) {
                const lineContent = model.getLineContent(i);
                if (isFunctionDeclaration(lineContent)) {
                    const range = {
                        startLineNumber: i,
                        startColumn: 1,
                        endLineNumber: i,
                        endColumn: 1,
                    };
                    lenses.push(
                        { range, command: { id: explainCommandId, title: '$(lightbulb) 代码解释', arguments: [i] } },
                        { range, command: { id: commentCommandId, title: '$(edit) 函数注释', arguments: [i] } },
                    );
                }
            }
            return { lenses, dispose() {} };
        },
    });

    return provider;
}