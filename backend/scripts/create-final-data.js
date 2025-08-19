#!/usr/bin/env node

const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb://root:shc9vzcl@dbconn.sealosgzg.site:48663/?directConnection=true';
const EXISTING_USER_ID = '689f69affd36c8abd4884db3';

async function main() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✅ 数据库连接成功');
    
    const db = mongoose.connection.db;
    
    // 获取现有标签
    const existingTags = await db.collection('tags').find({}).toArray();
    console.log(`找到 ${existingTags.length} 个标签`);
    
    // 创建测试用户
    console.log('\n👥 创建用户...');
    const users = [
      {
        _id: new mongoose.Types.ObjectId(),
        openId: 'test_openid_001',
        profile: {
          nickname: '张工程师',
          avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
          gender: 'male',
          age: 28,
          location: { province: '北京市', city: '北京市' },
          bio: '全栈工程师，热爱技术分享和开源项目'
        },
        tags: [
          { tagId: existingTags.find(t => t.name === '编程')?._id, name: '编程', color: '#00D2D3' },
          { tagId: existingTags.find(t => t.name === '软件工程师')?._id, name: '软件工程师', color: '#4ECDC4' }
        ],
        verification: { isVerified: true, verifiedAt: new Date() },
        businessCard: {
          company: '字节跳动',
          position: '高级软件工程师',
          phone: '138****1001',
          email: 'zhang@bytedance.com'
        },
        privacy: { allowSearch: true, showLocation: true, showBusinessCard: true },
        aiSettings: { aiPersonality: 'friendly', autoReply: true, presetQuestions: [] },
        status: 'active',
        lastActiveAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        __v: 0
      },
      {
        _id: new mongoose.Types.ObjectId(),
        openId: 'test_openid_002',
        profile: {
          nickname: '李设计师',
          avatar: 'https://images.unsplash.com/photo-1494790108755-2616b612b786?w=150',
          gender: 'female',
          age: 25,
          location: { province: '上海市', city: '上海市' },
          bio: 'UI/UX设计师，追求极致的用户体验'
        },
        tags: [
          { tagId: existingTags.find(t => t.name === '设计')?._id, name: '设计', color: '#FF6B6B' },
          { tagId: existingTags.find(t => t.name === 'UI设计师')?._id, name: 'UI设计师', color: '#FF6B6B' }
        ],
        verification: { isVerified: false },
        businessCard: {
          company: '腾讯设计',
          position: 'UI设计师',
          phone: '139****2002',
          email: 'li@tencent.com'
        },
        privacy: { allowSearch: true, showLocation: true, showBusinessCard: true },
        aiSettings: { aiPersonality: 'creative', autoReply: true, presetQuestions: [] },
        status: 'active',
        lastActiveAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        __v: 0
      },
      {
        _id: new mongoose.Types.ObjectId(),
        openId: 'test_openid_003',
        profile: {
          nickname: '王产品',
          avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150',
          gender: 'male',
          age: 30,
          location: { province: '深圳市', city: '深圳市' },
          bio: '产品经理，专注于AI产品设计和用户增长'
        },
        tags: [
          { tagId: existingTags.find(t => t.name === '产品经理')?._id, name: '产品经理', color: '#FF6B6B' },
          { tagId: existingTags.find(t => t.name === '创业')?._id, name: '创业', color: '#4ECDC4' }
        ],
        verification: { isVerified: true, verifiedAt: new Date() },
        businessCard: {
          company: '华为技术',
          position: '高级产品经理',
          phone: '137****3003',
          email: 'wang@huawei.com'
        },
        privacy: { allowSearch: true, showLocation: true, showBusinessCard: true },
        aiSettings: { aiPersonality: 'professional', autoReply: true, presetQuestions: [] },
        status: 'active',
        lastActiveAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        __v: 0
      }
    ];
    
    const createdUsers = [];
    for (const user of users) {
      try {
        await db.collection('users').insertOne(user);
        createdUsers.push(user);
        console.log(`✅ 创建用户: ${user.profile.nickname}`);
      } catch (error) {
        console.error(`❌ 创建用户失败: ${user.profile.nickname}`, error.message);
      }
    }
    
    // 创建好友关系
    console.log('\n🤝 创建好友关系...');
    for (const user of createdUsers) {
      try {
        await db.collection('friendships').insertOne({
          _id: new mongoose.Types.ObjectId(),
          userId: new mongoose.Types.ObjectId(EXISTING_USER_ID),
          friendId: user._id,
          status: 'accepted',
          initiator: new mongoose.Types.ObjectId(EXISTING_USER_ID),
          chatSettings: {
            isPinned: Math.random() > 0.7, // 30%几率置顶
            isHidden: false,
            unreadCount: Math.floor(Math.random() * 5) // 0-4条未读消息
          },
          remark: {
            nickname: Math.random() > 0.5 ? `备注-${user.profile.nickname}` : null,
            tags: [],
            notes: Math.random() > 0.7 ? `这是${user.profile.nickname}的备注信息` : null
          },
          cardExchange: {
            isExchanged: Math.random() > 0.3, // 70%几率已交换名片
            exchangedAt: Math.random() > 0.3 ? new Date() : null
          },
          createdAt: new Date(),
          updatedAt: new Date(),
          acceptedAt: new Date(),
          __v: 0
        });
        console.log(`✅ 创建好友关系: 现有用户 <-> ${user.profile.nickname}`);
      } catch (error) {
        console.error(`❌ 创建好友关系失败: ${user.profile.nickname}`, error.message);
      }
    }
    
    // 创建对话和消息
    console.log('\n💬 创建对话和消息...');
    for (const [index, user] of createdUsers.entries()) {
      try {
        const conversationId = new mongoose.Types.ObjectId();
        
        // 创建对话
        await db.collection('conversations').insertOne({
          _id: conversationId,
          type: 'private',
          participants: [
            { 
              userId: new mongoose.Types.ObjectId(EXISTING_USER_ID), 
              role: 'member', 
              joinedAt: new Date(), 
              isActive: true 
            },
            { 
              userId: user._id, 
              role: 'member', 
              joinedAt: new Date(), 
              isActive: true 
            }
          ],
          settings: { 
            isArchived: false, 
            isPinned: Math.random() > 0.8 // 20%几率置顶
          },
          createdAt: new Date(),
          updatedAt: new Date(),
          __v: 0
        });
        
        // 创建消息
        const messageTemplates = [
          [
            { text: `你好！我是${user.profile.nickname}，很高兴认识你！`, senderId: user._id },
            { text: '你好！我也很高兴认识你，欢迎加入我们！', senderId: new mongoose.Types.ObjectId(EXISTING_USER_ID) },
            { text: `看到你的工作很有趣，我是${user.businessCard.position}`, senderId: user._id },
            { text: '哇，我们的工作领域很相关呢，有机会多交流！', senderId: new mongoose.Types.ObjectId(EXISTING_USER_ID) }
          ],
          [
            { text: `Hi！我是${user.profile.nickname}`, senderId: user._id },
            { text: '嗨！很高兴认识你！', senderId: new mongoose.Types.ObjectId(EXISTING_USER_ID) },
            { text: '有什么可以帮助你的吗？', senderId: new mongoose.Types.ObjectId(EXISTING_USER_ID) },
            { text: '暂时没有，就是想认识一下新朋友', senderId: user._id },
            { text: '好的，期待和你的进一步交流！', senderId: new mongoose.Types.ObjectId(EXISTING_USER_ID) }
          ],
          [
            { text: `你好，我是${user.profile.nickname}`, senderId: user._id },
            { text: '你好！', senderId: new mongoose.Types.ObjectId(EXISTING_USER_ID) },
            { text: '看到你的标签，我们有共同的兴趣爱好', senderId: new mongoose.Types.ObjectId(EXISTING_USER_ID) },
            { text: '是的！有时间可以一起交流', senderId: user._id }
          ]
        ];
        
        const messages = messageTemplates[index % messageTemplates.length];
        let lastMessage = null;
        
        for (const [msgIndex, msgData] of messages.entries()) {
          const messageId = new mongoose.Types.ObjectId();
          const sentAt = new Date(Date.now() - (messages.length - msgIndex) * 2 * 60000); // 每条消息间隔2分钟
          
          const message = {
            _id: messageId,
            conversationId: conversationId,
            senderId: msgData.senderId,
            senderType: 'user',
            content: {
              type: 'text',
              text: msgData.text
            },
            status: 'sent',
            readStatus: Math.random() > 0.3 ? [{
              userId: msgData.senderId.toString() === EXISTING_USER_ID ? user._id : new mongoose.Types.ObjectId(EXISTING_USER_ID),
              readAt: new Date()
            }] : [],
            sentAt: sentAt,
            isDeleted: false,
            __v: 0
          };
          
          await db.collection('messages').insertOne(message);
          lastMessage = message;
        }
        
        // 有30%几率发送名片
        if (Math.random() > 0.7 && lastMessage) {
          const cardMessageId = new mongoose.Types.ObjectId();
          const cardMessage = {
            _id: cardMessageId,
            conversationId: conversationId,
            senderId: new mongoose.Types.ObjectId(EXISTING_USER_ID),
            senderType: 'user',
            content: {
              type: 'business_card',
              businessCard: {
                userId: user._id,
                snapshot: {
                  profile: user.profile,
                  businessCard: user.businessCard,
                  isVerified: user.verification.isVerified
                }
              }
            },
            status: 'sent',
            readStatus: [],
            sentAt: new Date(),
            isDeleted: false,
            __v: 0
          };
          
          await db.collection('messages').insertOne(cardMessage);
          lastMessage = cardMessage;
        }
        
        // 更新对话的最后一条消息
        if (lastMessage) {
          await db.collection('conversations').updateOne(
            { _id: conversationId },
            {
              $set: {
                lastMessage: {
                  messageId: lastMessage._id,
                  content: lastMessage.content.text || '[名片]',
                  type: lastMessage.content.type,
                  senderId: lastMessage.senderId,
                  sentAt: lastMessage.sentAt
                },
                updatedAt: new Date()
              }
            }
          );
        }
        
        console.log(`✅ 创建对话和消息: 与 ${user.profile.nickname}`);
        
      } catch (error) {
        console.error(`❌ 创建对话失败: ${user.profile.nickname}`, error.message);
      }
    }
    
    console.log('\n🎉 测试数据创建完成！');
    console.log(`📊 统计信息:`);
    console.log(`   - 新增用户: ${createdUsers.length} 个`);
    console.log(`   - 新增好友关系: ${createdUsers.length} 个`);
    console.log(`   - 新增对话: ${createdUsers.length} 个`);
    
    // 显示所有用户
    const allUsers = await db.collection('users').find({}).toArray();
    console.log(`\n👥 所有用户列表:`);
    allUsers.forEach(user => {
      console.log(`   - ${user.profile?.nickname} (ID: ${user._id})`);
    });
    
  } catch (error) {
    console.error('❌ 执行失败:', error.message);
  } finally {
    await mongoose.disconnect();
    console.log('\n✅ 数据库连接已关闭');
  }
}

main();
