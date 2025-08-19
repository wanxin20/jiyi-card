const AIKnowledgeBase = require('../models/AIKnowledgeBase');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const logger = require('../utils/logger');
const { BusinessError, NotFoundError } = require('../middleware/error.middleware');

class AIService {
  /**
   * 获取用户知识库
   * @param {string} userId 用户ID
   * @returns {Object} 知识库
   */
  async getKnowledgeBase(userId) {
    let knowledgeBase = await AIKnowledgeBase.findOne({ userId });
    
    if (!knowledgeBase) {
      // 如果不存在，创建默认知识库
      const user = await User.findById(userId);
      if (!user) {
        throw new NotFoundError('用户不存在');
      }
      
      knowledgeBase = await AIKnowledgeBase.createDefaultKnowledgeBase(userId, user.profile);
    }
    
    return knowledgeBase;
  }

  /**
   * 创建或更新知识库
   * @param {string} userId 用户ID
   * @param {Object} knowledgeBaseData 知识库数据
   * @returns {Object} 知识库
   */
  async createOrUpdateKnowledgeBase(userId, knowledgeBaseData) {
    let knowledgeBase = await AIKnowledgeBase.findOne({ userId });
    
    if (!knowledgeBase) {
      knowledgeBase = new AIKnowledgeBase({
        userId,
        name: knowledgeBaseData.name || '我的知识库',
        description: knowledgeBaseData.description,
        entries: []
      });
    }

    // 更新基本信息
    if (knowledgeBaseData.name) {
      knowledgeBase.name = knowledgeBaseData.name;
    }
    
    if (knowledgeBaseData.description) {
      knowledgeBase.description = knowledgeBaseData.description;
    }

    // 更新或添加条目
    if (knowledgeBaseData.entries && Array.isArray(knowledgeBaseData.entries)) {
      knowledgeBaseData.entries.forEach(entryData => {
        if (entryData.id) {
          // 更新现有条目
          try {
            knowledgeBase.updateEntry(entryData.id, entryData);
          } catch (error) {
            // 如果条目不存在，添加新条目
            knowledgeBase.addEntry(entryData);
          }
        } else {
          // 添加新条目
          knowledgeBase.addEntry(entryData);
        }
      });
    }

    knowledgeBase.trainingData.lastTrainedAt = new Date();
    await knowledgeBase.save();

    logger.info('知识库已更新:', { 
      userId, 
      entriesCount: knowledgeBase.entries.length 
    });

    return knowledgeBase;
  }

  /**
   * AI聊天
   * @param {string} fromUserId 发起用户ID
   * @param {string} targetUserId 目标用户ID
   * @param {string} message 消息内容
   * @param {Object} context 上下文
   * @returns {Object} AI回复
   */
  async chat(fromUserId, targetUserId, message, context = {}) {
    // 获取目标用户的知识库
    const targetKnowledgeBase = await this.getKnowledgeBase(targetUserId);
    
    // 搜索相关知识条目
    const relevantEntries = await AIKnowledgeBase.searchEntries(
      targetUserId, 
      message, 
      { limit: 3 }
    );

    // 更新使用统计
    const hasRelevantInfo = relevantEntries.length > 0;
    await targetKnowledgeBase.updateUsageStats(hasRelevantInfo);

    let response = '';
    let confidence = 0;
    let suggestions = [];

    if (relevantEntries.length > 0) {
      // 基于知识库生成回复
      const bestMatch = relevantEntries[0];
      response = bestMatch.answer;
      confidence = this._calculateConfidence(message, bestMatch);
      
      // 生成建议
      suggestions = this._generateSuggestions(relevantEntries, context);
    } else {
      // 生成默认回复
      response = this._generateDefaultResponse(message, context);
      confidence = 0.3;
      suggestions = [
        '可以问问对方的兴趣爱好',
        '了解一下对方的工作',
        '聊聊生活中的趣事'
      ];
    }

    logger.info('AI聊天回复:', { 
      fromUserId, 
      targetUserId, 
      hasRelevantInfo, 
      confidence 
    });

    return {
      response,
      confidence,
      suggestions,
      knowledgeBaseUsed: hasRelevantInfo,
      metadata: {
        entriesFound: relevantEntries.length,
        responseTime: Date.now(),
        model: 'knowledge_base_v1'
      }
    };
  }

  /**
   * 获取预设问题
   * @param {string} userId 用户ID
   * @returns {Array} 预设问题列表
   */
  async getPresetQuestions(userId) {
    const user = await User.findById(userId).select('aiSettings');
    
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    return user.aiSettings.presetQuestions || [];
  }

