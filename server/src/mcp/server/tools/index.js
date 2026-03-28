import { z } from 'zod';
import vm from 'node:vm';
import chalk from 'chalk';
import CodeFile from '../../../models/CodeFile.js';
import { getIO } from '../../../socket.js';

// 代码执行超时时间（毫秒）
const EXEC_TIMEOUT = 5000;

/**
 * 在沙箱中执行 JS 代码
 * @param {string} code - 要执行的代码
 * @returns {{ output: string, error: string | null }}
 */
// Node.js 特有的 API，不应暴露给沙箱
const BLOCKED_GLOBALS = new Set([
    'process', 'require', 'module', 'exports', '__filename', '__dirname',
    'Buffer', 'global', 'globalThis',
]);

/**
 * 构建沙箱环境：继承所有标准 JS 内置对象，屏蔽 Node.js 特有 API
 */
function buildSandbox(logs) {
    const sandbox = {};

    // 自动继承全局作用域中的所有标准内置对象
    for (const key of Object.getOwnPropertyNames(globalThis)) {
        if (BLOCKED_GLOBALS.has(key)) continue;
        try {
            sandbox[key] = globalThis[key];
        } catch {
            // 某些属性不可读，跳过
        }
    }

    // 覆盖 console 以捕获输出
    sandbox.console = {
        log: (...args) => logs.push(args.map(String).join(' ')),
        error: (...args) => logs.push('[error] ' + args.map(String).join(' ')),
        warn: (...args) => logs.push('[warn] ' + args.map(String).join(' ')),
        info: (...args) => logs.push(args.map(String).join(' ')),
        dir: (...args) => logs.push(args.map(String).join(' ')),
    };

    return sandbox;
}

/**
 * 在沙箱中执行 JS 代码（支持异步：Promise、setTimeout 等）
 * @param {string} code - 要执行的代码
 * @returns {Promise<{ output: string, error: string | null }>}
 */
async function executeCode(code) {
    const logs = [];
    const sandbox = buildSandbox(logs);

    // 追踪定时器，用于等待异步回调完成 & 清理
    const activeTimers = new Set();
    const activeIntervals = new Set();
    let pendingTimers = 0;
    let onSettle;
    const settlePromise = new Promise(resolve => { onSettle = resolve; });

    const checkSettle = () => {
        if (pendingTimers <= 0) onSettle();
    };

    // 包装 setTimeout：追踪待完成的定时器
    sandbox.setTimeout = (fn, delay, ...args) => {
        pendingTimers++;
        const id = setTimeout((...a) => {
            activeTimers.delete(id);
            pendingTimers--;
            try { fn(...a); } catch (e) { logs.push('[error] ' + e.message); }
            checkSettle();
        }, delay, ...args);
        activeTimers.add(id);
        return id;
    };

    sandbox.clearTimeout = (id) => {
        if (activeTimers.has(id)) {
            activeTimers.delete(id);
            pendingTimers--;
            checkSettle();
        }
        clearTimeout(id);
    };

    sandbox.setInterval = (fn, delay, ...args) => {
        const id = setInterval((...a) => {
            try { fn(...a); } catch (e) { logs.push('[error] ' + e.message); }
        }, delay, ...args);
        activeIntervals.add(id);
        return id;
    };

    sandbox.clearInterval = (id) => {
        activeIntervals.delete(id);
        clearInterval(id);
    };

    // 执行结束后清理所有未完成的定时器
    const cleanup = () => {
        for (const id of activeTimers) clearTimeout(id);
        for (const id of activeIntervals) clearInterval(id);
        activeTimers.clear();
        activeIntervals.clear();
    };

    try {
        const context = vm.createContext(sandbox);
        const script = new vm.Script(code, { filename: 'solution.js' });
        let result = script.runInContext(context, { timeout: EXEC_TIMEOUT });

        // 如果返回 Promise，等待其完成
        if (result && typeof result.then === 'function') {
            result = await Promise.race([
                result,
                new Promise((_, reject) =>
                    setTimeout(() => reject(new Error('Async execution timeout')), EXEC_TIMEOUT)
                ),
            ]);
        }

        // 如果有 pending 的定时器，等待它们完成（受总超时限制）
        if (pendingTimers > 0) {
            await Promise.race([
                settlePromise,
                new Promise(resolve => setTimeout(resolve, EXEC_TIMEOUT)),
            ]);
        }

        // 如果有返回值且没有 console 输出，把返回值也加上
        if (result !== undefined && logs.length === 0) {
            logs.push(String(result));
        }

        return { output: logs.join('\n'), error: null };
    } catch (err) {
        return {
            output: logs.join('\n'),
            error: err.message,
        };
    } finally {
        cleanup();
    }
}

/**
 * 注册所有 MCP 工具
 * @param {McpServer} server
 */
