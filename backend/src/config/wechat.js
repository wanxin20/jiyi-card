const axios = require('axios');
const logger = require('../utils/logger');

/**
 * 微信小程序配置
 */
const wechatConfig = {
  appId: process.env.WECHAT_APP_ID,
  appSecret: process.env.WECHAT_APP_SECRET,
  
  // 微信API地址
  apiUrls: {
    jscode2session: 'https://api.weixin.qq.com/sns/jscode2session',
    getAccessToken: 'https://api.weixin.qq.com/cgi-bin/token',
    getUserInfo: 'https://api.weixin.qq.com/cgi-bin/user/info'
  }
};

/**
 * 通过code获取微信用户信息
 * @param {string} code 微信登录临时凭证
 * @returns {Object} 用户信息
 */
async function getWechatUserInfo(code) {
  try {
    if (!wechatConfig.appId || !wechatConfig.appSecret) {
      throw new Error('微信小程序配置未设置');
    }

    if (!code) {
      throw new Error('微信登录code不能为空');
    }

    const response = await axios.get(wechatConfig.apiUrls.jscode2session, {
      params: {
        appid: wechatConfig.appId,
        secret: wechatConfig.appSecret,
        js_code: code,
        grant_type: 'authorization_code'
      },
      timeout: 10000
    });

    const data = response.data;

    if (data.errcode) {
      logger.error('微信API错误:', data);
      
      // 错误码映射
      const errorMessages = {
        40013: '无效的AppID',
        40029: '无效的code',
        45011: 'API调用太频繁',
        40226: 'code已被使用'
      };
      
      const message = errorMessages[data.errcode] || `微信API错误: ${data.errmsg}`;
      throw new Error(message);
    }

    if (!data.openid) {
      throw new Error('获取openid失败');
    }

    logger.info('微信用户信息获取成功:', { 
      openid: data.openid.substring(0, 8) + '...',
      sessionKey: data.session_key ? '已获取' : '未获取'
    });

    return {
      openId: data.openid,
      unionId: data.unionid,
      sessionKey: data.session_key
    };

  } catch (error) {
    logger.error('获取微信用户信息失败:', error);
    
    if (error.code === 'ECONNABORTED') {
      throw new Error('微信API请求超时');
    }
    
    if (error.response && error.response.status) {
      throw new Error(`微信API请求失败: HTTP ${error.response.status}`);
    }
    
    throw error;
  }
}

/**
 * 获取微信Access Token
 * @returns {string} Access Token
 */
async function getAccessToken() {
  try {
    if (!wechatConfig.appId || !wechatConfig.appSecret) {
      throw new Error('微信小程序配置未设置');
    }

    const response = await axios.get(wechatConfig.apiUrls.getAccessToken, {
      params: {
        grant_type: 'client_credential',
        appid: wechatConfig.appId,
        secret: wechatConfig.appSecret
      },
      timeout: 10000
    });

    const data = response.data;

    if (data.errcode) {
      throw new Error(`获取Access Token失败: ${data.errmsg}`);
    }

    logger.info('Access Token获取成功');

    return data.access_token;

  } catch (error) {
    logger.error('获取Access Token失败:', error);
    throw error;
  }
}

/**
 * 验证微信签名
 * @param {Object} params 参数
 * @returns {boolean} 验证结果
 */
function verifySignature(params) {
  const { signature, timestamp, nonce, echostr } = params;
  
  if (!signature || !timestamp || !nonce) {
    return false;
  }

  const token = process.env.WECHAT_TOKEN || 'jiyicard_token';
  const array = [token, timestamp, nonce].sort();
  const str = array.join('');
  
  const crypto = require('crypto');
  const hash = crypto.createHash('sha1').update(str).digest('hex');
  
  return hash === signature;
}

/**
 * 解密微信敏感数据
 * @param {string} sessionKey 会话密钥
 * @param {string} encryptedData 加密数据
 * @param {string} iv 初始向量
 * @returns {Object} 解密后的数据
 */