  /**
   * 设置预设问题
   * @param {string} userId 用户ID
   * @param {Array} questions 问题列表
   * @returns {Object} 设置结果
   */
  async setPresetQuestions(userId, questions) {
    const user = await User.findById(userId);
    
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    user.aiSettings.presetQuestions = questions;
    await user.save();

    // 同时更新知识库
    const knowledgeBase = await this.getKnowledgeBase(userId);
    
    questions.forEach(q => {
      const existingEntry = knowledgeBase.entries.find(entry => 
        entry.question === q.question && entry.isActive
      );
      
      if (!existingEntry) {
        knowledgeBase.addEntry({
          category: 'personal_info',
          question: q.question,
          answer: q.answer,
          keywords: this._extractKeywords(q.question + ' ' + q.answer),
          priority: 1
        });
      }
    });

    await knowledgeBase.save();

    logger.info('预设问题已设置:', { userId, count: questions.length });

    return {
      count: questions.length,
      message: '预设问题设置成功'
    };
  }

  /**
   * 获取AI代理信息
   * @param {string} agentId 代理ID
   * @param {string} currentUserId 当前用户ID
   * @returns {Object} 代理信息
   */
  async getAgent(agentId, currentUserId) {
    const agent = await User.findById(agentId)
      .select('profile aiSettings businessCard tags');
    
    if (!agent) {
      throw new NotFoundError('AI代理不存在');
    }

    const knowledgeBase = await AIKnowledgeBase.findOne({ userId: agentId });
    
    return {
      id: agent._id,
      profile: agent.profile,
      personality: agent.aiSettings.aiPersonality,
      tags: agent.tags,
      businessCard: agent.businessCard,
      knowledgeBase: knowledgeBase ? {
        entriesCount: knowledgeBase.entries.filter(e => e.isActive).length,
        categories: [...new Set(knowledgeBase.entries.map(e => e.category))],
        lastUpdated: knowledgeBase.updatedAt
      } : null
    };
  }

  /**
   * 创建AI会话
   * @param {string} fromUserId 发起用户ID
   * @param {string} targetUserId 目标用户ID
   * @param {Object} options 选项
   * @returns {Object} 会话
   */
  async createAIConversation(fromUserId, targetUserId, options = {}) {
    const { personality = 'friendly', context } = options;
    
    // 验证目标用户存在
    const targetUser = await User.findById(targetUserId);
    if (!targetUser) {
      throw new NotFoundError('目标用户不存在');
    }

    // 获取知识库ID
    const knowledgeBase = await this.getKnowledgeBase(targetUserId);
    
    const conversation = await Conversation.createAIConversation(
      fromUserId, 
      targetUserId, 
      {
        personality,
        context,
        knowledgeBaseId: knowledgeBase._id
      }
    );

    logger.info('AI会话已创建:', { 
      fromUserId, 
      targetUserId, 
      conversationId: conversation._id 
    });

    return conversation;
  }

  /**
   * AI性格分析
   * @param {string} userId 用户ID
   * @param {Array} messages 消息历史
   * @param {Object} profile 用户资料
   * @returns {Object} 分析结果
   */
  async analyzePersonality(userId, messages, profile) {
    // 简单的性格分析逻辑
    const analysis = {
      traits: [],
      confidence: 0,
      suggestions: [],
      summary: ''
    };

    // 分析消息内容
    const totalMessages = messages.length;
    if (totalMessages === 0) {
      analysis.summary = '需要更多对话数据进行分析';
      return analysis;
    }

    const avgMessageLength = messages.reduce((sum, msg) => 
      sum + (msg.content?.text?.length || 0), 0
    ) / totalMessages;

    // 基于消息长度判断
    if (avgMessageLength > 50) {
      analysis.traits.push({ trait: '健谈', confidence: 0.7 });
    } else {
      analysis.traits.push({ trait: '简洁', confidence: 0.6 });
    }

    // 基于发消息频率
    const timeSpan = messages.length > 1 ? 
      (new Date(messages[messages.length - 1].sentAt) - new Date(messages[0].sentAt)) / 1000 : 0;
    
    if (timeSpan > 0) {
      const frequency = totalMessages / (timeSpan / 3600); // 每小时消息数
      
      if (frequency > 10) {
        analysis.traits.push({ trait: '活跃', confidence: 0.8 });
      } else if (frequency < 2) {
        analysis.traits.push({ trait: '谨慎', confidence: 0.6 });
      }
    }

    // 基于用户资料
    if (profile.tags && profile.tags.length > 0) {
      analysis.traits.push({ trait: '多元化兴趣', confidence: 0.5 });
    }

    if (profile.bio && profile.bio.length > 20) {
      analysis.traits.push({ trait: '善于表达', confidence: 0.6 });
    }

    // 生成总体分析
    analysis.confidence = analysis.traits.reduce((sum, t) => sum + t.confidence, 0) / analysis.traits.length;
    analysis.summary = this._generatePersonalitySummary(analysis.traits);
    analysis.suggestions = this._generateChatSuggestions(analysis.traits);

    logger.info('性格分析完成:', { userId, traitsCount: analysis.traits.length });

    return analysis;
  }

