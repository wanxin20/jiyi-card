const mongoose = require('mongoose');
const logger = require('../utils/logger');

/**
 * 数据库配置和连接管理
 */
class DatabaseConfig {
  constructor() {
    this.connection = null;
    this.isConnected = false;
    this.retryAttempts = 0;
    this.maxRetries = 5;
    this.retryDelay = 5000; // 5秒
  }

  /**
   * 连接MongoDB数据库
   * @returns {Promise<mongoose.Connection>} 数据库连接
   */
  async connect() {
    try {
      if (this.isConnected && this.connection) {
        return this.connection;
      }

      const mongoURI = process.env.MONGODB_URI;
      if (!mongoURI) {
        throw new Error('MONGODB_URI环境变量未设置');
      }

      // MongoDB连接配置
      const options = {
        // 连接池配置
        maxPoolSize: parseInt(process.env.DB_MAX_POOL_SIZE) || 10,
        minPoolSize: parseInt(process.env.DB_MIN_POOL_SIZE) || 2,
        
        // 连接超时配置
        serverSelectionTimeoutMS: parseInt(process.env.DB_SERVER_SELECTION_TIMEOUT) || 5000,
        socketTimeoutMS: parseInt(process.env.DB_SOCKET_TIMEOUT) || 45000,
        connectTimeoutMS: parseInt(process.env.DB_CONNECT_TIMEOUT) || 10000,
        
        // 心跳配置
        heartbeatFrequencyMS: parseInt(process.env.DB_HEARTBEAT_FREQUENCY) || 10000,
        
        // 其他配置
        maxIdleTimeMS: parseInt(process.env.DB_MAX_IDLE_TIME) || 30000,
        bufferMaxEntries: 0, // 禁用mongoose缓冲
        bufferCommands: false, // 禁用mongoose缓冲
        
        // 应用名称
        appName: 'jiyicard-backend',
        
        // 读写配置
        readPreference: 'primary',
        
        // 压缩
        compressors: ['zlib']
      };

      // 监听连接事件
      this._setupEventListeners();

      // 连接数据库
      await mongoose.connect(mongoURI, options);
      
      this.connection = mongoose.connection;
      this.isConnected = true;
      this.retryAttempts = 0;

      logger.info('MongoDB连接成功', {
        host: this.connection.host,
        port: this.connection.port,
        name: this.connection.name,
        readyState: this.connection.readyState
      });

      return this.connection;

    } catch (error) {
      this.isConnected = false;
      logger.error('MongoDB连接失败:', error);
      
      // 重试逻辑
      if (this.retryAttempts < this.maxRetries) {
        this.retryAttempts++;
        logger.info(`MongoDB重连中... (${this.retryAttempts}/${this.maxRetries})`);
        
        await new Promise(resolve => setTimeout(resolve, this.retryDelay * this.retryAttempts));
        return this.connect();
      }
      
      throw error;
    }
  }

