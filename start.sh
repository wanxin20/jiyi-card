#!/bin/bash

# 记忆Card交友小程序 - 一键启动脚本
# 使用方法: bash start.sh [options]

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 配置
BACKEND_DIR="backend"
FRONTEND_DIR="frontend"
BACKEND_PORT=3000
FRONTEND_PORT=5173

# 函数：打印彩色消息
print_message() {
    local color=$1
    local message=$2
    echo -e "${color}${message}${NC}"
}

# 函数：检查命令是否存在
check_command() {
    if ! command -v $1 &> /dev/null; then
        print_message $RED "❌ $1 未安装，请先安装 $1"
        exit 1
    fi
}

# 函数：检查端口是否被占用
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        print_message $YELLOW "⚠️  端口 $port 已被占用"
        return 1
    fi
    return 0
}

# 函数：启动后端
start_backend() {
    print_message $BLUE "🚀 启动后端服务..."
    
    cd $BACKEND_DIR
    
    # 检查依赖
    if [ ! -d "node_modules" ]; then
        print_message $YELLOW "📦 安装后端依赖..."
        npm install
    fi
    
    # 检查环境配置
    if [ ! -f ".env" ]; then
        print_message $YELLOW "⚙️  创建环境配置文件..."
        if [ -f ".env.example" ]; then
            cp .env.example .env
            print_message $YELLOW "请编辑 backend/.env 文件配置数据库和微信参数"
        else
            cat > .env << EOF
NODE_ENV=development
PORT=3000
MONGODB_URI=mongodb://localhost:27017/jiyicard
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
WECHAT_APP_ID=your_wechat_app_id
WECHAT_APP_SECRET=your_wechat_app_secret
EOF
            print_message $YELLOW "已创建基础 .env 文件，请根据需要修改配置"
        fi
    fi
    
    # 检查数据库连接和初始化数据
    print_message $BLUE "🗄️  检查数据库..."
    if npm run init-data >/dev/null 2>&1; then
        print_message $GREEN "✅ 数据库初始化完成"
    else
        print_message $YELLOW "⚠️  数据库初始化失败，请检查MongoDB是否运行"
    fi
    
    # 启动后端服务
    if check_port $BACKEND_PORT; then
        print_message $GREEN "✅ 后端服务启动中... (端口: $BACKEND_PORT)"
        npm run dev &
        BACKEND_PID=$!
        echo $BACKEND_PID > ../backend.pid
    else
        print_message $RED "❌ 后端端口 $BACKEND_PORT 被占用"
        exit 1
    fi
    
    cd ..
}

# 函数：启动前端
start_frontend() {
    print_message $BLUE "🎨 启动前端服务..."
    
    cd $FRONTEND_DIR
    
    # 检查依赖
    if [ ! -d "node_modules" ]; then
        print_message $YELLOW "📦 安装前端依赖..."
        npm install
    fi
    
    # 检查环境配置
    if [ ! -f ".env" ]; then
        print_message $YELLOW "⚙️  创建前端环境配置..."
        cat > .env << EOF
VITE_BASE_URL=http://localhost:3000
VITE_SOCKET_URL=ws://localhost:3000
VITE_APP_NAME=记忆Card交友小程序
VITE_VERSION=1.0.0
EOF
        print_message $GREEN "✅ 前端环境配置已创建"
    fi
    
    # 启动前端服务
    print_message $GREEN "✅ 前端服务启动中..."
    
    # 根据参数选择启动方式
    case $1 in
        "h5")
            print_message $BLUE "🌐 启动H5开发服务器..."
            npm run dev:h5 &
            ;;
        "mp-weixin")
            print_message $BLUE "📱 构建微信小程序..."
            npm run dev:mp-weixin
            print_message $GREEN "✅ 小程序构建完成，请在微信开发者工具中打开 dist/dev/mp-weixin 目录"
            ;;
        *)
            print_message $BLUE "🌐 默认启动H5开发服务器..."
            npm run dev:h5 &
            ;;
    esac
    
    FRONTEND_PID=$!
    if [ ! -z "$FRONTEND_PID" ]; then
        echo $FRONTEND_PID > ../frontend.pid
    fi
    
    cd ..
}

