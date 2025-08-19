const mongoose = require('mongoose');

const tagSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true,
    unique: true,
    trim: true,
    maxlength: 20
  },
  category: { 
    type: String, 
    required: true,
    enum: ['interest', 'skill', 'personality', 'location', 'occupation', 'other'],
    default: 'other'
  },
  color: { 
    type: String, 
    default: '#007AFF',
    validate: {
      validator: function(v) {
        return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(v);
      },
      message: '颜色格式不正确'
    }
  },
  icon: { 
    type: String, 
    default: '🏷️' 
  },
  isSystem: { 
    type: Boolean, 
    default: false 
  },
  isActive: { 
    type: Boolean, 
    default: true 
  },
  usageCount: { 
    type: Number, 
    default: 0,
    min: 0
  },
  description: {
    type: String,
    maxlength: 100
  },
  createdBy: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User'
  },
  
  // 时间戳
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// 索引
tagSchema.index({ category: 1, isActive: 1 });
tagSchema.index({ usageCount: -1 });
tagSchema.index({ isSystem: 1, isActive: 1 });

// 中间件：更新时间
tagSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

// 静态方法：获取热门标签
tagSchema.statics.getPopularTags = async function(category = null, limit = 20) {
  const query = { 
    isActive: true,
    usageCount: { $gt: 0 }
  };
  
  if (category) {
    query.category = category;
  }

  return await this.find(query)
    .sort({ usageCount: -1, createdAt: -1 })
    .limit(limit)
    .select('name category color icon usageCount');
};

// 静态方法：增加使用次数
tagSchema.statics.incrementUsage = async function(tagId) {
  return await this.findByIdAndUpdate(
    tagId,
    { $inc: { usageCount: 1 }, updatedAt: new Date() },
    { new: true }
  );
};

// 静态方法：减少使用次数
tagSchema.statics.decrementUsage = async function(tagId) {
  return await this.findByIdAndUpdate(
    tagId,
    { 
      $inc: { usageCount: -1 }, 
      updatedAt: new Date() 
    },
    { new: true }
  );
};

// 静态方法：搜索标签
tagSchema.statics.searchTags = async function(keyword, options = {}) {
  const { category, page = 1, limit = 50 } = options;
  
  const query = {
    isActive: true,
    name: new RegExp(keyword, 'i')
  };
  
  if (category) {
    query.category = category;
  }

  const tags = await this.find(query)
    .sort({ usageCount: -1, name: 1 })
    .limit(limit)
    .skip((page - 1) * limit)
    .select('name category color icon usageCount');

  const total = await this.countDocuments(query);

  return {
    tags,
    pagination: {
      page,
      limit,
      total,
      hasMore: total > page * limit
    }
  };
};

module.exports = mongoose.model('Tag', tagSchema);
