# 记忆Card后端 Docker部署指南

## 🚀 快速部署

### 方式一：使用外部数据库（推荐用于生产环境）

```bash
# 1. 配置环境变量
cp deploy.env .env
# 编辑 .env 文件，修改数据库连接等配置

# 2. 快速部署
./deploy.sh prod

# 3. 验证部署
curl http://localhost:3000/health
```

### 方式二：完整环境部署（包含MongoDB）

```bash
# 1. 配置环境变量
cp deploy.env .env

# 2. 部署完整环境
./deploy.sh full

# 3. 验证部署
curl http://localhost:3000/health
```

## 📋 详细部署步骤

### 1. 环境准备

确保服务器已安装：
- Docker 20.10+
- Docker Compose 2.0+

```bash
# 检查Docker版本
docker --version
docker-compose --version

# 如果未安装，运行安装脚本
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh
```

### 2. 配置环境变量

复制并编辑环境配置文件：

```bash
cp deploy.env .env
vim .env  # 或使用其他编辑器
```

**重要配置项说明：**

```env
# 🔐 JWT密钥 - 生产环境必须修改！
JWT_SECRET=your_super_secure_jwt_secret_change_this_in_production

# 🌐 服务器地址 - 替换为你的实际IP或域名
BASE_URL=http://your-server-ip:3000

# 📊 数据库连接 - 你的外部MongoDB
MONGODB_URI=mongodb://root:shc9vzcl@dbconn.sealosgzg.site:48663/?directConnection=true

# 🔑 微信小程序配置
WECHAT_APP_ID=wxce8506833247a396
WECHAT_APP_SECRET=1601f316e71663d9671806fc53f35b36
```

### 3. 选择部署方案

#### 方案A：生产环境（使用外部数据库）

```bash
# 只部署应用和Redis
./deploy.sh prod
```

**优点：**
- 使用你现有的外部MongoDB
- 资源占用少
- 启动快速

#### 方案B：完整环境（包含所有服务）

```bash
# 部署应用、MongoDB、Redis
./deploy.sh full
```

**优点：**
- 完全独立的环境
- 便于开发和测试

#### 方案C：开发环境

```bash
# 使用原始docker-compose配置
./deploy.sh dev
```

### 4. 验证部署

```bash
# 检查服务状态
docker ps | grep jiyicard

# 测试健康检查
curl http://localhost:3000/health

# 查看日志
docker-compose logs -f app
```

### 5. 端口和访问

- **后端API**: http://localhost:3000
- **健康检查**: http://localhost:3000/health
- **WebSocket**: ws://localhost:3000/socket.io
- **文件上传**: http://localhost:3000/uploads/

如果启用Nginx：
- **Nginx**: http://localhost:80

## 🔧 运维管理

### 常用命令

```bash
# 查看运行状态
docker-compose ps

# 查看日志
docker-compose logs -f app          # 应用日志
docker-compose logs -f redis        # Redis日志
docker-compose logs -f mongo        # MongoDB日志

# 重启服务
docker-compose restart app          # 重启应用
docker-compose restart              # 重启所有服务

# 停止服务
docker-compose down                  # 停止所有服务
docker-compose down -v              # 停止并删除数据卷

# 更新应用
docker-compose pull                  # 拉取最新镜像
docker-compose up -d --build        # 重新构建并启动

# 进入容器
docker exec -it jiyicard-backend-prod sh    # 进入应用容器
docker exec -it jiyicard-redis-prod redis-cli   # 进入Redis
```

### 监控和日志

```bash
# 实时监控资源使用
docker stats

# 查看容器详情
docker inspect jiyicard-backend-prod

# 导出日志
docker-compose logs app > app.log 2>&1
```

### 数据备份

```bash
# 备份上传文件
tar -czf uploads-backup-$(date +%Y%m%d).tar.gz uploads/

# 备份日志
tar -czf logs-backup-$(date +%Y%m%d).tar.gz logs/

# 如果使用本地MongoDB，备份数据库
docker exec jiyicard-mongo mongodump --out /backup
```

## 🔒 安全建议

### 1. 环境变量安全

```bash
# 设置.env文件权限
chmod 600 .env

# 确保敏感信息不被提交到Git
echo ".env" >> .gitignore
```

### 2. 防火墙配置

```bash
# 只开放必要端口
ufw allow 80/tcp      # HTTP
ufw allow 443/tcp     # HTTPS
ufw allow 3000/tcp    # 后端API（如果直接暴露）
```

### 3. SSL/HTTPS配置

如果要配置HTTPS，请：

1. 获取SSL证书
2. 将证书放在 `nginx/ssl/` 目录
3. 启用nginx配置文件中的HTTPS server块
4. 重启nginx容器

## 🚨 故障排除

### 常见问题

1. **容器无法启动**
   ```bash
   docker-compose logs app
   # 检查环境变量配置
   # 检查端口冲突
   ```

2. **数据库连接失败**
   ```bash
   # 检查MongoDB连接字符串
   # 验证网络连通性
   ping dbconn.sealosgzg.site
   ```

3. **文件上传失败**
   ```bash
   # 检查uploads目录权限
   ls -la uploads/
   # 确保容器有写权限
   ```

4. **内存不足**
   ```bash
   # 查看系统资源
   free -h
   # 限制容器内存使用
   # 在docker-compose.yml中添加内存限制
   ```

### 性能优化

1. **启用Nginx代理**
   ```bash
   docker-compose --profile nginx up -d
   ```

2. **Redis缓存优化**
   - 调整Redis内存限制
   - 配置持久化策略

3. **应用优化**
   - 检查日志级别
   - 优化数据库查询
   - 启用gzip压缩

## 📞 支持

如果遇到问题，请：

1. 查看详细日志：`docker-compose logs -f`
2. 检查容器状态：`docker ps -a`
3. 验证网络连接：`docker network ls`
4. 查看系统资源：`docker stats`

部署成功后，你的记忆Card小程序后端就可以为微信小程序提供API服务了！🎉
