const User = require('../models/User');
const Friendship = require('../models/Friendship');
const FriendRequest = require('../models/FriendRequest');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const logger = require('../utils/logger');
const { BusinessError, NotFoundError } = require('../middleware/error.middleware');

class FriendService {
  /**
   * 搜索用户
   * @param {string} currentUserId 当前用户ID
   * @param {Object} queryParams 查询参数
   * @returns {Object} 搜索结果
   */
  async searchUsers(currentUserId, queryParams) {
    const {
      keyword,
      tags,
      location,
      gender,
      ageMin,
      ageMax,
      page = 1,
      limit = 20
    } = queryParams;

    let query = {
      _id: { $ne: currentUserId }, // 排除当前用户
      isActive: true
    };

    // 关键词搜索（昵称）
    if (keyword) {
      query['profile.nickname'] = new RegExp(keyword, 'i');
    }

    // 性别筛选
    if (gender) {
      query['profile.gender'] = gender;
    }

    // 年龄筛选
    if (ageMin || ageMax) {
      query['profile.age'] = {};
      if (ageMin) query['profile.age'].$gte = parseInt(ageMin);
      if (ageMax) query['profile.age'].$lte = parseInt(ageMax);
    }

    // 地区筛选
    if (location) {
      query.$or = [
        { 'profile.location.province': new RegExp(location, 'i') },
        { 'profile.location.city': new RegExp(location, 'i') }
      ];
    }

    // 标签筛选
    if (tags) {
      const tagArray = tags.split(',').map(tag => tag.trim());
      query['tags.name'] = { $in: tagArray };
    }

    const users = await User.find(query)
      .populate('tags.tagId', 'name color icon category')
      .select('profile tags businessCard createdAt')
      .sort({ 'profile.isComplete': -1, createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await User.countDocuments(query);

    // 获取已有的好友关系和待处理的好友请求
    const userIds = users.map(user => user._id);
    const friendships = await Friendship.find({
      $or: [
        { userId: currentUserId, friendId: { $in: userIds } },
        { userId: { $in: userIds }, friendId: currentUserId }
      ]
    });

    const friendRequests = await FriendRequest.find({
      $or: [
        { fromUserId: currentUserId, toUserId: { $in: userIds }, status: 'pending' },
        { fromUserId: { $in: userIds }, toUserId: currentUserId, status: 'pending' }
      ]
    });

    // 添加关系状态
    const usersWithStatus = users.map(user => {
      const userObj = user.toObject();
      const friendship = friendships.find(f => 
        (f.userId.toString() === currentUserId && f.friendId.toString() === user._id.toString()) ||
        (f.friendId.toString() === currentUserId && f.userId.toString() === user._id.toString())
      );
      
      const sentRequest = friendRequests.find(fr => 
        fr.fromUserId.toString() === currentUserId && fr.toUserId.toString() === user._id.toString()
      );
      
      const receivedRequest = friendRequests.find(fr => 
        fr.fromUserId.toString() === user._id.toString() && fr.toUserId.toString() === currentUserId
      );

      if (friendship) {
        userObj.relationshipStatus = 'friend';
      } else if (sentRequest) {
        userObj.relationshipStatus = 'request_sent';
      } else if (receivedRequest) {
        userObj.relationshipStatus = 'request_received';
      } else {
        userObj.relationshipStatus = 'none';
      }

      return userObj;
    });

    return {
      users: usersWithStatus,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        hasMore: total > page * limit
      }
    };
  }

  /**
   * 获取好友请求列表
   * @param {string} userId 用户ID
   * @param {Object} options 选项
   * @returns {Object} 好友请求列表
   */
  async getFriendRequests(userId, options = {}) {
    const { type = 'received', page = 1, limit = 20, status = 'pending' } = options;

    let query = { status };
    let populateField;

    if (type === 'sent') {
      query.fromUserId = userId;
      populateField = 'toUserId';
    } else {
      query.toUserId = userId;
      populateField = 'fromUserId';
    }

    const requests = await FriendRequest.find(query)
      .populate({
        path: populateField,
        select: 'profile.nickname profile.avatar profile.bio tags',
        populate: {
          path: 'tags.tagId',
          select: 'name color icon'
        }
      })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await FriendRequest.countDocuments(query);

    return {
      requests,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        hasMore: total > page * limit
      }
    };
  }