export function registerTools(server) {

    // 工具1: 执行 JS 代码
    server.tool(
        'run_code',
        {
            code: z.string().describe('要执行的 JavaScript 代码'),
        },
        async ({ code }) => {
            const { output, error } = await executeCode(code);

            let text = '';
            if (output) text += `Output:\n${output}`;
            if (error) text += `${output ? '\n' : ''}Error:\n${error}`;
            if (!output && !error) text = '(no output)';

            return {
                content: [{ type: 'text', text }],
                isError: !!error,
            };
        }
    );

    // 工具2: 用测试用例验证纯函数（输入→输出的同步函数）
    // 对于 debounce/throttle/EventEmitter 等涉及时间、回调、状态的函数，应使用 run_code 编写完整测试脚本
    server.tool(
        'run_tests',
        {
            code: z.string().describe('用户编写的 JavaScript 代码（应包含待测试的函数）'),
            functionName: z.string().describe('要测试的函数名称，不传则自动从代码中检测').optional(),
            testCases: z.string().describe('测试用例 JSON 字符串，格式: [{"input": [参数1, 参数2], "expected": 期望返回值}]。仅适用于纯函数（同步、输入→输出直接映射）。对于返回函数、涉及定时器/回调/异步的场景请改用 run_code 工具'),
        },
        async ({ code, functionName, testCases: testCasesStr }) => {
            // 未传 functionName 时，自动从代码中检测（支持 function 声明和 const/let/var 赋值）
            if (!functionName) {
                const match = code.match(/function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(/)
                    || code.match(/(?:const|let|var)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=/);
                if (!match) {
                    return {
                        content: [{ type: 'text', text: 'Error: functionName not provided and no function declaration found in code' }],
                        isError: true,
                    };
                }
                functionName = match[1];
            }

            // 解析 testCases JSON 字符串
            let testCases;
            try {
                testCases = JSON.parse(testCasesStr);
            } catch {
                return {
                    content: [{ type: 'text', text: `Error: testCases is not valid JSON: ${testCasesStr}` }],
                    isError: true,
                };
            }

            if (!Array.isArray(testCases) || testCases.length === 0) {
                return {
                    content: [{ type: 'text', text: 'Error: testCases must be a non-empty array' }],
                    isError: true,
                };
            }

            // 先验证函数是否存在且可调用
            const checkCode = `${code}\ntypeof ${functionName}`;
            const checkResult = await executeCode(checkCode);
            if (checkResult.error) {
                return {
                    content: [{ type: 'text', text: `Error: code execution failed: ${checkResult.error}` }],
                    isError: true,
                };
            }
            if (checkResult.output !== 'function') {
                return {
                    content: [{ type: 'text', text: `Error: "${functionName}" is not a function (typeof = "${checkResult.output}"). Please check the functionName parameter.` }],
                    isError: true,
                };
            }

            const results = [];
            let passed = 0;

            for (let i = 0; i < testCases.length; i++) {
                const { input, expected } = testCases[i];
                // 将参数序列化：字符串类型的参数如果看起来像 JS 表达式（箭头函数等）则直接嵌入，否则 JSON.stringify
                const argsStr = input.map(arg => {
                    if (typeof arg === 'string' && /^\(.*\)\s*=>|^function\s*\(/.test(arg)) {
                        return arg; // 函数表达式直接嵌入
                    }
                    return JSON.stringify(arg);
                }).join(', ');

                const callCode = `
                    ${code}
                    const __result__ = ${functionName}(${argsStr});
                    __result__ === undefined ? '__undefined__' : JSON.stringify(__result__);
                `;

                const { output, error } = await executeCode(callCode);

                if (error) {
                    results.push(`Case ${i + 1}: ❌ Runtime Error - ${error}`);
                } else {
                    const isUndefined = output === '__undefined__';
                    let actual;
                    if (isUndefined) {
                        actual = undefined;
                    } else {
                        try {
                            actual = JSON.parse(output);
                        } catch {
                            actual = output;
                        }
                    }

                    const expectedStr = JSON.stringify(expected);
                    const actualStr = isUndefined ? 'undefined' : JSON.stringify(actual);

                    if (expectedStr === actualStr) {
                        passed++;
                        results.push(`Case ${i + 1}: ✅ Passed`);
                    } else {
                        results.push(`Case ${i + 1}: ❌ Failed | Input: (${argsStr}) | Expected: ${expectedStr} | Got: ${actualStr}`);
                    }
                }
            }

            const summary = `${passed}/${testCases.length} passed`;
            const text = `${summary}\n${results.join('\n')}`;

            return {
                content: [{ type: 'text', text }],
                isError: passed < testCases.length,
            };
        }
    );

    // 工具3: 读取编辑器中的代码
    server.tool(
        'read_code',
        {
            filename: z.string().describe('文件名').default('solution.js'),
            userId: z.string().describe('用户ID（系统自动注入）').optional(),
        },
        async ({ filename, userId }) => {
            const query = { filename };
            if (userId) query.userId = userId;
            const file = await CodeFile.findOne(query);
            if (!file) {
                return {
                    content: [{ type: 'text', text: `File "${filename}" not found` }],
                    isError: true,
                };
            }
            return {
                content: [{ type: 'text', text: file.content }],
                isError: false,
            };
        }
    );

    // 工具4: 修改编辑器中的代码（写入 DB 并推送前端）
    server.tool(
        'edit_code',
        {
            filename: z.string().describe('文件名，默认 solution.js').default('solution.js'),
            content: z.string().describe('修改后的完整代码内容'),
            userId: z.string().describe('用户ID（系统自动注入）').optional(),
        },
        async ({ filename, content, userId }) => {
            const query = { filename };
            if (userId) query.userId = userId;
            const file = await CodeFile.findOneAndUpdate(
                query,
                { content },
                { upsert: true, new: true },
            );

            // 通过 WebSocket 推送给对应用户
            const io = getIO();
            if (userId) {
                io.to(`user:${userId}`).emit('code_update', {
                    filename: file.filename,
                    content: file.content,
                });
            } else {
                io.emit('code_update', {
                    filename: file.filename,
                    content: file.content,
                });
            }

            return {
                content: [{ type: 'text', text: `File "${filename}" updated successfully` }],
                isError: false,
            };
        }
    );

    console.log(chalk.green('✅ MCP Tools registered: run_code, run_tests, read_code, edit_code'));
}