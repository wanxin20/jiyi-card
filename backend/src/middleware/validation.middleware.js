const Joi = require('joi');
const logger = require('../utils/logger');

/**
 * 请求验证中间件
 * @param {Object} schema Joi验证模式
 * @param {string} source 验证数据源 (body, query, params)
 * @returns {Function} 中间件函数
 */
const validateRequest = (schema, source = 'body') => {
  return (req, res, next) => {
    const data = req[source];
    
    const { error, value } = schema.validate(data, {
      abortEarly: false, // 返回所有错误
      allowUnknown: false, // 不允许未知字段
      stripUnknown: true // 移除未知字段
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context.value
      }));

      // 详细的验证错误日志
      logger.error('🚫 请求参数验证失败:', {
        path: req.path,
        method: req.method,
        source,
        errors,
        userId: req.userId,
        requestData: data,
        userAgent: req.get('User-Agent'),
        ip: req.ip || req.connection.remoteAddress
      });

      // 在开发环境输出更详细的验证错误信息到控制台
      if (process.env.NODE_ENV === 'development') {
        console.log('\n' + '='.repeat(80));
        console.log('🚫 参数验证失败详情:');
        console.log('='.repeat(80));
        console.log(`📍 路径: ${req.method} ${req.path}`);
        console.log(`📊 验证源: ${source}`);
        console.log(`👤 用户ID: ${req.userId || '未登录'}`);
        console.log(`🌐 IP地址: ${req.ip || req.connection.remoteAddress}`);
        console.log('\n📋 验证错误详情:');
        errors.forEach((err, index) => {
          console.log(`  ${index + 1}. 字段: ${err.field}`);
          console.log(`     错误: ${err.message}`);
          console.log(`     值: ${JSON.stringify(err.value)}`);
        });
        console.log('\n📦 接收到的数据:');
        console.log(JSON.stringify(data, null, 2));
        console.log('='.repeat(80) + '\n');
      }

      return res.status(422).json({
        code: 422,
        message: '请求参数验证失败',
        errors,
        timestamp: new Date().toISOString()
      });
    }

    // 将验证后的数据替换原数据
    req[source] = value;
    next();
  };
};

/**
 * 通用验证模式
 */
const commonSchemas = {
  // MongoDB ObjectId验证
  objectId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('无效的ID格式'),
  
  // 分页参数
  pagination: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20)
  }),
  
  // 排序参数
  sort: Joi.object({
    field: Joi.string().required(),
    order: Joi.string().valid('asc', 'desc').default('desc')
  }),
  
  // 日期范围
  dateRange: Joi.object({
    startDate: Joi.date().iso(),
    endDate: Joi.date().iso().min(Joi.ref('startDate'))
  })
};

/**
 * 用户相关验证模式
 */
const userSchemas = {
  // 微信登录
  wechatLogin: Joi.object({
    code: Joi.string().required().messages({
      'string.empty': '微信登录code不能为空',
      'any.required': '微信登录code是必需的'
    }),
    userInfo: Joi.object({
      nickName: Joi.string().min(1).max(20).required().messages({
        'string.empty': '昵称不能为空',
        'string.max': '昵称不能超过20个字符'
      }),
      avatarUrl: Joi.string().uri().allow('').messages({
        'string.uri': '头像URL格式不正确'
      }),
      gender: Joi.number().valid(0, 1, 2).default(0),
      city: Joi.string().allow(''),
      province: Joi.string().allow(''),
      country: Joi.string().allow('')
    }).required()
  }),

  // 更新用户资料
  updateProfile: Joi.object({
    profile: Joi.object({
      nickname: Joi.string().min(1).max(20).messages({
        'string.max': '昵称不能超过20个字符'
      }),
      avatar: Joi.string().allow(''),
      bio: Joi.string().max(200).allow('').messages({
        'string.max': '个性签名不能超过200个字符'
      })
    })
  }),

  // 更新名片信息
  updateBusinessCard: Joi.object({
    template: Joi.string().default('template_1'),
    company: Joi.string().max(100).allow(''),
    position: Joi.string().max(50).allow(''),
    phone: Joi.string().pattern(/^1[3-9]\d{9}$/).allow('').messages({
      'string.pattern.base': '手机号格式不正确'
    }),
    email: Joi.string().email().allow('').messages({
      'string.email': '邮箱格式不正确'
    }),
    address: Joi.string().max(200).allow(''),
    logo: Joi.string().uri().allow('')
  }),

  // 实名认证
  verification: Joi.object({
    realName: Joi.string().min(2).max(10).required().messages({
      'string.min': '姓名至少2个字符',
      'string.max': '姓名不能超过10个字符'
    }),
    idNumber: Joi.string().pattern(/^[1-9]\d{5}(18|19|20)\d{2}((0[1-9])|(1[0-2]))(([0-2][1-9])|10|20|30|31)\d{3}[0-9Xx]$/).required().messages({
      'string.pattern.base': '身份证号格式不正确'
    }),
    idCardFront: Joi.string().uri().required().messages({
      'string.uri': '身份证正面照片URL格式不正确'
    }),
    idCardBack: Joi.string().uri().required().messages({
      'string.uri': '身份证背面照片URL格式不正确'
    })
  })
};

