const mongoose = require('mongoose');

const aiKnowledgeBaseSchema = new mongoose.Schema({
  userId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true,
    unique: true 
  },
  
  // 知识库信息
  name: { 
    type: String, 
    required: true,
    default: '我的知识库'
  },
  description: String,
  
  // 知识条目
  entries: [{
    id: { type: mongoose.Schema.Types.ObjectId, default: () => new mongoose.Types.ObjectId() },
    category: { 
      type: String, 
      enum: ['personal_info', 'work', 'hobby', 'experience', 'other'], 
      default: 'other' 
    },
    question: { type: String, required: true },
    answer: { type: String, required: true },
    keywords: [String],
    priority: { type: Number, default: 1, min: 1, max: 3 }, // 1-高，2-中，3-低
    isActive: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
  }],
  
  // 训练数据
  trainingData: {
    totalEntries: { type: Number, default: 0 },
    lastTrainedAt: Date,
    version: { type: Number, default: 1 }
  },
  
  // 使用统计
  stats: {
    usageCount: { type: Number, default: 0 },
    successRate: { type: Number, default: 0 },
    lastUsedAt: Date
  },
  
  // 时间戳
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// 索引
aiKnowledgeBaseSchema.index({ 'entries.keywords': 1 });
aiKnowledgeBaseSchema.index({ 'entries.category': 1 });
aiKnowledgeBaseSchema.index({ 'entries.priority': 1 });

// 文本索引用于搜索
aiKnowledgeBaseSchema.index({
  'entries.question': 'text',
  'entries.answer': 'text',
  'entries.keywords': 'text'
});

// 中间件：更新时间和统计
aiKnowledgeBaseSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  
  // 更新条目总数
  this.trainingData.totalEntries = this.entries.filter(entry => entry.isActive).length;
  
  next();
});

// 静态方法：创建默认知识库
aiKnowledgeBaseSchema.statics.createDefaultKnowledgeBase = async function(userId, userProfile) {
  const defaultEntries = [
    {
      category: 'personal_info',
      question: '你叫什么名字？',
      answer: `我是${userProfile.nickname}`,
      keywords: ['名字', '昵称', userProfile.nickname],
      priority: 1
    },
    {
      category: 'personal_info',
      question: '你的兴趣爱好是什么？',
      answer: '我喜欢交朋友，认识有趣的人',
      keywords: ['兴趣', '爱好', '喜欢'],
      priority: 2
    }
  ];

  if (userProfile.occupation) {
    defaultEntries.push({
      category: 'work',
      question: '你的工作是什么？',
      answer: `我是${userProfile.occupation}`,
      keywords: ['工作', '职业', userProfile.occupation],
      priority: 1
    });
  }

  if (userProfile.location && userProfile.location.city) {
    defaultEntries.push({
      category: 'personal_info',
      question: '你在哪里？',
      answer: `我在${userProfile.location.city}`,
      keywords: ['位置', '地点', userProfile.location.city],
      priority: 2
    });
  }

  const knowledgeBase = new this({
    userId,
    name: `${userProfile.nickname}的知识库`,
    description: '个人信息知识库',
    entries: defaultEntries,
    trainingData: {
      lastTrainedAt: new Date(),
      version: 1
    }
  });

  return await knowledgeBase.save();
};

// 静态方法：搜索知识条目
aiKnowledgeBaseSchema.statics.searchEntries = async function(userId, query, options = {}) {
  const { category, limit = 10 } = options;
  
  const knowledgeBase = await this.findOne({ userId });
  if (!knowledgeBase) {
    return [];
  }

  let searchQuery = {
    isActive: true
  };

  if (category) {
    searchQuery.category = category;
  }

  // 简单的关键词匹配
  const queryWords = query.toLowerCase().split(/\s+/);
  const matchedEntries = knowledgeBase.entries
    .filter(entry => {
      if (!entry.isActive) return false;
      if (category && entry.category !== category) return false;
      
      const entryText = `${entry.question} ${entry.answer} ${entry.keywords.join(' ')}`.toLowerCase();
      return queryWords.some(word => entryText.includes(word));
    })
    .sort((a, b) => a.priority - b.priority) // 按优先级排序
    .slice(0, limit);

  return matchedEntries;
};

