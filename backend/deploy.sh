#!/bin/bash

# 记忆Card后端部署脚本
# 使用方法: ./deploy.sh [环境类型]
# 环境类型: dev | prod | full

ENV_TYPE=${1:-prod}

echo "🚀 开始部署记忆Card后端 - 环境: $ENV_TYPE"

# 检查Docker是否安装
if ! command -v docker &> /dev/null; then
    echo "❌ Docker未安装，请先安装Docker"
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose未安装，请先安装Docker Compose"
    exit 1
fi

# 创建必要的目录
echo "📁 创建必要的目录..."
mkdir -p uploads/images uploads/avatars uploads/documents uploads/temp
mkdir -p logs
mkdir -p nginx

# 设置权限
chmod 755 uploads logs

case $ENV_TYPE in
    "dev")
        echo "🔨 开发环境部署..."
        docker-compose -f docker-compose.yml up -d
        ;;
    "prod")
        echo "🏭 生产环境部署（仅应用+Redis）..."
        # 检查环境变量文件
        if [ ! -f "deploy.env" ]; then
            echo "❌ 未找到 deploy.env 文件，请先配置环境变量"
            exit 1
        fi
        docker-compose -f docker-compose.prod.yml --env-file deploy.env up -d
        ;;
    "full")
        echo "🎯 完整环境部署（包含MongoDB）..."
        docker-compose -f docker-compose.yml --env-file deploy.env up -d
        ;;
    *)
        echo "❌ 无效的环境类型: $ENV_TYPE"
        echo "使用方法: ./deploy.sh [dev|prod|full]"
        exit 1
        ;;
esac

echo "⏳ 等待服务启动..."
sleep 10

# 检查服务状态
echo "🔍 检查服务状态..."
if curl -f http://localhost:3000/health > /dev/null 2>&1; then
    echo "✅ 后端服务启动成功！"
    echo "🌐 服务地址: http://localhost:3000"
    echo "📊 健康检查: http://localhost:3000/health"
else
    echo "❌ 后端服务启动失败，请检查日志:"
    docker-compose logs app
    exit 1
fi

echo "📋 查看运行中的容器:"
docker ps | grep jiyicard

echo "🎉 部署完成！"

# 显示有用的命令
echo ""
echo "📖 常用命令:"
echo "  查看日志: docker-compose logs -f app"
echo "  停止服务: docker-compose down"
echo "  重启服务: docker-compose restart app"
echo "  进入容器: docker exec -it jiyicard-backend-prod sh"
