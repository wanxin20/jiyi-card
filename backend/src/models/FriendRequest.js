const mongoose = require('mongoose');

const friendRequestSchema = new mongoose.Schema({
  fromUserId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  toUserId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  message: { 
    type: String, 
    maxlength: 100 
  },
  status: { 
    type: String, 
    enum: ['pending', 'accepted', 'rejected'], 
    default: 'pending' 
  },
  replyMessage: { 
    type: String, 
    maxlength: 100 
  },
  
  // 时间戳
  createdAt: { type: Date, default: Date.now },
  repliedAt: Date
});

// 索引
friendRequestSchema.index({ fromUserId: 1, toUserId: 1 });
friendRequestSchema.index({ toUserId: 1, status: 1 });
friendRequestSchema.index({ fromUserId: 1, status: 1 });
friendRequestSchema.index({ createdAt: -1 });

// 复合索引：防止重复请求
friendRequestSchema.index({
  fromUserId: 1,
  toUserId: 1,
  status: 1
}, { unique: true });

// 静态方法：获取用户的好友请求
friendRequestSchema.statics.getUserRequests = async function(userId, type = 'received', options = {}) {
  const { page = 1, limit = 20, status = 'pending' } = options;
  
  let query = { status };
  let populateField;

  if (type === 'sent') {
    query.fromUserId = userId;
    populateField = 'toUserId';
  } else {
    query.toUserId = userId;
    populateField = 'fromUserId';
  }

  const requests = await this.find(query)
    .populate(populateField, 'profile.nickname profile.avatar profile.bio tags')
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip((page - 1) * limit);

  const total = await this.countDocuments(query);

  return {
    requests,
    pagination: {
      page,
      limit,
      total,
      hasMore: total > page * limit
    }
  };
};

// 静态方法：检查是否存在待处理的请求
friendRequestSchema.statics.hasPendingRequest = async function(fromUserId, toUserId) {
  const request = await this.findOne({
    $or: [
      { fromUserId, toUserId, status: 'pending' },
      { fromUserId: toUserId, toUserId: fromUserId, status: 'pending' }
    ]
  });

  return !!request;
};

module.exports = mongoose.model('FriendRequest', friendRequestSchema);
