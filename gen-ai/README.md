# AI 对话应用 - Gen AI

一个基于 Vue 3 + Vite 构建的 AI 对话应用，使用 DeepSeek API 提供智能对话功能。

## ✨ 特性

- 🤖 **智能对话** - 基于 DeepSeek 大语言模型
- 🇨🇳 **国内直连** - 无需特殊网络环境
- 💰 **成本低廉** - 比其他方案更经济实惠
- ⚡ **响应快速** - 国内访问速度优秀
- 🎨 **界面美观** - 现代化的聊天界面设计

## 🚀 快速开始

### 1. 克隆项目

```bash
git clone <your-repo-url>
cd gen-ai
```

### 2. 安装依赖

```bash
npm install
```

### 3. 配置 API Key

创建 `.env` 文件并添加你的 DeepSeek API Key：

```bash
VITE_DEEPSEEK_API_KEY=your_deepseek_api_key_here
```

> 💡 如何获取 API Key？请查看 [DEEPSEEK_SETUP.md](./DEEPSEEK_SETUP.md)

### 4. 启动开发服务器

```bash
npm run dev
```

访问 `http://localhost:3000` 开始使用！

## 📦 技术栈

- **前端框架**: Vue 3 + Composition API
- **构建工具**: Vite
- **路由**: Vue Router
- **AI 模型**: DeepSeek (via OpenAI SDK)
- **样式**: 原生 CSS

## 📖 文档

- [DeepSeek 配置指南](./DEEPSEEK_SETUP.md) - 详细的 API 配置说明
- [部署指南](./DEPLOYMENT.md) - 各平台部署教程

## 🛠️ 可用命令

```bash
# 开发环境
npm run dev

# 构建生产版本
npm run build

# 预览生产构建
npm run preview

# 代码格式化
npm run format
```

## 📁 项目结构

```
gen-ai/
├── src/
│   ├── components/       # Vue 组件
│   │   └── ChatBox.vue  # AI 对话组件
│   ├── hooks/           # 自定义 hooks
│   │   └── useGenAi.js  # AI 接口封装
│   ├── router/          # 路由配置
│   ├── views/           # 页面组件
│   ├── App.vue          # 根组件
│   └── main.js          # 入口文件
├── public/              # 静态资源
├── .env                 # 环境变量（不提交）
├── .env.example         # 环境变量模板
└── README.md            # 项目说明
```

## 🔒 安全提示

- ✅ `.env` 文件已在 `.gitignore` 中，不会被提交
- ✅ 生产环境建议通过后端代理 API 调用
- ⚠️ 不要在代码中硬编码 API Key

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

MIT License

---

**项目基于 DeepSeek API** - [了解更多](https://www.deepseek.com/)