// 实例方法：添加知识条目
aiKnowledgeBaseSchema.methods.addEntry = function(entryData) {
  const entry = {
    category: entryData.category || 'other',
    question: entryData.question,
    answer: entryData.answer,
    keywords: entryData.keywords || [],
    priority: entryData.priority || 2,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  this.entries.push(entry);
  this.trainingData.version += 1;
  
  return entry;
};

// 实例方法：更新知识条目
aiKnowledgeBaseSchema.methods.updateEntry = function(entryId, updateData) {
  const entryIndex = this.entries.findIndex(entry => entry.id.toString() === entryId);
  if (entryIndex === -1) {
    throw new Error('知识条目不存在');
  }

  const entry = this.entries[entryIndex];
  Object.assign(entry, updateData, { updatedAt: new Date() });
  
  this.trainingData.version += 1;
  return entry;
};

// 实例方法：删除知识条目
aiKnowledgeBaseSchema.methods.removeEntry = function(entryId) {
  const entryIndex = this.entries.findIndex(entry => entry.id.toString() === entryId);
  if (entryIndex === -1) {
    throw new Error('知识条目不存在');
  }

  this.entries[entryIndex].isActive = false;
  this.trainingData.version += 1;
  
  return this.entries[entryIndex];
};

// 实例方法：获取最佳匹配的条目
aiKnowledgeBaseSchema.methods.getBestMatch = function(query, options = {}) {
  const { category, threshold = 0.3 } = options;
  
  const activeEntries = this.entries.filter(entry => {
    if (!entry.isActive) return false;
    if (category && entry.category !== category) return false;
    return true;
  });

  if (activeEntries.length === 0) {
    return null;
  }

  // 简单的相似度计算
  const queryWords = query.toLowerCase().split(/\s+/);
  const scoredEntries = activeEntries.map(entry => {
    const entryText = `${entry.question} ${entry.keywords.join(' ')}`.toLowerCase();
    const entryWords = entryText.split(/\s+/);
    
    let score = 0;
    queryWords.forEach(queryWord => {
      entryWords.forEach(entryWord => {
        if (entryWord.includes(queryWord) || queryWord.includes(entryWord)) {
          score += 1;
        }
      });
    });
    
    // 归一化分数
    score = score / Math.max(queryWords.length, entryWords.length);
    
    // 优先级影响分数
    score *= (4 - entry.priority) / 3;
    
    return { entry, score };
  });

  // 找到最高分的条目
  const bestMatch = scoredEntries.reduce((best, current) => 
    current.score > best.score ? current : best
  );

  return bestMatch.score >= threshold ? bestMatch.entry : null;
};

// 实例方法：更新使用统计
aiKnowledgeBaseSchema.methods.updateUsageStats = function(success = true) {
  this.stats.usageCount += 1;
  this.stats.lastUsedAt = new Date();
  
  // 更新成功率
  const totalUsage = this.stats.usageCount;
  const currentSuccessRate = this.stats.successRate || 0;
  const successCount = Math.round(currentSuccessRate * (totalUsage - 1));
  
  if (success) {
    this.stats.successRate = (successCount + 1) / totalUsage;
  } else {
    this.stats.successRate = successCount / totalUsage;
  }
  
  return this.save();
};

// 实例方法：获取统计信息
aiKnowledgeBaseSchema.methods.getStats = function() {
  const activeEntries = this.entries.filter(entry => entry.isActive);
  const categoryCounts = activeEntries.reduce((counts, entry) => {
    counts[entry.category] = (counts[entry.category] || 0) + 1;
    return counts;
  }, {});

  return {
    totalEntries: activeEntries.length,
    categoryBreakdown: categoryCounts,
    usageStats: this.stats,
    lastUpdated: this.updatedAt,
    version: this.trainingData.version
  };
};

// 实例方法：导出知识库
aiKnowledgeBaseSchema.methods.exportData = function() {
  return {
    name: this.name,
    description: this.description,
    entries: this.entries.filter(entry => entry.isActive),
    createdAt: this.createdAt,
    exportedAt: new Date()
  };
};

// 实例方法：导入知识库
aiKnowledgeBaseSchema.methods.importData = function(data) {
  if (data.entries && Array.isArray(data.entries)) {
    data.entries.forEach(entryData => {
      this.addEntry(entryData);
    });
  }
  
  if (data.name) {
    this.name = data.name;
  }
  
  if (data.description) {
    this.description = data.description;
  }
  
  this.trainingData.lastTrainedAt = new Date();
  
  return this.save();
};

module.exports = mongoose.model('AIKnowledgeBase', aiKnowledgeBaseSchema);