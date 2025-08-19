const friendService = require('../services/friend.service');
const { asyncErrorHandler, sendSuccessResponse } = require('../middleware/error.middleware');
const logger = require('../utils/logger');

class FriendController {
  /**
   * 搜索用户
   */
  searchUsers = asyncErrorHandler(async (req, res) => {
    const queryParams = req.query;
    const currentUserId = req.userId;
    
    logger.info('用户搜索:', { userId: currentUserId, query: queryParams });
    
    const result = await friendService.searchUsers(currentUserId, queryParams);
    
    sendSuccessResponse(res, result, '搜索用户成功');
  });

  /**
   * 获取好友请求列表
   */
  getFriendRequests = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const { type = 'received', page = 1, limit = 20, status = 'pending' } = req.query;
    
    const result = await friendService.getFriendRequests(userId, { type, page, limit, status });
    
    sendSuccessResponse(res, result, '获取好友请求成功');
  });

  /**
   * 发送好友请求
   */
  sendFriendRequest = asyncErrorHandler(async (req, res) => {
    const fromUserId = req.userId;
    const { targetUserId, message } = req.body;
    
    logger.info('发送好友请求:', { fromUserId, targetUserId });
    
    const friendRequest = await friendService.sendFriendRequest(fromUserId, targetUserId, message);
    
    sendSuccessResponse(res, friendRequest, '好友请求发送成功', 201);
  });

  /**
   * 处理好友请求
   */
  handleFriendRequest = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const requestId = req.params.requestId;
    const { action, status, message, replyMessage } = req.body;
    
    // 统一处理参数，支持 action 或 status 参数
    let finalAction = action || status;
    let finalMessage = message || replyMessage;
    
    // 转换状态值：accepted -> accept, rejected -> reject
    if (finalAction === 'accepted') {
      finalAction = 'accept';
    } else if (finalAction === 'rejected') {
      finalAction = 'reject';
    }
    
    logger.info('处理好友请求:', { userId, requestId, action: finalAction, message: finalMessage });
    
    const result = await friendService.handleFriendRequest(userId, requestId, finalAction, finalMessage);
    
    const successMessage = finalAction === 'accept' ? '好友请求已接受' : '好友请求已拒绝';
    sendSuccessResponse(res, result, successMessage);
  });

  /**
   * 获取好友列表
   */
  getFriends = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const { page = 1, limit = 20 } = req.query;
    
    const result = await friendService.getFriends(userId, { page, limit });
    
    sendSuccessResponse(res, result, '获取好友列表成功');
  });

  /**
   * 更新好友备注
   */
  updateRemark = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const friendId = req.params.friendId;
    const remarkData = req.body;
    
    logger.info('更新好友备注:', { userId, friendId, fields: Object.keys(remarkData) });
    
    const updatedFriend = await friendService.updateRemark(userId, friendId, remarkData);
    
    sendSuccessResponse(res, updatedFriend, '好友备注更新成功');
  });

  /**
   * 删除好友
   */
  deleteFriend = asyncErrorHandler(async (req, res) => {
    const userId = req.userId;
    const friendId = req.params.friendId;
    
    logger.info('删除好友:', { userId, friendId });
    
    await friendService.deleteFriend(userId, friendId);
    
    sendSuccessResponse(res, null, '好友删除成功');
  });
}

module.exports = new FriendController();
