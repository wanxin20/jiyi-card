const aiService = require('../services/ai.service');
const { asyncErrorHandler, sendSuccessResponse } = require('../middleware/error.middleware');
const logger = require('../utils/logger');

class AIController {
  /**
   * 获取用户知识库
   */
  getKnowledgeBase = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    
    const knowledgeBase = await aiService.getKnowledgeBase(userId);
    
    sendSuccessResponse(res, knowledgeBase, '获取知识库成功');
  });

  /**
   * 创建或更新用户知识库
   */
  createOrUpdateKnowledgeBase = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const knowledgeBaseData = req.body;
    
    logger.info('创建/更新知识库:', { userId, entriesCount: knowledgeBaseData.entries?.length || 0 });
    
    const knowledgeBase = await aiService.createOrUpdateKnowledgeBase(userId, knowledgeBaseData);
    
    sendSuccessResponse(res, knowledgeBase, '知识库创建/更新成功');
  });

  /**
   * AI聊天
   */
  chat = asyncErrorHandler(async (req, res) => {
    const fromUserId = req.userId;
    const { targetUserId, message, context } = req.body;
    
    logger.info('AI聊天:', { fromUserId, targetUserId, messageLength: message.length });
    
    const response = await aiService.chat(fromUserId, targetUserId, message, context);
    
    sendSuccessResponse(res, response, 'AI聊天成功');
  });

  /**
   * 获取用户预设问题
   */
  getPresetQuestions = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    
    const questions = await aiService.getPresetQuestions(userId);
    
    sendSuccessResponse(res, questions, '获取预设问题成功');
  });

  /**
   * 设置用户预设问题
   */
  setPresetQuestions = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const { questions } = req.body;
    
    logger.info('设置预设问题:', { userId, questionsCount: questions.length });
    
    const result = await aiService.setPresetQuestions(userId, questions);
    
    sendSuccessResponse(res, result, '预设问题设置成功');
  });

  /**
   * 获取AI代理信息
   */
  getAgent = asyncErrorHandler(async (req, res) => {
    const agentId = req.params.agentId;
    const currentUserId = req.userId;
    
    const agent = await aiService.getAgent(agentId, currentUserId);
    
    sendSuccessResponse(res, agent, '获取AI代理信息成功');
  });

  /**
   * 创建AI会话
   */
  createAIConversation = asyncErrorHandler(async (req, res) => {
    const fromUserId = req.userId;
    const targetUserId = req.params.targetUserId;
    const { personality, context } = req.body;
    
    logger.info('创建AI会话:', { fromUserId, targetUserId, personality, context });
    
    const conversation = await aiService.createAIConversation(fromUserId, targetUserId, { personality, context });
    
    sendSuccessResponse(res, conversation, 'AI会话创建成功', 201);
  });

  /**
   * AI性格分析
   */
  analyzePersonality = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const { messages, profile } = req.body;
    
    logger.info('AI性格分析:', { userId, messagesCount: messages.length });
    
    const analysis = await aiService.analyzePersonality(userId, messages, profile);
    
    sendSuccessResponse(res, analysis, '性格分析成功');
  });
}

module.exports = new AIController();
