const mongoose = require('mongoose');

const friendshipSchema = new mongoose.Schema({
  userId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  friendId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  
  // 关系状态
  status: { 
    type: String, 
    enum: ['pending', 'accepted', 'blocked', 'deleted'], 
    default: 'pending' 
  },
  initiator: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  
  // 聊天设置
  chatSettings: {
    isPinned: { type: Boolean, default: false },
    isHidden: { type: Boolean, default: false },
    muteUntil: Date,
    lastReadMessageId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Message' 
    },
    unreadCount: { type: Number, default: 0, min: 0 }
  },
  
  // 标签备注
  remark: {
    nickname: String,
    tags: [{ 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Tag' 
    }],
    notes: {
      type: String,
      maxlength: 200
    }
  },
  
  // 名片交换记录
  cardExchange: {
    isExchanged: { type: Boolean, default: false },
    exchangedAt: Date,
    myCardVersion: { type: Number, default: 1 },
    friendCardVersion: { type: Number, default: 1 }
  },
  
  // 时间戳
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  acceptedAt: Date
});

// 复合索引
friendshipSchema.index({ userId: 1, friendId: 1 }, { unique: true });
friendshipSchema.index({ userId: 1, status: 1 });
friendshipSchema.index({ friendId: 1, status: 1 });
friendshipSchema.index({ userId: 1, 'chatSettings.isPinned': -1, updatedAt: -1 });

// 中间件：更新时间
friendshipSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  
  // 如果状态变为accepted，记录接受时间
  if (this.isModified('status') && this.status === 'accepted' && !this.acceptedAt) {
    this.acceptedAt = new Date();
  }
  
  next();
});

// 静态方法：检查好友关系
friendshipSchema.statics.checkFriendship = async function(userId, friendId) {
  return await this.findOne({
    $or: [
      { userId, friendId },
      { userId: friendId, friendId: userId }
    ]
  });
};

// 静态方法：获取好友列表
friendshipSchema.statics.getFriendsList = async function(userId, options = {}) {
  const { 
    status = 'accepted', 
    tag, 
    keyword,
    page = 1, 
    limit = 50,
    showHidden = false 
  } = options;

  const query = {
    $or: [
      { userId, status },
      { friendId: userId, status }
    ]
  };

  // 是否显示隐藏的会话
  if (!showHidden) {
    query['chatSettings.isHidden'] = { $ne: true };
  }

  let pipeline = [
    { $match: query },
    {
      $lookup: {
        from: 'users',
        localField: userId.toString() === '$userId' ? 'friendId' : 'userId',
        foreignField: '_id',
        as: 'friend'
      }
    },
    { $unwind: '$friend' },
    {
      $lookup: {
        from: 'conversations',
        let: { 
          userId: new mongoose.Types.ObjectId(userId),
          friendId: '$friend._id'
        },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$type', 'private'] },
                  {
                    $or: [
                      {
                        $and: [
                          { $eq: [{ $arrayElemAt: ['$participants.userId', 0] }, '$$userId'] },
                          { $eq: [{ $arrayElemAt: ['$participants.userId', 1] }, '$$friendId'] }
                        ]
                      },
                      {
                        $and: [
                          { $eq: [{ $arrayElemAt: ['$participants.userId', 0] }, '$$friendId'] },
                          { $eq: [{ $arrayElemAt: ['$participants.userId', 1] }, '$$userId'] }
                        ]
                      }
                    ]
                  }
                ]
              }
            }
          }
        ],
        as: 'conversation'
      }
    }
  ];

  // 标签筛选
  if (tag) {
    pipeline.push({
      $match: {
        'remark.tags': new mongoose.Types.ObjectId(tag)
      }
    });
  }

  // 关键词搜索
  if (keyword) {
    pipeline.push({
      $match: {
        $or: [
          { 'friend.profile.nickname': new RegExp(keyword, 'i') },
          { 'remark.nickname': new RegExp(keyword, 'i') }
        ]
      }
    });
  }

  // 排序：置顶 > 最后消息时间
  pipeline.push({
    $sort: {
      'chatSettings.isPinned': -1,
      'updatedAt': -1
    }
  });

  // 分页
  pipeline.push(
    { $skip: (page - 1) * limit },
    { $limit: limit }
  );

  const friendships = await this.aggregate(pipeline);
  
  // 获取总数
  const totalPipeline = pipeline.slice(0, -2); // 移除分页
  totalPipeline.push({ $count: 'total' });
  const totalResult = await this.aggregate(totalPipeline);
  const total = totalResult[0]?.total || 0;

  return {
    friendships,
    pagination: {
      page,
      limit,
      total,
      hasMore: total > page * limit
    }
  };
};

// 静态方法：更新未读消息数量
friendshipSchema.statics.updateUnreadCount = async function(userId, friendId, increment = 1) {
  return await this.findOneAndUpdate(
    {
      $or: [
        { userId, friendId },
        { userId: friendId, friendId: userId }
      ]
    },
    {
      $inc: { 'chatSettings.unreadCount': increment },
      updatedAt: new Date()
    },
    { new: true }
  );
};

// 静态方法：清零未读消息数量
friendshipSchema.statics.markAsRead = async function(userId, friendId, messageId) {
  return await this.findOneAndUpdate(
    {
      $or: [
        { userId, friendId },
        { userId: friendId, friendId: userId }
      ]
    },
    {
      'chatSettings.unreadCount': 0,
      'chatSettings.lastReadMessageId': messageId,
      updatedAt: new Date()
    },
    { new: true }
  );
};

module.exports = mongoose.model('Friendship', friendshipSchema);