/**
 * 好友相关验证模式
 */
const friendSchemas = {
  // 搜索用户
  searchUsers: Joi.object({
    keyword: Joi.string().max(50).allow(''),
    tags: Joi.string().allow(''), // 逗号分隔的标签
    location: Joi.string().max(20).allow(''),
    gender: Joi.string().valid('male', 'female'),
    ageMin: Joi.number().integer().min(16).max(100),
    ageMax: Joi.number().integer().min(16).max(100),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(50).default(20)
  }).custom((value, helpers) => {
    if (value.ageMin && value.ageMax && value.ageMin > value.ageMax) {
      return helpers.error('custom.ageRange');
    }
    return value;
  }).messages({
    'custom.ageRange': '最小年龄不能大于最大年龄'
  }),

  // 发送好友请求
  sendFriendRequest: Joi.object({
    targetUserId: commonSchemas.objectId.required().messages({
      'any.required': '目标用户ID是必需的'
    }),
    message: Joi.string().max(100).allow('').messages({
      'string.max': '请求消息不能超过100个字符'
    })
  }),

  // 处理好友请求
  handleFriendRequest: Joi.object({
    action: Joi.string().valid('accept', 'reject').required().messages({
      'any.only': '操作类型只能是accept或reject'
    }),
    message: Joi.string().max(100).allow('')
  }),

  // 更新好友备注
  updateRemark: Joi.object({
    nickname: Joi.string().max(20).allow(''),
    tags: Joi.array().items(Joi.string()).max(5),
    notes: Joi.string().max(200).allow('')
  })
};

/**
 * 聊天相关验证模式
 */
const chatSchemas = {
  // 发送消息
  sendMessage: Joi.object({
    type: Joi.string().valid('text', 'image', 'business_card').required(),
    content: Joi.when('type', {
      switch: [
        {
          is: 'text',
          then: Joi.object({
            text: Joi.string().min(1).max(5000).required().messages({
              'string.max': '消息内容不能超过5000个字符'
            })
          }).required()
        },
        {
          is: 'image',
          then: Joi.object({
            image: Joi.object({
              url: Joi.string().uri().required(),
              thumbnail: Joi.string().uri(),
              width: Joi.number().integer().min(1),
              height: Joi.number().integer().min(1)
            }).required()
          }).required()
        },
        {
          is: 'business_card',
          then: Joi.object({
            businessCard: Joi.object({
              userId: commonSchemas.objectId.required()
            }).required()
          }).required()
        }
      ]
    }),
    replyTo: commonSchemas.objectId
  }),

  // 发送文本消息
  sendTextMessage: Joi.object({
    type: Joi.string().valid('text').required(),
    content: Joi.object({
      text: Joi.string().min(1).max(5000).required()
    }).required(),
    replyTo: commonSchemas.objectId
  }),

  // 发送图片消息
  sendImageMessage: Joi.object({
    type: Joi.string().valid('image').required(),
    content: Joi.object({
      image: Joi.object({
        url: Joi.string().uri().required(),
        thumbnail: Joi.string().uri(),
        width: Joi.number().integer().min(1),
        height: Joi.number().integer().min(1),
        size: Joi.number().integer().min(1)
      }).required()
    }).required()
  }),

  // 发送名片消息
  sendBusinessCardMessage: Joi.object({
    type: Joi.string().valid('business_card').required(),
    content: Joi.object({
      businessCard: Joi.object({
        userId: commonSchemas.objectId.required()
      }).required()
    }).required()
  }),

  // 标记已读
  markAsRead: Joi.object({
    messageId: commonSchemas.objectId.required()
  }),

  // 置顶会话
  pinConversation: Joi.object({
    isPinned: Joi.boolean().required()
  })
};

