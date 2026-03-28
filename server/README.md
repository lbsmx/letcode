# Gen-AI MCP Server

基于 MCP (Model Context Protocol) 官方 TypeScript SDK 构建的服务端。

## 快速开始

### 1. 安装依赖

```bash
cd server
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
```

编辑 `.env` 文件：

```
PORT=3001
PROJECT_ROOT=/path/to/gen-ai  # MCP 工具可操作的项目目录
```

### 3. 启动服务

```bash
# 开发模式（自动重启）
npm run dev

# 生产模式
npm start
```

## MCP 接口

### 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/mcp` | 客户端到服务端的 JSON-RPC 通信 |
| GET | `/mcp` | SSE 通知通道 |
| DELETE | `/mcp` | 终止会话 |
| GET | `/api/health` | 健康检查 |

### 可用工具

| 工具名 | 功能 | 参数 |
|--------|------|------|
| `read_file` | 读取文件内容 | `path` |
| `write_file` | 写入文件内容 | `path`, `content` |
| `list_directory` | 列出目录内容 | `path` |
| `search_in_file` | 搜索文件内容 | `path`, `pattern` |
| `explain_code` | 解释代码 | `code`, `language` |

## 项目结构

```
server/
├── src/
│   ├── index.js        # 入口 - Express + MCP 集成
│   └── tools/
│       └── index.js    # MCP 工具注册
├── .env.example
├── package.json
└── README.md
```

## MCP 协议说明

MCP 使用 JSON-RPC 2.0 协议通信，通过 `StreamableHTTPServerTransport` 实现：

1. **初始化**: 客户端发送 `initialize` 请求
2. **工具调用**: 客户端通过 `tools/call` 调用工具
3. **会话管理**: 通过 `mcp-session-id` header 维护会话

## 扩展工具

在 `src/tools/index.js` 中添加新工具：

```javascript
server.tool(
    'my_tool',
    {
        param1: z.string().describe('参数描述')
    },
    async ({ param1 }) => {
        // 工具逻辑
        return {
            content: [{
                type: 'text',
                text: '结果'
            }]
        };
    }
);
```

## 参考

- [MCP 官方文档](https://modelcontextprotocol.io)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)