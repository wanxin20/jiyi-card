const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs').promises;
const crypto = require('crypto');
const logger = require('../utils/logger');
const { BusinessError } = require('../middleware/error.middleware');

class UploadService {
  constructor() {
    this.uploadDir = path.join(process.cwd(), 'uploads');
    this.maxFileSize = 10 * 1024 * 1024; // 10MB
    this.allowedImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    this.allowedDocumentTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    
    this._ensureUploadDir();
  }

  /**
   * 确保上传目录存在
   * @private
   */
  async _ensureUploadDir() {
    try {
      await fs.access(this.uploadDir);
    } catch (error) {
      await fs.mkdir(this.uploadDir, { recursive: true });
    }

    // 创建子目录
    const subDirs = ['images', 'avatars', 'documents', 'temp'];
    for (const dir of subDirs) {
      const dirPath = path.join(this.uploadDir, dir);
      try {
        await fs.access(dirPath);
      } catch (error) {
        await fs.mkdir(dirPath, { recursive: true });
      }
    }
  }

  /**
   * 获取Multer配置
   * @param {string} type 上传类型
   * @returns {Object} Multer实例
   */
  getMulterConfig(type = 'image') {
    const storage = multer.diskStorage({
      destination: (req, file, cb) => {
        let uploadPath;
        switch (type) {
          case 'avatar':
            uploadPath = path.join(this.uploadDir, 'avatars');
            break;
          case 'document':
            uploadPath = path.join(this.uploadDir, 'documents');
            break;
          case 'image':
          default:
            uploadPath = path.join(this.uploadDir, 'images');
            break;
        }
        cb(null, uploadPath);
      },
      filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, `${type}-${uniqueSuffix}${ext}`);
      }
    });

    const fileFilter = (req, file, cb) => {
      let allowedTypes;
      switch (type) {
        case 'document':
          allowedTypes = this.allowedDocumentTypes;
          break;
        case 'image':
        case 'avatar':
        default:
          allowedTypes = this.allowedImageTypes;
          break;
      }

      if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new BusinessError(`不支持的文件类型: ${file.mimetype}`), false);
      }
    };

    return multer({
      storage,
      fileFilter,
      limits: {
        fileSize: this.maxFileSize,
        files: type === 'document' ? 5 : 1
      }
    });
  }

  /**
   * 上传图片
   * @param {Object} file 文件对象
   * @param {string} userId 用户ID
   * @param {string} type 图片类型
   * @returns {Object} 上传结果
   */
  async uploadImage(file, userId, type = 'general') {
    if (!file) {
      throw new BusinessError('没有文件被上传');
    }

    try {
      // 处理图片
      const processedImage = await this._processImage(file, type);
      
      // 生成文件URL
      const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
      const fileUrl = `${baseUrl}/uploads/images/${path.basename(processedImage.path)}`;
      
      logger.info('图片上传成功:', { 
        userId, 
        type, 
        filename: processedImage.filename,
        size: processedImage.size 
      });

      return {
        url: fileUrl,
        thumbnail: processedImage.thumbnail ? 
          `${baseUrl}/uploads/images/${path.basename(processedImage.thumbnail)}` : null,
        filename: processedImage.filename,
        size: processedImage.size,
        width: processedImage.width,
        height: processedImage.height,
        type: file.mimetype
      };
    } catch (error) {
      logger.error('图片上传失败:', error);
      
      // 清理临时文件
      if (file.path) {
        try {
          await fs.unlink(file.path);
        } catch (cleanupError) {
          logger.error('清理临时文件失败:', cleanupError);
        }
      }
      
      throw new BusinessError('图片处理失败');
    }
  }

  /**
   * 上传头像
   * @param {Object} file 文件对象
   * @param {string} userId 用户ID
   * @returns {Object} 上传结果
   */
  async uploadAvatar(file, userId) {
    if (!file) {
      throw new BusinessError('没有文件被上传');
    }

    try {
      // 处理头像（生成方形缩略图）
      const processedAvatar = await this._processAvatar(file);
      
      const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
      const fileUrl = `${baseUrl}/uploads/avatars/${path.basename(processedAvatar.path)}`;
      
      logger.info('头像上传成功:', { 
        userId, 
        filename: processedAvatar.filename,
        size: processedAvatar.size 
      });

      return {
        url: fileUrl,
        filename: processedAvatar.filename,
        size: processedAvatar.size,
        width: 200,
        height: 200,
        type: 'image/jpeg'
      };
    } catch (error) {
      logger.error('头像上传失败:', error);
      
      if (file.path) {
        try {
          await fs.unlink(file.path);
        } catch (cleanupError) {
          logger.error('清理临时文件失败:', cleanupError);
        }
      }
      
      throw new BusinessError('头像处理失败');
    }
  }

  /**
   * 上传认证文档
   * @param {Array} files 文件列表
   * @param {string} userId 用户ID
   * @returns {Array} 上传结果
   */
  async uploadVerificationDocuments(files, userId) {
    if (!files || files.length === 0) {
      throw new BusinessError('没有文件被上传');
    }

    const results = [];
    const baseUrl = process.env.BASE_URL || 'http://localhost:3000';

    try {
      for (const file of files) {
        // 验证文件类型
        if (!this.allowedDocumentTypes.includes(file.mimetype)) {
          throw new BusinessError(`不支持的文件类型: ${file.mimetype}`);
        }

        let processedFile;
        
        if (file.mimetype.startsWith('image/')) {
          // 处理图片文档
          processedFile = await this._processDocument(file);
        } else {
          // PDF文档直接使用
          processedFile = {
            path: file.path,
            filename: file.filename,
            size: file.size
          };
        }

        const fileUrl = `${baseUrl}/uploads/documents/${path.basename(processedFile.path)}`;
        
        results.push({
          url: fileUrl,
          filename: processedFile.filename,
          size: processedFile.size,
          type: file.mimetype,
          originalName: file.originalname
        });
      }

      logger.info('认证文档上传成功:', { 
        userId, 
        fileCount: results.length 
      });

      return results;
    } catch (error) {
      logger.error('认证文档上传失败:', error);
      
      // 清理已上传的文件
      for (const file of files) {
        if (file.path) {
          try {
            await fs.unlink(file.path);
          } catch (cleanupError) {
            logger.error('清理临时文件失败:', cleanupError);
          }
        }
      }
      
      throw error;
    }
  }

  /**
   * 删除文件
   * @param {string} fileUrl 文件URL
   * @param {string} userId 用户ID
   * @returns {boolean} 删除结果
   */
  async deleteFile(fileUrl, userId) {
    try {
      // 从URL提取文件路径
      const urlPath = new URL(fileUrl).pathname;
      const filename = path.basename(urlPath);
      const filePath = path.join(this.uploadDir, urlPath.replace('/uploads/', ''));

      // 检查文件是否存在
      await fs.access(filePath);
      
      // 删除文件
      await fs.unlink(filePath);
      
      // 删除缩略图（如果存在）
      const thumbnailPath = filePath.replace(/(\.[^.]+)$/, '_thumb$1');
      try {
        await fs.access(thumbnailPath);
        await fs.unlink(thumbnailPath);
      } catch (error) {
        // 缩略图不存在，忽略错误
      }

      logger.info('文件删除成功:', { userId, filename });
      
      return true;
    } catch (error) {
      logger.error('文件删除失败:', error);
      return false;
    }
  }

  /**
   * 处理普通图片
   * @param {Object} file 文件对象
   * @param {string} type 图片类型
   * @returns {Object} 处理结果
   * @private
   */
  async _processImage(file, type) {
    const image = sharp(file.path);
    const metadata = await image.metadata();
    
    let processedImage = image;
    let thumbnailPath = null;

    // 根据类型调整处理策略
    switch (type) {
      case 'chat':
        // 聊天图片：最大宽度1200px，保持比例
        if (metadata.width > 1200) {
          processedImage = processedImage.resize(1200, null, {
            withoutEnlargement: true
          });
        }
        break;
      case 'general':
      default:
        // 普通图片：最大宽度800px，保持比例
        if (metadata.width > 800) {
          processedImage = processedImage.resize(800, null, {
            withoutEnlargement: true
          });
        }
        break;
    }

    // 转换为JPEG格式以减小文件大小
    const outputPath = file.path.replace(/\.[^.]+$/, '.jpg');
    await processedImage
      .jpeg({ quality: 85 })
      .toFile(outputPath);

    // 生成缩略图
    if (type === 'chat' || type === 'general') {
      thumbnailPath = outputPath.replace(/(\.[^.]+)$/, '_thumb$1');
      await sharp(outputPath)
        .resize(300, 300, {
          fit: 'inside',
          withoutEnlargement: true
        })
        .jpeg({ quality: 70 })
        .toFile(thumbnailPath);
    }

    // 删除原始文件
    if (file.path !== outputPath) {
      await fs.unlink(file.path);
    }

    // 获取处理后的文件信息
    const stats = await fs.stat(outputPath);
    const finalMetadata = await sharp(outputPath).metadata();

    return {
      path: outputPath,
      thumbnail: thumbnailPath,
      filename: path.basename(outputPath),
      size: stats.size,
      width: finalMetadata.width,
      height: finalMetadata.height
    };
  }

  /**
   * 处理头像
   * @param {Object} file 文件对象
   * @returns {Object} 处理结果
   * @private
   */
  async _processAvatar(file) {
    const outputPath = file.path.replace(/\.[^.]+$/, '.jpg');
    
    // 生成200x200的方形头像
    await sharp(file.path)
      .resize(200, 200, {
        fit: 'cover',
        position: 'center'
      })
      .jpeg({ quality: 90 })
      .toFile(outputPath);

    // 删除原始文件
    if (file.path !== outputPath) {
      await fs.unlink(file.path);
    }

    const stats = await fs.stat(outputPath);

    return {
      path: outputPath,
      filename: path.basename(outputPath),
      size: stats.size
    };
  }

  /**
   * 处理文档图片
   * @param {Object} file 文件对象
   * @returns {Object} 处理结果
   * @private
   */
  async _processDocument(file) {
    const outputPath = file.path.replace(/\.[^.]+$/, '.jpg');
    
    // 文档图片保持原始分辨率，只转换格式
    await sharp(file.path)
      .jpeg({ quality: 95 })
      .toFile(outputPath);

    // 删除原始文件
    if (file.path !== outputPath) {
      await fs.unlink(file.path);
    }

    const stats = await fs.stat(outputPath);

    return {
      path: outputPath,
      filename: path.basename(outputPath),
      size: stats.size
    };
  }

  /**
   * 清理过期的临时文件
   */
  async cleanupTempFiles() {
    try {
      const tempDir = path.join(this.uploadDir, 'temp');
      const files = await fs.readdir(tempDir);
      const now = Date.now();
      const maxAge = 24 * 60 * 60 * 1000; // 24小时

      for (const file of files) {
        const filePath = path.join(tempDir, file);
        const stats = await fs.stat(filePath);
        
        if (now - stats.mtime.getTime() > maxAge) {
          await fs.unlink(filePath);
          logger.info('清理过期临时文件:', { filename: file });
        }
      }
    } catch (error) {
      logger.error('清理临时文件失败:', error);
    }
  }

  /**
   * 生成安全的文件名
   * @param {string} originalName 原始文件名
   * @param {string} userId 用户ID
   * @returns {string} 安全的文件名
   * @private
   */
  _generateSafeFilename(originalName, userId) {
    const ext = path.extname(originalName);
    const hash = crypto.createHash('md5').update(userId + Date.now().toString()).digest('hex');
    return `${hash}${ext}`;
  }

  /**
   * 验证文件安全性
   * @param {Object} file 文件对象
   * @returns {boolean} 是否安全
   * @private
   */
  async _validateFileSecurity(file) {
    // 检查文件大小
    if (file.size > this.maxFileSize) {
      return false;
    }

    // 检查文件扩展名
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.pdf'];
    
    if (!allowedExts.includes(ext)) {
      return false;
    }

    // 如果是图片，验证文件头
    if (file.mimetype.startsWith('image/')) {
      try {
        const metadata = await sharp(file.path).metadata();
        return metadata.width && metadata.height;
      } catch (error) {
        return false;
      }
    }

    return true;
  }
}

module.exports = new UploadService();