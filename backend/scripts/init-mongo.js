// MongoDB初始化脚本

// 切换到应用数据库
db = db.getSiblingDB('jiyicard');

// 创建应用用户
db.createUser({
  user: 'jiyicard_user',
  pwd: 'jiyicard_password_change_in_production',
  roles: [
    {
      role: 'readWrite',
      db: 'jiyicard'
    }
  ]
});

print('✅ 数据库用户创建成功');

// 创建必要的索引
db.users.createIndex({ "openId": 1 }, { unique: true });
db.users.createIndex({ "profile.nickname": 1 });
db.users.createIndex({ "tags.name": 1 });
db.users.createIndex({ "profile.location.city": 1 });
db.users.createIndex({ "lastActiveAt": -1 });

db.friendships.createIndex({ "userId": 1, "friendId": 1 }, { unique: true });
db.friendships.createIndex({ "userId": 1, "status": 1 });

db.conversations.createIndex({ "participants.userId": 1 });
db.conversations.createIndex({ "type": 1, "updatedAt": -1 });

db.messages.createIndex({ "conversationId": 1, "sentAt": -1 });
db.messages.createIndex({ "senderId": 1, "sentAt": -1 });

db.tags.createIndex({ "name": 1 }, { unique: true });
db.tags.createIndex({ "category": 1, "isActive": 1 });

db.notifications.createIndex({ "userId": 1, "status": 1, "createdAt": -1 });
db.notifications.createIndex({ "expiredAt": 1 }, { expireAfterSeconds: 0 });

print('✅ 数据库索引创建成功');

print('🎉 MongoDB初始化完成');