  /**
   * 发送好友请求
   * @param {string} fromUserId 发送者ID
   * @param {string} targetUserId 目标用户ID
   * @param {string} message 请求消息
   * @returns {Object} 好友请求
   */
  async sendFriendRequest(fromUserId, targetUserId, message) {
    if (fromUserId === targetUserId) {
      throw new BusinessError('不能向自己发送好友请求');
    }

    // 检查目标用户是否存在
    const targetUser = await User.findById(targetUserId);
    if (!targetUser) {
      throw new NotFoundError('目标用户不存在');
    }

    // 检查是否已经是好友
    const existingFriendship = await Friendship.findOne({
      $or: [
        { userId: fromUserId, friendId: targetUserId },
        { userId: targetUserId, friendId: fromUserId }
      ]
    });

    if (existingFriendship) {
      throw new BusinessError('你们已经是好友了');
    }

    // 检查是否已经发送过请求
    const existingRequest = await FriendRequest.findOne({
      fromUserId,
      toUserId: targetUserId,
      status: 'pending'
    });

    if (existingRequest) {
      throw new BusinessError('已经发送过好友请求，请等待对方回应');
    }

    // 检查对方是否已经向自己发送过请求
    const reverseRequest = await FriendRequest.findOne({
      fromUserId: targetUserId,
      toUserId: fromUserId,
      status: 'pending'
    });

    if (reverseRequest) {
      throw new BusinessError('对方已经向你发送过好友请求，请在好友请求中处理');
    }

    const friendRequest = new FriendRequest({
      fromUserId,
      toUserId: targetUserId,
      message,
      status: 'pending'
    });

    await friendRequest.save();
    await friendRequest.populate('toUserId', 'profile.nickname profile.avatar');

    logger.info('好友请求已发送:', { fromUserId, targetUserId });

    return friendRequest;
  }

  /**
   * 处理好友请求
   * @param {string} userId 当前用户ID
   * @param {string} requestId 请求ID
   * @param {string} action 操作类型
   * @param {string} message 回复消息
   * @returns {Object} 处理结果
   */
  async handleFriendRequest(userId, requestId, action, message) {
    const friendRequest = await FriendRequest.findById(requestId)
      .populate('fromUserId', 'profile.nickname profile.avatar')
      .populate('toUserId', 'profile.nickname profile.avatar');

    if (!friendRequest) {
      throw new NotFoundError('好友请求不存在');
    }

    // 统一转换为字符串进行比较
    const currentUserId = userId.toString();
    const requestReceiverId = friendRequest.toUserId._id.toString();

    if (requestReceiverId !== currentUserId) {
      throw new BusinessError('无权处理此好友请求');
    }

    if (friendRequest.status !== 'pending') {
      throw new BusinessError('此好友请求已经被处理过了');
    }

    friendRequest.status = action === 'accept' ? 'accepted' : 'rejected';
    friendRequest.replyMessage = message;
    friendRequest.repliedAt = new Date();

    await friendRequest.save();

    // 如果接受请求，创建好友关系
    if (action === 'accept') {
      const friendship1 = new Friendship({
        userId: friendRequest.fromUserId._id,
        friendId: friendRequest.toUserId._id,
        initiator: friendRequest.fromUserId._id, // 发起者是发送请求的人
        status: 'accepted'
      });

      const friendship2 = new Friendship({
        userId: friendRequest.toUserId._id,
        friendId: friendRequest.fromUserId._id,
        initiator: friendRequest.fromUserId._id, // 发起者是发送请求的人
        status: 'accepted'
      });

      await Promise.all([friendship1.save(), friendship2.save()]);

      logger.info('好友关系已建立:', { 
        user1: friendRequest.fromUserId._id, 
        user2: friendRequest.toUserId._id,
        initiator: friendRequest.fromUserId._id
      });

      // 自动创建对话并发送消息
      try {
        await this._createConversationAndMessages(friendRequest);
        logger.info('自动创建对话和消息成功:', {
          fromUser: friendRequest.fromUserId._id,
          toUser: friendRequest.toUserId._id
        });
      } catch (error) {
        logger.error('自动创建对话和消息失败:', error);
        // 不抛出错误，避免影响好友关系的建立
      }
    }

    return friendRequest;
  }