/**
 * AI相关验证模式
 */
const aiSchemas = {
  // 设置预设问题
  setPresetQuestions: Joi.object({
    questions: Joi.array().items(
      Joi.object({
        question: Joi.string().min(1).max(200).required(),
        answer: Joi.string().min(1).max(1000).required()
      })
    ).max(20).required().messages({
      'array.max': '预设问题不能超过20个'
    })
  }),

  // AI聊天
  aiChat: Joi.object({
    targetUserId: commonSchemas.objectId.required(),
    message: Joi.string().min(1).max(1000).required(),
    context: Joi.object({
      previousMessages: Joi.array().items(
        Joi.object({
          role: Joi.string().valid('user', 'assistant'),
          content: Joi.string()
        })
      ).max(10),
      personality: Joi.string().valid('friendly', 'professional', 'humorous'),
      mood: Joi.string()
    })
  }),

  // 创建知识库
  createKnowledgeBase: Joi.object({
    name: Joi.string().min(1).max(50).required(),
    description: Joi.string().max(200).allow(''),
    entries: Joi.array().items(
      Joi.object({
        category: Joi.string().valid('personal_info', 'work', 'hobby', 'experience', 'other').default('other'),
        question: Joi.string().min(1).max(200).required(),
        answer: Joi.string().min(1).max(1000).required(),
        keywords: Joi.array().items(Joi.string().max(20)).max(10),
        priority: Joi.number().integer().min(1).max(3).default(2)
      })
    ).max(100)
  })
};

/**
 * 标签相关验证模式
 */
const tagSchemas = {
  // 创建标签
  createTag: Joi.object({
    name: Joi.string().min(1).max(20).required().messages({
      'string.max': '标签名称不能超过20个字符'
    }),
    category: Joi.string().valid('interest', 'skill', 'personality', 'location', 'occupation', 'other').default('other'),
    color: Joi.string().pattern(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/).default('#007AFF').messages({
      'string.pattern.base': '颜色格式不正确，请使用十六进制颜色值'
    }),
    icon: Joi.string().max(10).default('🏷️'),
    description: Joi.string().max(100).allow('')
  }),

  // 搜索标签
  searchTags: Joi.object({
    keyword: Joi.string().min(1).max(20).required(),
    category: Joi.string().valid('interest', 'skill', 'personality', 'location', 'occupation', 'other'),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(50)
  })
};

/**
 * 上传相关验证模式
 */
const uploadSchemas = {
  // 文件类型验证
  imageUpload: Joi.object({
    type: Joi.string().valid('avatar', 'chat', 'verification', 'general').default('general')
  }),

  // 删除文件
  deleteFile: Joi.object({
    fileUrl: Joi.string().uri().required()
  })
};

/**
 * 自定义验证器
 */
const customValidators = {
  // 验证手机号
  validatePhone: (value, helpers) => {
    if (!/^1[3-9]\d{9}$/.test(value)) {
      return helpers.error('custom.phone');
    }
    return value;
  },

  // 验证密码强度
  validatePassword: (value, helpers) => {
    if (value.length < 8) {
      return helpers.error('custom.password.length');
    }
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(value)) {
      return helpers.error('custom.password.complexity');
    }
    return value;
  },

  // 验证年龄范围
  validateAgeRange: (value, helpers) => {
    const { ageMin, ageMax } = value;
    if (ageMin && ageMax && ageMin > ageMax) {
      return helpers.error('custom.ageRange');
    }
    return value;
  }
};

// 注册自定义验证消息
const customMessages = {
  'custom.phone': '手机号格式不正确',
  'custom.password.length': '密码长度至少8位',
  'custom.password.complexity': '密码必须包含大小写字母和数字',
  'custom.ageRange': '最小年龄不能大于最大年龄'
};

/**
 * 验证中间件工厂
 */
const createValidator = (schemaName, source = 'body') => {
  const schemas = {
    ...userSchemas,
    ...friendSchemas,
    ...chatSchemas,
    ...aiSchemas,
    ...tagSchemas,
    ...uploadSchemas,
    ...commonSchemas
  };

  const schema = schemas[schemaName];
  if (!schema) {
    throw new Error(`验证模式 '${schemaName}' 不存在`);
  }

  return validateRequest(schema, source);
};

module.exports = {
  validateRequest,
  createValidator,
  commonSchemas,
  userSchemas,
  friendSchemas,
  chatSchemas,
  aiSchemas,
  tagSchemas,
  uploadSchemas,
  customValidators,
  customMessages
};