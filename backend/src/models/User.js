const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  openId: { 
    type: String, 
    required: true, 
    unique: true
  },
  unionId: String,
  
  // 基础信息
  profile: {
    nickname: { 
      type: String, 
      required: true,
      maxlength: 20,
      unique: true,
      trim: true
    },
    avatar: String,
    gender: { 
      type: String, 
      enum: ['male', 'female', 'unknown'], 
      default: 'unknown' 
    },
    age: {
      type: Number,
      min: 16,
      max: 100
    },
    location: {
      province: String,
      city: String,
      district: String
    },
    bio: {
      type: String,
      maxlength: 200
    },
    occupation: String,
    industry: String
  },
  
  // 标签系统
  tags: [{
    tagId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Tag' 
    },
    name: String,
    color: String,
    isDefault: { type: Boolean, default: false }
  }],
  
  // 认证信息
  verification: {
    isVerified: { type: Boolean, default: false },
    realName: String,
    idNumber: String, // 加密存储
    verifiedAt: Date,
    verificationDoc: String
  },
  
  // 名片信息
  businessCard: {
    template: { type: String, default: 'template_1' },
    company: String,
    position: String,
    phone: String,
    email: String,
    address: String,
    logo: String,
    customFields: [mongoose.Schema.Types.Mixed]
  },
  
  // 隐私设置
  privacy: {
    allowSearch: { type: Boolean, default: true },
    showLocation: { type: Boolean, default: true },
    showBusinessCard: { type: Boolean, default: true }
  },
  
  // AI 设置
  aiSettings: {
    knowledgeBaseId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'AIKnowledgeBase' 
    },
    presetQuestions: [{
      question: String,
      answer: String
    }],
    aiPersonality: { type: String, default: 'friendly' },
    autoReply: { type: Boolean, default: true }
  },
  
  // 系统字段
  status: { 
    type: String, 
    enum: ['active', 'inactive', 'banned'], 
    default: 'active' 
  },
  lastActiveAt: { type: Date, default: Date.now },
  
  // 时间戳
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// 索引
userSchema.index({ 'profile.nickname': 1 }, { unique: true });
userSchema.index({ 'tags.name': 1 });
userSchema.index({ 'profile.location.city': 1 });
userSchema.index({ lastActiveAt: -1 });
userSchema.index({ status: 1, lastActiveAt: -1 });

// 复合文本索引用于搜索
userSchema.index({ 
  'profile.nickname': 'text', 
  'tags.name': 'text',
  'profile.bio': 'text'
});

// 中间件：更新时间
userSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

// 虚拟字段：隐藏敏感信息
userSchema.methods.toJSON = function() {
  const user = this.toObject();
  
  // 移除敏感字段
  if (user.verification && user.verification.idNumber) {
    user.verification.idNumber = '***********';
  }
  
  return user;
};

// 静态方法：检查昵称是否存在
userSchema.statics.isNicknameExists = async function(nickname, excludeUserId) {
  const query = { 'profile.nickname': nickname };
  if (excludeUserId) {
    query._id = { $ne: excludeUserId };
  }
  const user = await this.findOne(query);
  return !!user;
};

// 静态方法：搜索用户
userSchema.statics.searchUsers = async function(query, options = {}) {
  const {
    keyword,
    tags,
    location,
    gender,
    ageMin,
    ageMax,
    page = 1,
    limit = 20,
    excludeUserIds = []
  } = options;

  const searchQuery = {
    status: 'active',
    'privacy.allowSearch': true,
    ...(excludeUserIds.length > 0 && { _id: { $nin: excludeUserIds } })
  };

  // 关键词搜索（昵称和标签）
  if (keyword) {
    searchQuery.$or = [
      { 'profile.nickname': { $regex: keyword, $options: 'i' } },
      { 'tags.name': { $regex: keyword, $options: 'i' } },
      { 'profile.bio': { $regex: keyword, $options: 'i' } }
    ];
  }

  // 标签搜索
  if (tags && tags.length > 0) {
    searchQuery['tags.name'] = { $in: tags };
  }

  // 地区搜索
  if (location) {
    searchQuery['profile.location.city'] = location;
  }

  // 性别搜索
  if (gender) {
    searchQuery['profile.gender'] = gender;
  }

  // 年龄搜索
  if (ageMin || ageMax) {
    searchQuery['profile.age'] = {};
    if (ageMin) searchQuery['profile.age'].$gte = ageMin;
    if (ageMax) searchQuery['profile.age'].$lte = ageMax;
  }

  const users = await this.find(searchQuery)
    .select('profile tags verification.isVerified')
    .populate('tags', 'name color')
    .limit(limit)
    .skip((page - 1) * limit)
    .sort({ 'profile.nickname': 1 });

  const total = await this.countDocuments(searchQuery);

  return {
    users,
    pagination: {
      page,
      limit,
      total,
      hasMore: total > page * limit
    }
  };
};

module.exports = mongoose.model('User', userSchema);
