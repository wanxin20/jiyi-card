#!/usr/bin/env node

const mongoose = require('mongoose');
const User = require('../src/models/User');
const Tag = require('../src/models/Tag');
const Friendship = require('../src/models/Friendship');
const Conversation = require('../src/models/Conversation');
const Message = require('../src/models/Message');

const MONGODB_URI = 'mongodb://root:shc9vzcl@dbconn.sealosgzg.site:48663/?directConnection=true';
const EXISTING_USER_ID = '689f69affd36c8abd4884db3';

async function connectDB() {
  await mongoose.connect(MONGODB_URI);
  console.log('✅ 数据库连接成功');
}

async function createTags() {
  console.log('🏷️ 创建标签...');
  
  const tags = [
    { name: '摄影', category: 'interest', color: '#FF6B6B', icon: '📸' },
    { name: '旅行', category: 'interest', color: '#4ECDC4', icon: '✈️' },
    { name: '音乐', category: 'interest', color: '#45B7D1', icon: '🎵' },
    { name: '编程', category: 'skill', color: '#00D2D3', icon: '💻' },
    { name: '设计', category: 'skill', color: '#FF6B6B', icon: '🎨' },
    { name: '外向', category: 'personality', color: '#FF9FF3', icon: '🌟' },
    { name: '产品经理', category: 'occupation', color: '#FF6B6B', icon: '📊' },
    { name: '软件工程师', category: 'occupation', color: '#4ECDC4', icon: '⚙️' }
  ];

  const createdTags = [];
  for (const tagData of tags) {
    try {
      const existing = await Tag.findOne({ name: tagData.name });
      if (!existing) {
        const tag = await Tag.create({
          ...tagData,
          isSystem: true,
          usageCount: Math.floor(Math.random() * 10) + 1
        });
        createdTags.push(tag);
        console.log(`✅ 创建标签: ${tag.name}`);
      } else {
        createdTags.push(existing);
        console.log(`⚠️ 标签已存在: ${existing.name}`);
      }
    } catch (error) {
      console.error(`❌ 创建标签失败: ${tagData.name}`, error.message);
    }
  }
  
  return createdTags;
}

async function createUsers(tags) {
  console.log('👥 创建用户...');
  
  const users = [
    {
      openId: 'test_user_001',
      profile: {
        nickname: 'AI小助手',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
        gender: 'male',
        age: 25,
        location: { province: '北京市', city: '北京市' },
        bio: '热爱科技的AI助手，随时为您服务！'
      },
      tags: [
        { tagId: tags[3]?._id, name: '编程', color: '#00D2D3' },
        { tagId: tags[6]?._id, name: '产品经理', color: '#FF6B6B' }
      ]
    },
    {
      openId: 'test_user_002', 
      profile: {
        nickname: '设计小美',
        avatar: 'https://images.unsplash.com/photo-1494790108755-2616b612b786?w=150',
        gender: 'female',
        age: 23,
        location: { province: '上海市', city: '上海市' },
        bio: '热爱设计和美学的UI设计师'
      },
      tags: [
        { tagId: tags[4]?._id, name: '设计', color: '#FF6B6B' },
        { tagId: tags[0]?._id, name: '摄影', color: '#FF6B6B' }
      ]
    }
  ];

  const createdUsers = [];
  for (const userData of users) {
    try {
      const existing = await User.findOne({ 'profile.nickname': userData.profile.nickname });
      if (!existing) {
        const user = await User.create(userData);
        createdUsers.push(user);
        console.log(`✅ 创建用户: ${user.profile.nickname}`);
      } else {
        createdUsers.push(existing);
        console.log(`⚠️ 用户已存在: ${existing.profile.nickname}`);
      }
    } catch (error) {
      console.error(`❌ 创建用户失败: ${userData.profile.nickname}`, error.message);
    }
  }
  
  return createdUsers;
}

async function createFriendships(existingUserId, users) {
  console.log('🤝 创建好友关系...');
  
  for (const user of users) {
    try {
      const existing = await Friendship.findOne({
        $or: [
          { userId: existingUserId, friendId: user._id },
          { userId: user._id, friendId: existingUserId }
        ]
      });
      
      if (!existing) {
        await Friendship.create({
          userId: existingUserId,
          friendId: user._id,
          status: 'accepted',
          initiator: existingUserId,
          acceptedAt: new Date()
        });
        console.log(`✅ 创建好友关系: 现有用户 <-> ${user.profile.nickname}`);
      } else {
        console.log(`⚠️ 好友关系已存在: 现有用户 <-> ${user.profile.nickname}`);
      }
    } catch (error) {
      console.error(`❌ 创建好友关系失败: ${user.profile.nickname}`, error.message);
    }
  }
}

async function createConversations(existingUserId, users) {
  console.log('💬 创建对话...');
  
  for (const user of users) {
    try {
      // 检查是否已存在对话
      const existing = await Conversation.findOne({
        type: 'private',
        $and: [
          { 'participants.userId': existingUserId },
          { 'participants.userId': user._id }
        ]
      });
      
      if (!existing) {
        const conversation = await Conversation.create({
          type: 'private',
          participants: [
            { userId: existingUserId, role: 'member' },
            { userId: user._id, role: 'member' }
          ]
        });
        
        // 创建一些消息
        const messages = [
          { text: `你好！我是${user.profile.nickname}`, senderId: user._id },
          { text: '你好！很高兴认识你', senderId: existingUserId },
          { text: '我们可以多交流交流', senderId: user._id }
        ];
        
        let lastMessage = null;
        for (const [index, msgData] of messages.entries()) {
          const message = await Message.create({
            conversationId: conversation._id,
            senderId: msgData.senderId,
            content: { type: 'text', text: msgData.text },
            sentAt: new Date(Date.now() - (messages.length - index) * 60000)
          });
          lastMessage = message;
        }
        
        if (lastMessage) {
          await Conversation.updateLastMessage(conversation._id, lastMessage);
        }
        
        console.log(`✅ 创建对话: 与 ${user.profile.nickname}`);
      } else {
        console.log(`⚠️ 对话已存在: 与 ${user.profile.nickname}`);
      }
    } catch (error) {
      console.error(`❌ 创建对话失败: ${user.profile.nickname}`, error.message);
    }
  }
}

async function main() {
  try {
    console.log('🌱 开始创建测试数据...\n');
    
    await connectDB();
    
    // 检查现有用户
    const existingUser = await User.findById(EXISTING_USER_ID);
    if (!existingUser) {
      console.error('❌ 未找到指定用户');
      return;
    }
    console.log(`✅ 找到现有用户: ${existingUser.profile.nickname}\n`);
    
    const tags = await createTags();
    console.log('');
    
    const users = await createUsers(tags);
    console.log('');
    
    await createFriendships(EXISTING_USER_ID, users);
    console.log('');
    
    await createConversations(EXISTING_USER_ID, users);
    console.log('');
    
    console.log('🎉 测试数据创建完成！');
    
  } catch (error) {
    console.error('❌ 创建失败:', error.message);
  } finally {
    await mongoose.disconnect();
    console.log('✅ 数据库连接已关闭');
  }
}

main();
