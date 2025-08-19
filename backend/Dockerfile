# 使用官方Node.js 18 LTS镜像
FROM node:18-alpine

# 设置工作目录
WORKDIR /app

# 安装系统依赖（Sharp需要）
RUN apk add --no-cache \
    libc6-compat \
    vips-dev \
    python3 \
    make \
    g++

# 复制package.json和package-lock.json
COPY package*.json ./

# 安装依赖
RUN npm ci --only=production && npm cache clean --force

# 复制应用代码
COPY src/ ./src/
COPY scripts/ ./scripts/

# 创建必要的目录
RUN mkdir -p uploads/images uploads/avatars uploads/documents uploads/temp logs

# 创建非root用户
RUN addgroup -g 1001 -S nodejs && \
    adduser -S node -u 1001 && \
    chown -R node:nodejs /app

# 切换到非root用户
USER node

# 暴露端口
EXPOSE 3000

# 健康检查
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (res) => process.exit(res.statusCode === 200 ? 0 : 1))"

# 启动应用
CMD ["node", "src/app.js"]
