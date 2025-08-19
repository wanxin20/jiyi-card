const uploadService = require('../services/upload.service');
const { asyncErrorHandler, sendSuccessResponse } = require('../middleware/error.middleware');
const logger = require('../utils/logger');

class UploadController {
  constructor() {
    // 配置不同类型的multer中间件
    this.imageUpload = uploadService.getMulterConfig('image').single('file');
    this.avatarUpload = uploadService.getMulterConfig('avatar').single('avatar');
    this.documentUpload = uploadService.getMulterConfig('document').array('files', 5);
    this.chatImageUpload = uploadService.getMulterConfig('image').single('image');
  }

  /**
   * 上传图片
   */
  uploadImage = asyncErrorHandler(async (req, res) => {
    this.imageUpload(req, res, async (err) => {
      if (err) {
        logger.error('图片上传中间件错误:', err);
        return res.status(400).json({
          code: 400,
          message: err.message || '图片上传失败'
        });
      }

      const userId = req.userId;
      const { type = 'general' } = req.body;

      const result = await uploadService.uploadImage(req.file, userId, type);

      sendSuccessResponse(res, result, '图片上传成功');
    });
  });

  /**
   * 上传头像
   */
  uploadAvatar = asyncErrorHandler(async (req, res) => {
    this.avatarUpload(req, res, async (err) => {
      if (err) {
        logger.error('头像上传中间件错误:', err);
        return res.status(400).json({
          code: 400,
          message: err.message || '头像上传失败'
        });
      }

      const userId = req.userId;

      const result = await uploadService.uploadAvatar(req.file, userId);

      sendSuccessResponse(res, result, '头像上传成功');
    });
  });

  /**
   * 上传聊天图片
   */
  uploadChatImage = asyncErrorHandler(async (req, res) => {
    this.chatImageUpload(req, res, async (err) => {
      if (err) {
        logger.error('聊天图片上传中间件错误:', err);
        return res.status(400).json({
          code: 400,
          message: err.message || '图片上传失败'
        });
      }

      const userId = req.userId;

      const result = await uploadService.uploadImage(req.file, userId, 'chat');

      sendSuccessResponse(res, result, '聊天图片上传成功');
    });
  });

  /**
   * 上传认证文档
   */
  uploadVerificationDocuments = asyncErrorHandler(async (req, res) => {
    this.documentUpload(req, res, async (err) => {
      if (err) {
        logger.error('认证文档上传中间件错误:', err);
        return res.status(400).json({
          code: 400,
          message: err.message || '文档上传失败'
        });
      }

      const userId = req.userId;

      if (!req.files || req.files.length === 0) {
        return res.status(400).json({
          code: 400,
          message: '请选择要上传的文件'
        });
      }

      const results = await uploadService.uploadVerificationDocuments(req.files, userId);

      sendSuccessResponse(res, results, '认证文档上传成功');
    });
  });

  /**
   * 删除文件
   */
  deleteFile = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const { fileUrl } = req.body;

    if (!fileUrl) {
      return res.status(400).json({
        code: 400,
        message: '请提供文件URL'
      });
    }

    const success = await uploadService.deleteFile(fileUrl, userId);

    sendSuccessResponse(res, { success }, '文件删除成功');
  });

  /**
   * 获取上传配置信息
   */
  getUploadConfig = asyncErrorHandler(async (req, res) => {
    const config = {
      maxFileSize: 10 * 1024 * 1024, // 10MB
      allowedImageTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
      allowedAvatarTypes: ['image/jpeg', 'image/png'],
      allowedDocumentTypes: ['application/pdf', 'image/jpeg', 'image/png'],
      maxFiles: 5,
      supportedFormats: {
        image: {
          input: ['JPEG', 'PNG', 'GIF', 'WebP'],
          output: 'JPEG',
          maxWidth: 1200,
          maxHeight: 1200
        },
        avatar: {
          input: ['JPEG', 'PNG'],
          output: 'JPEG',
          size: '200x200',
          format: 'square'
        },
        document: {
          input: ['PDF', 'JPEG', 'PNG'],
          maxSize: '10MB'
        }
      }
    };

    sendSuccessResponse(res, config, '获取上传配置成功');
  });
}

module.exports = new UploadController();