# 函数：停止服务
stop_services() {
    print_message $YELLOW "🛑 停止服务..."
    
    # 停止后端
    if [ -f "backend.pid" ]; then
        PID=$(cat backend.pid)
        if kill -0 $PID 2>/dev/null; then
            kill $PID
            print_message $GREEN "✅ 后端服务已停止"
        fi
        rm -f backend.pid
    fi
    
    # 停止前端
    if [ -f "frontend.pid" ]; then
        PID=$(cat frontend.pid)
        if kill -0 $PID 2>/dev/null; then
            kill $PID
            print_message $GREEN "✅ 前端服务已停止"
        fi
        rm -f frontend.pid
    fi
    
    # 额外清理端口占用的进程
    if lsof -Pi :$BACKEND_PORT -sTCP:LISTEN -t >/dev/null 2>&1; then
        lsof -ti:$BACKEND_PORT | xargs kill -9 2>/dev/null || true
    fi
    
    if lsof -Pi :$FRONTEND_PORT -sTCP:LISTEN -t >/dev/null 2>&1; then
        lsof -ti:$FRONTEND_PORT | xargs kill -9 2>/dev/null || true
    fi
}

# 函数：检查服务状态
check_status() {
    print_message $BLUE "📊 检查服务状态..."
    
    # 检查后端
    if curl -s http://localhost:$BACKEND_PORT/health >/dev/null 2>&1; then
        print_message $GREEN "✅ 后端服务运行正常 (http://localhost:$BACKEND_PORT)"
    else
        print_message $RED "❌ 后端服务未运行"
    fi
    
    # 检查前端
    if curl -s http://localhost:$FRONTEND_PORT >/dev/null 2>&1; then
        print_message $GREEN "✅ 前端服务运行正常 (http://localhost:$FRONTEND_PORT)"
    else
        print_message $RED "❌ 前端服务未运行"
    fi
}

# 函数：显示帮助
show_help() {
    echo "记忆Card交友小程序 - 启动脚本"
    echo ""
    echo "用法: bash start.sh [选项]"
    echo ""
    echo "选项:"
    echo "  start [platform]    启动服务 (platform: h5, mp-weixin)"
    echo "  stop               停止所有服务"
    echo "  restart [platform] 重启服务"
    echo "  status             检查服务状态"
    echo "  setup              环境设置向导"
    echo "  help               显示帮助信息"
    echo ""
    echo "示例:"
    echo "  bash start.sh start h5          # 启动H5开发环境"
    echo "  bash start.sh start mp-weixin   # 构建微信小程序"
    echo "  bash start.sh stop              # 停止所有服务"
    echo "  bash start.sh restart h5        # 重启H5服务"
}

# 函数：环境设置向导
setup_environment() {
    print_message $BLUE "🔧 环境设置向导"
    
    # 检查Node.js
    check_command "node"
    NODE_VERSION=$(node -v)
    print_message $GREEN "✅ Node.js $NODE_VERSION"
    
    # 检查npm
    check_command "npm"
    NPM_VERSION=$(npm -v)
    print_message $GREEN "✅ npm $NPM_VERSION"
    
    # 检查MongoDB
    if command -v mongod &> /dev/null; then
        print_message $GREEN "✅ MongoDB 已安装"
    else
        print_message $YELLOW "⚠️  MongoDB 未安装，请安装MongoDB数据库"
        print_message $BLUE "安装命令 (Ubuntu): sudo apt install mongodb"
        print_message $BLUE "安装命令 (macOS): brew install mongodb"
    fi
    
    # 检查Git
    if command -v git &> /dev/null; then
        print_message $GREEN "✅ Git 已安装"
    else
        print_message $YELLOW "⚠️  建议安装Git进行版本控制"
    fi
    
    print_message $BLUE "📋 环境检查完成"
    print_message $YELLOW "下一步: 配置环境变量和启动服务"
    print_message $BLUE "运行: bash start.sh start"
}

# 主函数
main() {
    print_message $GREEN "🎯 记忆Card交友小程序启动脚本"
    print_message $BLUE "作者: JiYiCard Team"
    echo ""
    
    case "${1:-start}" in
        "start")
            start_backend
            sleep 3  # 等待后端启动
            start_frontend ${2:-h5}
            
            echo ""
            print_message $GREEN "🎉 服务启动完成！"
            print_message $BLUE "后端API: http://localhost:$BACKEND_PORT"
            if [ "${2:-h5}" = "h5" ]; then
                print_message $BLUE "前端H5: http://localhost:$FRONTEND_PORT"
            fi
            print_message $YELLOW "按 Ctrl+C 停止服务"
            
            # 等待用户中断
            trap stop_services INT
            wait
            ;;
        "stop")
            stop_services
            ;;
        "restart")
            stop_services
            sleep 2
            start_backend
            sleep 3
            start_frontend ${2:-h5}
            ;;
        "status")
            check_status
            ;;
        "setup")
            setup_environment
            ;;
        "help"|"--help"|"-h")
            show_help
            ;;
        *)
            print_message $RED "❌ 未知选项: $1"
            show_help
            exit 1
            ;;
    esac
}

# 运行主函数
main "$@"