  /**
   * 获取好友列表
   * @param {string} userId 用户ID
   * @param {Object} options 选项
   * @returns {Object} 好友列表
   */
  async getFriends(userId, options = {}) {
    const { page = 1, limit = 20 } = options;

    const friendships = await Friendship.find({ userId })
      .populate({
        path: 'friendId',
        select: 'profile tags businessCard lastActiveAt',
        populate: {
          path: 'tags.tagId',
          select: 'name color icon category'
        }
      })
      .populate('remark.tags', 'name color icon category')
      .sort({ 'remark.nickname': 1, createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Friendship.countDocuments({ userId });

    const friends = friendships.map(friendship => ({
      ...friendship.toObject(),
      friend: friendship.friendId
    }));

    return {
      friends,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        hasMore: total > page * limit
      }
    };
  }

  /**
   * 更新好友备注
   * @param {string} userId 用户ID
   * @param {string} friendId 好友ID
   * @param {Object} remarkData 备注数据
   * @returns {Object} 更新后的好友信息
   */
  async updateRemark(userId, friendId, remarkData) {
    const friendship = await Friendship.findOne({ userId, friendId });

    if (!friendship) {
      throw new NotFoundError('好友关系不存在');
    }

    if (remarkData.nickname !== undefined) {
      friendship.remark.nickname = remarkData.nickname;
    }

    if (remarkData.tags !== undefined) {
      friendship.remark.tags = remarkData.tags.map(tag => ({ name: tag }));
    }

    if (remarkData.notes !== undefined) {
      friendship.remark.notes = remarkData.notes;
    }

    friendship.updatedAt = new Date();
    await friendship.save();

    await friendship.populate([
      {
        path: 'friendId',
        select: 'profile tags businessCard'
      },
      {
        path: 'remark.tags',
        select: 'name color icon category'
      }
    ]);

    logger.info('好友备注已更新:', { userId, friendId });

    return friendship;
  }

  /**
   * 删除好友
   * @param {string} userId 用户ID
   * @param {string} friendId 好友ID
   */
  async deleteFriend(userId, friendId) {
    const deletedCount1 = await Friendship.deleteOne({ userId, friendId });
    const deletedCount2 = await Friendship.deleteOne({ userId: friendId, friendId: userId });

    if (deletedCount1.deletedCount === 0 && deletedCount2.deletedCount === 0) {
      throw new NotFoundError('好友关系不存在');
    }

    logger.info('好友关系已删除:', { userId, friendId });
  }

  /**
   * 私有方法：创建对话并发送自动消息
   * @param {Object} friendRequest 好友请求对象
   */
  async _createConversationAndMessages(friendRequest) {
    const fromUserId = friendRequest.fromUserId._id;
    const toUserId = friendRequest.toUserId._id;
    const originalMessage = friendRequest.message || '请求添加您为好友';

    // 1. 创建或获取对话
    const conversation = await Conversation.findOrCreatePrivateConversation(fromUserId, toUserId);
    
    logger.info('对话创建/获取成功:', { 
      conversationId: conversation._id,
      fromUser: fromUserId,
      toUser: toUserId
    });

    // 2. 申请者发送原始申请消息
    const applicantMessage = await Message.createTextMessage(
      conversation._id,
      fromUserId,
      originalMessage
    );

    // 3. 被申请者发送确认消息
    const accepterMessage = await Message.createTextMessage(
      conversation._id,
      toUserId,
      '我已通过了你的好友请求'
    );

    // 4. 更新对话的最后一条消息
    await Conversation.updateLastMessage(conversation._id, accepterMessage);

    logger.info('自动消息发送完成:', {
      conversationId: conversation._id,
      applicantMessageId: applicantMessage._id,
      accepterMessageId: accepterMessage._id
    });

    return {
      conversation,
      messages: [applicantMessage, accepterMessage]
    };
  }
}

module.exports = new FriendService();
