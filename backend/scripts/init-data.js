 const mongoose = require('mongoose');
const Tag = require('../src/models/Tag');
const logger = require('../src/utils/logger');

require('dotenv').config();

/**
 * 初始化系统数据
 */
async function initializeData() {
  try {
    // 连接数据库
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ 数据库连接成功');

    // 创建系统标签
    await createSystemTags();

    console.log('🎉 数据初始化完成');
    process.exit(0);

  } catch (error) {
    console.error('❌ 数据初始化失败:', error);
    process.exit(1);
  }
}

/**
 * 创建系统标签
 */
async function createSystemTags() {
  const systemTags = [
    // 兴趣爱好类
    { name: '游戏', category: 'interest', color: '#FF6B6B', icon: '🎮', description: '喜欢玩各种游戏' },
    { name: '音乐', category: 'interest', color: '#4ECDC4', icon: '🎵', description: '热爱音乐' },
    { name: '电影', category: 'interest', color: '#45B7D1', icon: '🎬', description: '电影爱好者' },
    { name: '阅读', category: 'interest', color: '#96CEB4', icon: '📚', description: '喜欢读书' },
    { name: '旅行', category: 'interest', color: '#FFEAA7', icon: '✈️', description: '热爱旅行' },
    { name: '摄影', category: 'interest', color: '#DDA0DD', icon: '📷', description: '摄影爱好者' },
    { name: '运动', category: 'interest', color: '#98D8C8', icon: '⚽', description: '热爱运动' },
    { name: '美食', category: 'interest', color: '#F7DC6F', icon: '🍕', description: '美食爱好者' },
    { name: '宠物', category: 'interest', color: '#FAD5A5', icon: '🐕', description: '宠物爱好者' },
    { name: '动漫', category: 'interest', color: '#FF9FF3', icon: '🦄', description: '动漫爱好者' },

    // 技能类
    { name: '编程', category: 'skill', color: '#74B9FF', icon: '💻', description: '编程技能' },
    { name: '设计', category: 'skill', color: '#A29BFE', icon: '🎨', description: '设计能力' },
    { name: '写作', category: 'skill', color: '#FD79A8', icon: '✍️', description: '写作能力' },
    { name: '演讲', category: 'skill', color: '#FDCB6E', icon: '🎤', description: '演讲技能' },
    { name: '外语', category: 'skill', color: '#6C5CE7', icon: '🗣️', description: '外语能力' },
    { name: '乐器', category: 'skill', color: '#A8E6CF', icon: '🎹', description: '乐器演奏' },
    { name: '绘画', category: 'skill', color: '#FFB3BA', icon: '🖌️', description: '绘画技能' },
    { name: '摄像', category: 'skill', color: '#BFEFFF', icon: '🎥', description: '摄像技能' },

    // 性格类
    { name: '开朗', category: 'personality', color: '#FF7675', icon: '😊', description: '性格开朗' },
    { name: '内向', category: 'personality', color: '#74B9FF', icon: '🤔', description: '性格内向' },
    { name: '幽默', category: 'personality', color: '#00B894', icon: '😄', description: '幽默风趣' },
    { name: '温柔', category: 'personality', color: '#FD79A8', icon: '🌸', description: '温柔体贴' },
    { name: '随和', category: 'personality', color: '#FDCB6E', icon: '😌', description: '随和好相处' },
    { name: '认真', category: 'personality', color: '#6C5CE7', icon: '🧐', description: '做事认真' },
    { name: '乐观', category: 'personality', color: '#FFD93D', icon: '☀️', description: '积极乐观' },
    { name: '细心', category: 'personality', color: '#A8E6CF', icon: '🔍', description: '做事细心' },

    // 职业类
    { name: 'IT', category: 'occupation', color: '#0984E3', icon: '💻', description: 'IT行业' },
    { name: '设计师', category: 'occupation', color: '#E17055', icon: '🎨', description: '设计师' },
    { name: '教师', category: 'occupation', color: '#00B894', icon: '👨‍🏫', description: '教育工作者' },
    { name: '医生', category: 'occupation', color: '#00CEC9', icon: '👩‍⚕️', description: '医疗工作者' },
    { name: '学生', category: 'occupation', color: '#6C5CE7', icon: '🎓', description: '在校学生' },
    { name: '创业', category: 'occupation', color: '#FD79A8', icon: '🚀', description: '创业者' },
    { name: '销售', category: 'occupation', color: '#FDCB6E', icon: '💼', description: '销售工作' },
    { name: '金融', category: 'occupation', color: '#E84393', icon: '💰', description: '金融行业' },

    // 地区类
    { name: '北京', category: 'location', color: '#FF6B6B', icon: '🏛️', description: '北京地区' },
    { name: '上海', category: 'location', color: '#4ECDC4', icon: '🏙️', description: '上海地区' },
    { name: '广州', category: 'location', color: '#45B7D1', icon: '🌺', description: '广州地区' },
    { name: '深圳', category: 'location', color: '#96CEB4', icon: '🏢', description: '深圳地区' },
    { name: '杭州', category: 'location', color: '#FFEAA7', icon: '🏞️', description: '杭州地区' },
    { name: '成都', category: 'location', color: '#DDA0DD', icon: '🐼', description: '成都地区' },
    { name: '西安', category: 'location', color: '#F7DC6F', icon: '🏯', description: '西安地区' },
    { name: '武汉', category: 'location', color: '#98D8C8', icon: '🌉', description: '武汉地区' }
  ];

  console.log('📦 开始创建系统标签...');

  let createdCount = 0;
  let existingCount = 0;

  for (const tagData of systemTags) {
    try {
      const existingTag = await Tag.findOne({ name: tagData.name });
      
      if (existingTag) {
        existingCount++;
        continue;
      }

      const tag = new Tag({
        ...tagData,
        isSystem: true,
        isActive: true,
        usageCount: 0
      });

      await tag.save();
      createdCount++;

    } catch (error) {
      console.error(`❌ 创建标签 "${tagData.name}" 失败:`, error.message);
    }
  }

  console.log(`✅ 系统标签创建完成: 新建 ${createdCount} 个，已存在 ${existingCount} 个`);
}

// 运行初始化
if (require.main === module) {
  initializeData();
}

module.exports = { initializeData };
