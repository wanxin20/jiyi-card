#!/bin/bash

# 记忆Card后端启动脚本

echo "🚀 启动记忆Card后端服务..."

# 检查Node.js版本
NODE_VERSION=$(node -v)
echo "📋 Node.js版本: $NODE_VERSION"

# 检查是否存在.env文件
if [ ! -f ".env" ]; then
    echo "⚠️  警告: 未找到.env配置文件"
    echo "📝 请复制env.example为.env并配置相关参数"
    
    if [ -f "env.example" ]; then
        read -p "🤔 是否要复制env.example为.env? (y/n): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            cp env.example .env
            echo "✅ 已复制env.example为.env"
            echo "📝 请编辑.env文件配置相关参数"
        fi
    fi
fi

# 检查依赖是否安装
if [ ! -d "node_modules" ]; then
    echo "📦 安装项目依赖..."
    npm install
fi

# 创建必要的目录
mkdir -p uploads/images
mkdir -p uploads/avatars  
mkdir -p uploads/documents
mkdir -p uploads/temp
mkdir -p logs

echo "📁 已创建上传目录和日志目录"

# 检查MongoDB连接
echo "🔍 检查服务依赖..."

# 启动开发服务器
if [ "$1" = "prod" ]; then
    echo "🏭 启动生产环境服务器..."
    NODE_ENV=production node src/app.js
else
    echo "🛠️  启动开发环境服务器..."
    npm run dev
fi