function decryptData(sessionKey, encryptedData, iv) {
  try {
    const crypto = require('crypto');
    const sessionKeyBuffer = Buffer.from(sessionKey, 'base64');
    const encryptedDataBuffer = Buffer.from(encryptedData, 'base64');
    const ivBuffer = Buffer.from(iv, 'base64');
    
    const decipher = crypto.createDecipheriv('aes-128-cbc', sessionKeyBuffer, ivBuffer);
    let decrypted = decipher.update(encryptedDataBuffer, null, 'utf8');
    decrypted += decipher.final('utf8');
    
    const decryptedData = JSON.parse(decrypted);
    
    // 验证水印
    if (decryptedData.watermark.appid !== wechatConfig.appId) {
      throw new Error('数据水印验证失败');
    }
    
    return decryptedData;
    
  } catch (error) {
    logger.error('解密微信数据失败:', error);
    throw new Error('解密失败');
  }
}

/**
 * 生成微信小程序二维码
 * @param {string} scene 场景值
 * @param {string} page 页面路径
 * @returns {Buffer} 二维码图片数据
 */
async function generateQRCode(scene, page = 'pages/index/index') {
  try {
    const accessToken = await getAccessToken();
    
    const response = await axios.post(
      `https://api.weixin.qq.com/wxa/getwxacodeunlimit?access_token=${accessToken}`,
      {
        scene,
        page,
        width: 430,
        auto_color: false,
        line_color: { r: 0, g: 0, b: 0 },
        is_hyaline: false
      },
      {
        responseType: 'arraybuffer',
        timeout: 15000
      }
    );

    const buffer = Buffer.from(response.data);
    
    // 检查是否返回错误信息
    if (buffer.toString().includes('errcode')) {
      const errorInfo = JSON.parse(buffer.toString());
      throw new Error(`生成二维码失败: ${errorInfo.errmsg}`);
    }

    logger.info('微信小程序二维码生成成功:', { scene, page });

    return buffer;

  } catch (error) {
    logger.error('生成微信小程序二维码失败:', error);
    throw error;
  }
}

/**
 * 发送模板消息
 * @param {string} openId 用户openId
 * @param {string} templateId 模板ID
 * @param {Object} data 模板数据
 * @returns {Object} 发送结果
 */
async function sendTemplateMessage(openId, templateId, data) {
  try {
    const accessToken = await getAccessToken();
    
    const response = await axios.post(
      `https://api.weixin.qq.com/cgi-bin/message/template/send?access_token=${accessToken}`,
      {
        touser: openId,
        template_id: templateId,
        data
      },
      { timeout: 10000 }
    );

    const result = response.data;

    if (result.errcode !== 0) {
      throw new Error(`发送模板消息失败: ${result.errmsg}`);
    }

    logger.info('模板消息发送成功:', { openId, templateId });

    return result;

  } catch (error) {
    logger.error('发送模板消息失败:', error);
    throw error;
  }
}

/**
 * 检查文本内容是否合规
 * @param {string} content 文本内容
 * @returns {Object} 检查结果
 */
async function checkContent(content) {
  try {
    const accessToken = await getAccessToken();
    
    const response = await axios.post(
      `https://api.weixin.qq.com/wxa/msg_sec_check?access_token=${accessToken}`,
      { content },
      { timeout: 10000 }
    );

    const result = response.data;

    if (result.errcode === 87014) {
      return {
        isValid: false,
        reason: '内容含有违法违规内容'
      };
    }

    if (result.errcode !== 0) {
      logger.warn('内容安全检查API异常:', result);
      // API异常时默认通过
      return { isValid: true };
    }

    return { isValid: true };

  } catch (error) {
    logger.error('内容安全检查失败:', error);
    // 检查失败时默认通过，避免影响正常功能
    return { isValid: true };
  }
}

/**
 * 验证配置是否完整
 * @returns {boolean} 配置是否完整
 */
function validateConfig() {
  const required = ['WECHAT_APP_ID', 'WECHAT_APP_SECRET'];
  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    logger.error('微信配置缺失:', missing);
    return false;
  }
  
  return true;
}

module.exports = {
  wechatConfig,
  getWechatUserInfo,
  getAccessToken,
  verifySignature,
  decryptData,
  generateQRCode,
  sendTemplateMessage,
  checkContent,
  validateConfig
};