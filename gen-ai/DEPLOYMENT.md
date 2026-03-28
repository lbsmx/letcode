# 部署指南

本文档说明如何在不同平台部署本项目，并正确配置 DeepSeek API 密钥。

## 📋 前置准备

确保你已经：
1. 拥有 DeepSeek API Key
2. 项目代码已推送到 Git 仓库（GitHub/GitLab/Gitee 等）
3. `.env` 文件已被 `.gitignore` 忽略（✅ 已配置）

---

## 🚀 部署平台配置

### 1. Vercel 部署

#### 方式一：通过 Vercel Dashboard
1. 访问 [Vercel](https://vercel.com) 并登录
2. 点击 "New Project" 导入你的 Git 仓库
3. 在 "Environment Variables" 部分添加：
   - **Key**: `VITE_DEEPSEEK_API_KEY`
   - **Value**: `你的 DeepSeek API Key`
   - **Environment**: Production (and Preview if needed)
4. 点击 "Deploy"

#### 方式二：通过 Vercel CLI
```bash
# 安装 Vercel CLI
npm i -g vercel

# 登录
vercel login

# 部署并设置环境变量
vercel --prod
vercel env add VITE_DEEPSEEK_API_KEY production
# 输入你的 DeepSeek API Key
```

---

### 2. Netlify 部署

#### 方式一：通过 Netlify Dashboard
1. 访问 [Netlify](https://netlify.com) 并登录
2. 点击 "Add new site" → "Import an existing project"
3. 连接你的 Git 仓库
4. 在 "Build settings" 中：
   - Build command: `npm run build`
   - Publish directory: `dist`
5. 点击 "Show advanced" → "New variable"
   - **Key**: `VITE_DEEPSEEK_API_KEY`
   - **Value**: `你的 DeepSeek API Key`
6. 点击 "Deploy site"

#### 方式二：通过 Netlify CLI
```bash
# 安装 Netlify CLI
npm i -g netlify-cli

# 登录
netlify login

# 初始化并部署
netlify init

# 设置环境变量
netlify env:set VITE_DEEPSEEK_API_KEY your_deepseek_api_key
```

---

### 3. GitHub Pages (使用 GitHub Actions)

创建 `.github/workflows/deploy.yml`：

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [ main ]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
    
    - name: Install dependencies
      run: npm ci
    
    - name: Build
      env:
        VITE_DEEPSEEK_API_KEY: ${{ secrets.VITE_DEEPSEEK_API_KEY }}
      run: npm run build
    
    - name: Deploy
      uses: peaceiris/actions-gh-pages@v3
      with:
        github_token: ${{ secrets.GITHUB_TOKEN }}
        publish_dir: ./dist
```

**配置 GitHub Secrets：**
1. 进入你的 GitHub 仓库
2. Settings → Secrets and variables → Actions
3. 点击 "New repository secret"
   - **Name**: `VITE_DEEPSEEK_API_KEY`
   - **Value**: `你的 DeepSeek API Key`

---

### 4. 云服务器 (阿里云/腾讯云/AWS)

#### 使用 Nginx 部署

```bash
# 1. 连接到服务器
ssh user@your-server-ip

# 2. 克隆代码
git clone https://github.com/your-username/your-repo.git
cd your-repo

# 3. 创建生产环境配置
cat > .env.production <<EOF
VITE_DEEPSEEK_API_KEY=your_deepseek_api_key
EOF

# 4. 安装依赖并构建
npm install
npm run build

# 5. 配置 Nginx
sudo nano /etc/nginx/sites-available/your-app

# Nginx 配置示例：
# server {
#     listen 80;
#     server_name your-domain.com;
#     root /path/to/your-repo/dist;
#     index index.html;
#     location / {
#         try_files $uri $uri/ /index.html;
#     }
# }

# 6. 启用站点并重启 Nginx
sudo ln -s /etc/nginx/sites-available/your-app /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

---

### 5. Docker 部署

创建 `Dockerfile`：

```dockerfile
FROM node:18-alpine as build

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .

# 构建时传入环境变量
ARG VITE_DEEPSEEK_API_KEY
ENV VITE_DEEPSEEK_API_KEY=$VITE_DEEPSEEK_API_KEY

RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

**构建和运行：**

```bash
# 构建镜像
docker build \
  --build-arg VITE_DEEPSEEK_API_KEY=your_deepseek_api_key \
  -t your-app .

# 运行容器
docker run -p 80:80 your-app
```

或使用 `docker-compose.yml`：

```yaml
version: '3.8'

services:
  app:
    build:
      context: .
      args:
        VITE_DEEPSEEK_API_KEY: ${VITE_DEEPSEEK_API_KEY}
    ports:
      - "80:80"
    environment:
      - NODE_ENV=production
```

运行：
```bash
# 从 .env 文件加载环境变量
docker-compose up -d
```

---

## 🔒 安全最佳实践

### 1. 密钥轮换
定期更换 API Key，更新步骤：
1. 在 DeepSeek 平台生成新密钥
2. 在部署平台更新环境变量
3. 重新部署应用
4. 删除旧密钥

### 2. 环境隔离
为不同环境使用不同的密钥：
- **开发环境**: 本地 `.env` 文件
- **预览环境**: 部署平台的 Preview 环境变量
- **生产环境**: 部署平台的 Production 环境变量

### 3. 访问控制
建议在生产环境中：
- 通过后端代理 API 调用
- 避免在前端直接暴露 API Key
- 设置请求频率限制

### 4. 监控告警
- 在 DeepSeek 平台监控 API 使用情况
- 设置余额告警
- 监控异常流量

---

## 🧪 验证部署

部署完成后，验证环境变量是否正确加载：

```javascript
// 在浏览器控制台运行
console.log('API Key 已配置:', !!import.meta.env.VITE_DEEPSEEK_API_KEY);
// 应该输出: API Key 已配置: true
```

**注意**: 不要输出完整的 API Key！

---

## ❓ 常见问题

### Q: 环境变量没有生效？
A: 确保：
1. 环境变量名以 `VITE_` 开头（Vite 要求）
2. 修改环境变量后重新构建和部署
3. 清除浏览器缓存

### Q: 如何在不同环境使用不同配置？
A: 创建多个环境文件：
- `.env.development` - 开发环境
- `.env.staging` - 预发布环境  
- `.env.production` - 生产环境

### Q: API Key 泄露了怎么办？
A: 立即采取以下措施：
1. 在 DeepSeek 平台**立即删除**泄露的密钥
2. 生成新密钥并更新部署配置
3. 检查 API 使用日志，查看是否有异常调用
4. 考虑通过后端代理 API 调用

---

## 📚 相关资源

- [Vite 环境变量文档](https://vitejs.dev/guide/env-and-mode.html)
- [DeepSeek API 文档](https://platform.deepseek.com/api-docs/)
- [Vercel 环境变量配置](https://vercel.com/docs/concepts/projects/environment-variables)
- [Netlify 环境变量配置](https://docs.netlify.com/environment-variables/overview/)