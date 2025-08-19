#!/bin/bash

set -e  # 出错时退出

# 获取环境参数，默认为生产环境（Sealos部署）
app_env=${1:-production}

# 切换到后端目录
cd /home/devbox/project/backend

# 检查并清理可能占用端口的进程
cleanup_port() {
    local port=${1:-3000}
    echo "🔍 检查端口 $port 占用情况..."
    
    # 查找占用端口的进程并清理
    local pids=$(ps aux | grep "node.*app.js" | grep -v grep | awk '{print $2}' || true)
    if [ ! -z "$pids" ]; then
        echo "⚠️  发现运行中的Node.js进程: $pids"
        echo "🛑 正在清理旧进程..."
        echo "$pids" | xargs -r kill -TERM || true
        sleep 2
        # 如果进程仍在运行，强制杀死
        echo "$pids" | xargs -r kill -KILL 2>/dev/null || true
        sleep 1
        echo "✅ 进程清理完成"
    else
        echo "✅ 端口 $port 未被占用"
    fi
}

# 清理端口
cleanup_port $PORT

echo "🚀 启动 JiYiCard 后端服务..."
echo "📁 工作目录: $(pwd)"
echo "🌍 环境: $app_env"

# 检查必要文件是否存在
if [ ! -f "package.json" ]; then
    echo "❌ 错误: package.json 不存在"
    exit 1
fi

if [ ! -f "src/app.js" ]; then
    echo "❌ 错误: src/app.js 不存在"
    exit 1
fi

# 设置环境变量
export NODE_ENV=${app_env}
# 支持多种端口配置：优先使用环境变量，否则根据环境选择默认端口
if [ -z "$PORT" ]; then
    if [ "$app_env" = "development" ] || [ "$app_env" = "dev" ]; then
        export PORT=8000  # 开发环境默认使用8000端口
    else
        export PORT=3000  # 生产环境默认使用3000端口
    fi
else
    export PORT=${PORT}
fi

echo "🔧 环境变量配置:"
echo "   NODE_ENV: $NODE_ENV"
echo "   PORT: $PORT"

# 检查Node.js和npm版本
echo "📦 运行环境:"
node --version
npm --version

# 根据环境选择启动方式
if [ "$app_env" = "development" ] || [ "$app_env" = "dev" ]; then
    echo "🔧 启动开发环境..."
    echo "   使用: npm run dev (nodemon)"
    npm run dev
else
    echo "🚀 启动生产环境..."
    echo "   使用: npm start (node)"
    
    # 生产环境直接使用 node 启动
    NODE_ENV=production PORT=$PORT node src/app.js
fi