  /**
   * 设置数据库事件监听器
   * @private
   */
  _setupEventListeners() {
    // 连接成功
    mongoose.connection.on('connected', () => {
      logger.info('MongoDB连接已建立');
      this.isConnected = true;
    });

    // 连接错误
    mongoose.connection.on('error', (error) => {
      logger.error('MongoDB连接错误:', error);
      this.isConnected = false;
    });

    // 连接断开
    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB连接已断开');
      this.isConnected = false;
    });

    // 重连
    mongoose.connection.on('reconnected', () => {
      logger.info('MongoDB重连成功');
      this.isConnected = true;
      this.retryAttempts = 0;
    });

    // 连接超时
    mongoose.connection.on('timeout', () => {
      logger.warn('MongoDB连接超时');
    });

    // 缓冲区已满
    mongoose.connection.on('fullsetup', () => {
      logger.info('MongoDB副本集连接建立完成');
    });

    // 进程退出时关闭连接
    process.on('SIGINT', async () => {
      await this.disconnect();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      await this.disconnect();
      process.exit(0);
    });
  }

  /**
   * 断开数据库连接
   */
  async disconnect() {
    try {
      if (this.connection) {
        await mongoose.connection.close();
        this.connection = null;
        this.isConnected = false;
        logger.info('MongoDB连接已关闭');
      }
    } catch (error) {
      logger.error('关闭MongoDB连接失败:', error);
    }
  }

  /**
   * 检查连接状态
   * @returns {boolean} 是否已连接
   */
  isMongoConnected() {
    return this.isConnected && mongoose.connection.readyState === 1;
  }

  /**
   * 获取连接信息
   * @returns {Object} 连接信息
   */
  getConnectionInfo() {
    if (!this.connection) {
      return { connected: false };
    }

    return {
      connected: this.isConnected,
      readyState: this.connection.readyState,
      host: this.connection.host,
      port: this.connection.port,
      name: this.connection.name,
      collections: Object.keys(this.connection.collections),
      retryAttempts: this.retryAttempts
    };
  }

  /**
   * 健康检查
   * @returns {Promise<Object>} 健康状态
   */
  async healthCheck() {
    try {
      if (!this.isMongoConnected()) {
        return {
          status: 'down',
          message: '数据库未连接'
        };
      }

      // 执行简单查询测试连接
      const adminDb = this.connection.db.admin();
      const serverStatus = await adminDb.serverStatus();
      
      return {
        status: 'up',
        message: '数据库连接正常',
        info: {
          version: serverStatus.version,
          uptime: serverStatus.uptime,
          connections: serverStatus.connections
        }
      };
    } catch (error) {
      logger.error('数据库健康检查失败:', error);
      return {
        status: 'down',
        message: error.message
      };
    }
  }

  /**
   * 获取数据库统计信息
   * @returns {Promise<Object>} 统计信息
   */
  async getStats() {
    try {
      if (!this.isMongoConnected()) {
        return { available: false };
      }

      const db = this.connection.db;
      const [dbStats, collections] = await Promise.all([
        db.stats(),
        db.listCollections().toArray()
      ]);

      return {
        available: true,
        database: {
          name: db.databaseName,
          collections: collections.length,
          dataSize: dbStats.dataSize,
          storageSize: dbStats.storageSize,
          indexes: dbStats.indexes,
          objects: dbStats.objects
        },
        connection: this.getConnectionInfo()
      };
    } catch (error) {
      logger.error('获取数据库统计失败:', error);
      return { available: false, error: error.message };
    }
  }

  /**
   * 创建数据库索引
   * @param {string} collection 集合名称
   * @param {Object} indexSpec 索引规范
   * @param {Object} options 索引选项
   * @returns {Promise<string>} 索引名称
   */
  async createIndex(collection, indexSpec, options = {}) {
    try {
      if (!this.isMongoConnected()) {
        throw new Error('数据库未连接');
      }

      const result = await this.connection.collection(collection).createIndex(indexSpec, options);
      logger.info('创建数据库索引:', { collection, indexSpec, indexName: result });
      
      return result;
    } catch (error) {
      logger.error('创建数据库索引失败:', error);
      throw error;
    }
  }

  /**
   * 删除数据库索引
   * @param {string} collection 集合名称
   * @param {string} indexName 索引名称
   * @returns {Promise<boolean>} 是否成功
   */
  async dropIndex(collection, indexName) {
    try {
      if (!this.isMongoConnected()) {
        throw new Error('数据库未连接');
      }

      await this.connection.collection(collection).dropIndex(indexName);
      logger.info('删除数据库索引:', { collection, indexName });
      
      return true;
    } catch (error) {
      logger.error('删除数据库索引失败:', error);
      throw error;
    }
  }

  /**
   * 执行数据库聚合查询
   * @param {string} collection 集合名称
   * @param {Array} pipeline 聚合管道
   * @param {Object} options 选项
   * @returns {Promise<Array>} 查询结果
   */
  async aggregate(collection, pipeline, options = {}) {
    try {
      if (!this.isMongoConnected()) {
        throw new Error('数据库未连接');
      }

      const result = await this.connection.collection(collection)
        .aggregate(pipeline, options)
        .toArray();
      
      return result;
    } catch (error) {
      logger.error('数据库聚合查询失败:', error);
      throw error;
    }
  }

  /**
   * 数据库备份工具方法
   * @param {string} outputPath 输出路径
   * @returns {Promise<string>} 备份文件路径
   */
  async backup(outputPath) {
    try {
      const { spawn } = require('child_process');
      const path = require('path');
      const fs = require('fs').promises;

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupFileName = `backup-${timestamp}.gz`;
      const backupPath = path.join(outputPath, backupFileName);

      // 确保输出目录存在
      await fs.mkdir(outputPath, { recursive: true });

      const mongoURI = process.env.MONGODB_URI;
      const dbName = this.connection.name;

      return new Promise((resolve, reject) => {
        const mongodump = spawn('mongodump', [
          '--uri', mongoURI,
          '--db', dbName,
          '--gzip',
          '--archive', backupPath
        ]);

        mongodump.on('close', (code) => {
          if (code === 0) {
            logger.info('数据库备份完成:', { backupPath });
            resolve(backupPath);
          } else {
            reject(new Error(`数据库备份失败，退出码: ${code}`));
          }
        });

        mongodump.on('error', (error) => {
          logger.error('数据库备份进程错误:', error);
          reject(error);
        });
      });
    } catch (error) {
      logger.error('数据库备份失败:', error);
      throw error;
    }
  }
}

// 创建单例实例
const databaseConfig = new DatabaseConfig();

/**
 * 连接数据库
 * @returns {Promise<mongoose.Connection>} 数据库连接
 */
async function connectDatabase() {
  return await databaseConfig.connect();
}

/**
 * 断开数据库连接
 */
async function disconnectDatabase() {
  return await databaseConfig.disconnect();
}

/**
 * 获取数据库连接
 * @returns {mongoose.Connection|null} 数据库连接
 */
function getDatabaseConnection() {
  return databaseConfig.connection;
}

/**
 * 检查数据库连接状态
 * @returns {boolean} 是否已连接
 */
function isDatabaseConnected() {
  return databaseConfig.isMongoConnected();
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  getDatabaseConnection,
  isDatabaseConnected,
  databaseConfig
};