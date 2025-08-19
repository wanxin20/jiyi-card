#!/bin/bash

# 记忆卡后端 API 测试脚本
# 使用方法: bash test_api.sh

BASE_URL="http://localhost:3000"
echo "🚀 开始测试记忆卡后端 API..."
echo "服务器地址: $BASE_URL"
echo ""

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 测试函数
test_endpoint() {
    local method=$1
    local endpoint=$2
    local data=$3
    local headers=$4
    local description=$5
    
    echo -e "${YELLOW}测试: $description${NC}"
    echo "请求: $method $endpoint"
    
    if [ -z "$data" ]; then
        response=$(curl -s -w "%{http_code}" -X $method "$BASE_URL$endpoint" $headers)
    else
        response=$(curl -s -w "%{http_code}" -X $method "$BASE_URL$endpoint" -H "Content-Type: application/json" $headers -d "$data")
    fi
    
    http_code="${response: -3}"
    body="${response%???}"
    
    if [ "$http_code" -ge 200 ] && [ "$http_code" -lt 300 ]; then
        echo -e "${GREEN}✅ 成功 ($http_code)${NC}"
    elif [ "$http_code" -eq 401 ]; then
        echo -e "${YELLOW}🔒 需要认证 ($http_code)${NC}"
    else
        echo -e "${RED}❌ 失败 ($http_code)${NC}"
    fi
    
    if [ ${#body} -gt 0 ]; then
        echo "响应: $body" | jq '.' 2>/dev/null || echo "响应: $body"
    fi
    echo ""
}

# 1. 基础健康检查
echo "=== 1. 基础健康检查 ==="
test_endpoint "GET" "/health" "" "" "服务器健康检查"

# 2. 测试需要认证的接口（应该返回401）
echo "=== 2. 认证保护测试 ==="
test_endpoint "GET" "/api/v1/users/profile" "" "" "获取用户资料（无token）"
test_endpoint "GET" "/api/v1/friends" "" "" "获取好友列表（无token）"
test_endpoint "GET" "/api/v1/tags" "" "" "获取标签列表（无token）"

# 3. 测试初始化数据
echo "=== 3. 初始化系统数据 ==="
echo "💡 提示: 如果数据库是空的，建议先运行数据初始化脚本"
echo "命令: cd backend && node scripts/init-data.js"
echo ""

echo "🎯 测试完成！"
echo ""
echo "📖 接下来的步骤:"
echo "1. 如果数据库是空的，运行: cd backend && node scripts/init-data.js"
echo "2. 使用 Postman 或其他工具测试完整的 API 流程"
echo "3. 查看 swagger 文档（如果配置了的话）"
echo ""
echo "🔑 认证流程:"
echo "   • 微信登录: POST /api/v1/auth/login"
echo "   • 获取到 token 后，在 Header 中添加: Authorization: Bearer <token>"
echo "   • 然后就可以访问其他需要认证的接口了"
