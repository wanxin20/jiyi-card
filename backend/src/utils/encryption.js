const crypto = require('crypto');

/**
 * 加密工具类
 */
class EncryptionUtil {
  constructor() {
    this.algorithm = 'aes-256-gcm';
    this.keyLength = 32; // 256 bits
    this.ivLength = 16;  // 128 bits
    this.tagLength = 16; // 128 bits
    this.saltLength = 32; // 256 bits
    
    // 从环境变量获取主密钥
    this.masterKey = process.env.ENCRYPTION_PASSWORD || 'default-encryption-key-change-in-production';
  }

  /**
   * 生成密钥
   * @param {string} password 密码
   * @param {Buffer} salt 盐值
   * @returns {Buffer} 密钥
   * @private
   */
  _deriveKey(password, salt) {
    return crypto.pbkdf2Sync(password, salt, 100000, this.keyLength, 'sha512');
  }

  /**
   * 加密数据
   * @param {string} text 要加密的文本
   * @param {string} password 密码（可选，使用主密钥）
   * @returns {string} 加密后的数据（Base64编码）
   */
  encrypt(text, password = null) {
    try {
      if (!text) {
        throw new Error('加密文本不能为空');
      }

      const pwd = password || this.masterKey;
      const salt = crypto.randomBytes(this.saltLength);
      const iv = crypto.randomBytes(this.ivLength);
      const key = this._deriveKey(pwd, salt);

      const cipher = crypto.createCipherGCM(this.algorithm, key, iv);
      
      let encrypted = cipher.update(text, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      const authTag = cipher.getAuthTag();

      // 组合所有组件：salt + iv + authTag + encrypted
      const combined = Buffer.concat([
        salt,
        iv,
        authTag,
        Buffer.from(encrypted, 'hex')
      ]);

      return combined.toString('base64');
    } catch (error) {
      throw new Error(`加密失败: ${error.message}`);
    }
  }

  /**
   * 解密数据
   * @param {string} encryptedData 加密的数据（Base64编码）
   * @param {string} password 密码（可选，使用主密钥）
   * @returns {string} 解密后的文本
   */
  decrypt(encryptedData, password = null) {
    try {
      if (!encryptedData) {
        throw new Error('加密数据不能为空');
      }

      const pwd = password || this.masterKey;
      const combined = Buffer.from(encryptedData, 'base64');

      // 分离组件
      const salt = combined.subarray(0, this.saltLength);
      const iv = combined.subarray(this.saltLength, this.saltLength + this.ivLength);
      const authTag = combined.subarray(
        this.saltLength + this.ivLength, 
        this.saltLength + this.ivLength + this.tagLength
      );
      const encrypted = combined.subarray(this.saltLength + this.ivLength + this.tagLength);

      const key = this._deriveKey(pwd, salt);

      const decipher = crypto.createDecipherGCM(this.algorithm, key, iv);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encrypted, null, 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      throw new Error(`解密失败: ${error.message}`);
    }
  }

  /**
   * 生成哈希值
   * @param {string} data 要哈希的数据
   * @param {string} algorithm 哈希算法（默认sha256）
   * @returns {string} 哈希值（十六进制）
   */
  hash(data, algorithm = 'sha256') {
    try {
      return crypto.createHash(algorithm).update(data, 'utf8').digest('hex');
    } catch (error) {
      throw new Error(`生成哈希失败: ${error.message}`);
    }
  }

  /**
   * 生成带盐的哈希值
   * @param {string} data 要哈希的数据
   * @param {string} salt 盐值（可选，自动生成）
   * @returns {Object} 包含哈希值和盐值的对象
   */
  hashWithSalt(data, salt = null) {
    try {
      const saltBuffer = salt ? Buffer.from(salt, 'hex') : crypto.randomBytes(16);
      const hash = crypto.pbkdf2Sync(data, saltBuffer, 100000, 32, 'sha512');
      
      return {
        hash: hash.toString('hex'),
        salt: saltBuffer.toString('hex')
      };
    } catch (error) {
      throw new Error(`生成带盐哈希失败: ${error.message}`);
    }
  }

  /**
   * 验证哈希值
   * @param {string} data 原始数据
   * @param {string} hash 要验证的哈希值
   * @param {string} salt 盐值
   * @returns {boolean} 验证结果
   */
  verifyHash(data, hash, salt) {
    try {
      const computed = this.hashWithSalt(data, salt);
      return computed.hash === hash;
    } catch (error) {
      return false;
    }
  }

  /**
   * 生成随机字符串
   * @param {number} length 长度
   * @param {string} charset 字符集
   * @returns {string} 随机字符串
   */
  generateRandomString(length = 32, charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') {
    let result = '';
    const bytes = crypto.randomBytes(length);
    
    for (let i = 0; i < length; i++) {
      result += charset[bytes[i] % charset.length];
    }
    
    return result;
  }

  /**
   * 生成UUID
   * @returns {string} UUID
   */
  generateUUID() {
    return crypto.randomUUID();
  }

  /**
   * 生成安全的随机数
   * @param {number} min 最小值
   * @param {number} max 最大值
   * @returns {number} 随机数
   */
  generateSecureRandom(min = 0, max = 1000000) {
    const range = max - min + 1;
    const bytes = crypto.randomBytes(4);
    const randomValue = bytes.readUInt32BE(0);
    
    return min + (randomValue % range);
  }

  /**
   * 加密身份证号（特殊处理）
   * @param {string} idNumber 身份证号
   * @returns {string} 加密后的身份证号
   */
  encryptIdNumber(idNumber) {
    if (!idNumber || idNumber.length !== 18) {
      throw new Error('身份证号格式不正确');
    }
    
    // 对身份证号进行额外的混淆处理
    const scrambled = idNumber.split('').reverse().join('');
    return this.encrypt(scrambled);
  }

  /**
   * 解密身份证号
   * @param {string} encryptedIdNumber 加密的身份证号
   * @returns {string} 身份证号
   */
  decryptIdNumber(encryptedIdNumber) {
    const scrambled = this.decrypt(encryptedIdNumber);
    return scrambled.split('').reverse().join('');
  }

  /**
   * 手机号脱敏
   * @param {string} phone 手机号
   * @returns {string} 脱敏后的手机号
   */
  maskPhone(phone) {
    if (!phone || phone.length !== 11) {
      return phone;
    }
    
    return phone.substring(0, 3) + '****' + phone.substring(7);
  }

  /**
   * 身份证号脱敏
   * @param {string} idNumber 身份证号
   * @returns {string} 脱敏后的身份证号
   */
  maskIdNumber(idNumber) {
    if (!idNumber || idNumber.length !== 18) {
      return idNumber;
    }
    
    return idNumber.substring(0, 6) + '********' + idNumber.substring(14);
  }

  /**
   * 邮箱脱敏
   * @param {string} email 邮箱
   * @returns {string} 脱敏后的邮箱
   */
  maskEmail(email) {
    if (!email || !email.includes('@')) {
      return email;
    }
    
    const [username, domain] = email.split('@');
    if (username.length <= 2) {
      return email;
    }
    
    const maskedUsername = username.substring(0, 2) + '*'.repeat(username.length - 2);
    return maskedUsername + '@' + domain;
  }

  /**
   * 检查加密强度
   * @returns {Object} 加密配置信息
   */
  getEncryptionInfo() {
    return {
      algorithm: this.algorithm,
      keyLength: this.keyLength * 8, // 转换为位
      ivLength: this.ivLength * 8,
      tagLength: this.tagLength * 8,
      isProductionKey: this.masterKey !== 'default-encryption-key-change-in-production'
    };
  }

  /**
   * 验证加密环境
   * @returns {boolean} 是否为生产环境安全配置
   */
  validateProductionSecurity() {
    const issues = [];
    
    if (this.masterKey === 'default-encryption-key-change-in-production') {
      issues.push('使用默认加密密钥，不安全');
    }
    
    if (this.masterKey.length < 32) {
      issues.push('加密密钥长度不足');
    }
    
    if (process.env.NODE_ENV === 'production' && issues.length > 0) {
      console.warn('生产环境加密安全问题:', issues);
      return false;
    }
    
    return true;
  }
}

// 创建单例实例
const encryptionUtil = new EncryptionUtil();

// 导出常用方法
module.exports = {
  encrypt: encryptionUtil.encrypt.bind(encryptionUtil),
  decrypt: encryptionUtil.decrypt.bind(encryptionUtil),
  hash: encryptionUtil.hash.bind(encryptionUtil),
  hashWithSalt: encryptionUtil.hashWithSalt.bind(encryptionUtil),
  verifyHash: encryptionUtil.verifyHash.bind(encryptionUtil),
  generateRandomString: encryptionUtil.generateRandomString.bind(encryptionUtil),
  generateUUID: encryptionUtil.generateUUID.bind(encryptionUtil),
  generateSecureRandom: encryptionUtil.generateSecureRandom.bind(encryptionUtil),
  encryptIdNumber: encryptionUtil.encryptIdNumber.bind(encryptionUtil),
  decryptIdNumber: encryptionUtil.decryptIdNumber.bind(encryptionUtil),
  maskPhone: encryptionUtil.maskPhone.bind(encryptionUtil),
  maskIdNumber: encryptionUtil.maskIdNumber.bind(encryptionUtil),
  maskEmail: encryptionUtil.maskEmail.bind(encryptionUtil),
  getEncryptionInfo: encryptionUtil.getEncryptionInfo.bind(encryptionUtil),
  validateProductionSecurity: encryptionUtil.validateProductionSecurity.bind(encryptionUtil),
  EncryptionUtil
};