  /**
   * 计算回复置信度
   * @param {string} query 查询
   * @param {Object} entry 知识条目
   * @returns {number} 置信度
   * @private
   */
  _calculateConfidence(query, entry) {
    const queryWords = query.toLowerCase().split(/\s+/);
    const entryText = `${entry.question} ${entry.keywords.join(' ')}`.toLowerCase();
    
    let matches = 0;
    queryWords.forEach(word => {
      if (entryText.includes(word)) {
        matches++;
      }
    });

    let confidence = matches / queryWords.length;
    
    // 优先级调整
    confidence *= (4 - entry.priority) / 3;
    
    return Math.min(confidence, 0.95);
  }

  /**
   * 生成聊天建议
   * @param {Array} entries 相关条目
   * @param {Object} context 上下文
   * @returns {Array} 建议列表
   * @private
   */
  _generateSuggestions(entries, context) {
    const suggestions = [];
    
    entries.forEach(entry => {
      switch (entry.category) {
        case 'work':
          suggestions.push('了解更多工作相关的话题');
          break;
        case 'hobby':
          suggestions.push('聊聊共同的兴趣爱好');
          break;
        case 'experience':
          suggestions.push('分享相似的经历');
          break;
        default:
          suggestions.push('继续深入这个话题');
      }
    });

    // 去重并限制数量
    return [...new Set(suggestions)].slice(0, 3);
  }

  /**
   * 生成默认回复
   * @param {string} message 消息
   * @param {Object} context 上下文
   * @returns {string} 默认回复
   * @private
   */
  _generateDefaultResponse(message, context) {
    const greetings = ['你好', 'hi', 'hello', '在吗'];
    const questions = ['怎么样', '如何', '什么'];
    
    const lowerMessage = message.toLowerCase();
    
    if (greetings.some(g => lowerMessage.includes(g))) {
      return '你好！很高兴认识你 😊';
    }
    
    if (questions.some(q => lowerMessage.includes(q))) {
      return '这个问题很有趣，我想想该怎么回答你～';
    }
    
    return '感谢你的消息！让我想想该如何回复你。';
  }

  /**
   * 提取关键词
   * @param {string} text 文本
   * @returns {Array} 关键词列表
   * @private
   */
  _extractKeywords(text) {
    const stopWords = ['的', '是', '在', '我', '你', '他', '她', '它', '和', '与', '或'];
    const words = text.toLowerCase()
      .replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s]/g, '')
      .split(/\s+/)
      .filter(word => word.length > 1 && !stopWords.includes(word));
    
    return [...new Set(words)].slice(0, 10);
  }

  /**
   * 生成性格摘要
   * @param {Array} traits 性格特征
   * @returns {string} 摘要
   * @private
   */
  _generatePersonalitySummary(traits) {
    if (traits.length === 0) {
      return '需要更多数据进行分析';
    }

    const topTraits = traits
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 3)
      .map(t => t.trait);

    return `从对话分析来看，这个人比较${topTraits.join('、')}`;
  }

  /**
   * 生成聊天建议
   * @param {Array} traits 性格特征
   * @returns {Array} 建议列表
   * @private
   */
  _generateChatSuggestions(traits) {
    const suggestions = [];
    
    traits.forEach(trait => {
      switch (trait.trait) {
        case '健谈':
          suggestions.push('可以展开深入的话题讨论');
          break;
        case '简洁':
          suggestions.push('保持简洁明了的对话风格');
          break;
        case '活跃':
          suggestions.push('对方回复很快，可以保持活跃互动');
          break;
        case '谨慎':
          suggestions.push('给对方一些时间思考回复');
          break;
        default:
          suggestions.push('根据对方的风格调整聊天方式');
      }
    });

    return [...new Set(suggestions)].slice(0, 3);
  }
}

module.exports = new AIService();