import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import dotenv from 'dotenv';

// 加载环境变量
dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const JWT_ISSUER = 'stitch-backend';

// GitHub OAuth 配置
const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID || 'your-github-client-id';
const GITHUB_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET || 'your-github-client-secret';
const GITHUB_REDIRECT_URI = process.env.GITHUB_REDIRECT_URI || 'http://localhost:12347/api/auth/callback/github';

// QQ 邮箱 OAuth 配置
const QQMAIL_CLIENT_ID = process.env.QQMAIL_CLIENT_ID || 'your-qqmail-client-id';
const QQMAIL_CLIENT_SECRET = process.env.QQMAIL_CLIENT_SECRET || 'your-qqmail-client-secret';
const QQMAIL_REDIRECT_URI = process.env.QQMAIL_REDIRECT_URI || 'http://localhost:12347/api/auth/callback/qqmail';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .pbkdf2Sync(password, salt, 120000, 32, 'sha256')
    .toString('hex');
  // Format: pbkdf2$sha256$120000$<salt>$<hash>
  return `pbkdf2$sha256$120000$${salt}$${hash}`.replace('$$', '$').replace('$$', '$');
}

export function verifyPassword(password, stored) {
  // Accept both current format and any legacy variants that accidentally included empty segments.
  const parts = stored.split('$').filter((p) => p.length > 0);
  // pbkdf2, sha256, iterations, salt, hash
  if (parts.length !== 5) return false;
  const [scheme, algo, iterStr, salt, hashHex] = parts;
  if (scheme !== 'pbkdf2') return false;
  if (algo !== 'sha256') return false;
  const iterations = Number(iterStr);
  if (!Number.isFinite(iterations) || iterations <= 0) return false;
  const actual = crypto
    .pbkdf2Sync(password, salt, iterations, 32, 'sha256')
    .toString('hex');
  return crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(hashHex, 'hex'));
}

export function signToken(payload, { expiresIn = '7d' } = {}) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn, issuer: JWT_ISSUER });
}

export function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET, { issuer: JWT_ISSUER });
}

export function authMiddleware(db) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'UNAUTHENTICATED' });
    try {
      const decoded = verifyToken(token);
      const user = db
        .prepare('SELECT id, email, username, created_at FROM users WHERE id = ?')
        .get(decoded.sub);
      if (!user) return res.status(401).json({ error: 'UNAUTHENTICATED' });
      req.user = user;
      next();
    } catch {
      return res.status(401).json({ error: 'UNAUTHENTICATED' });
    }
  };
}

// 获取 OAuth 配置
export function getOAuthConfig() {
  return {
    providers: {
      github: {
        auth_url: `https://github.com/login/oauth/authorize?client_id=${GITHUB_CLIENT_ID}&redirect_uri=${encodeURIComponent(GITHUB_REDIRECT_URI)}&scope=user:email`
      },
      qqmail: {
        auth_url: `https://mail.qq.com/cgi-bin/loginpage?mailtype=1&client_id=${QQMAIL_CLIENT_ID}&response_type=code&scope=openid%20userinfo&redirect_uri=${encodeURIComponent(QQMAIL_REDIRECT_URI)}&state=oauth`
      }
    }
  };
}

// 处理 GitHub OAuth 回调
export async function handleGitHubCallback(code, db) {
  // 1. 交换 code 获取 access token
  const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({
      client_id: GITHUB_CLIENT_ID,
      client_secret: GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: GITHUB_REDIRECT_URI
    })
  });
  
  const tokenData = await tokenResponse.json();
  if (!tokenData.access_token) {
    throw new Error('Failed to get access token');
  }
  
  // 2. 使用 access token 获取用户信息
  const userResponse = await fetch('https://api.github.com/user', {
    headers: {
      'Authorization': `Bearer ${tokenData.access_token}`
    }
  });
  
  const githubUser = await userResponse.json();
  
  // 3. 检查用户是否已存在
  let user = db.prepare('SELECT id, email, username, created_at FROM users WHERE email = ?').get(githubUser.email);
  
  // 4. 如果用户不存在，创建新用户
  if (!user) {
    const now = new Date().toISOString();
    const userId = `usr_${crypto.randomBytes(10).toString('hex')}`;
    // 使用 GitHub 用户名作为用户名，邮箱作为邮箱
    db.prepare(
      'INSERT INTO users (id, email, username, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(
      userId,
      githubUser.email,
      githubUser.login,
      hashPassword(crypto.randomBytes(16).toString('hex')), // 生成随机密码
      now
    );
    
    user = {
      id: userId,
      email: githubUser.email,
      username: githubUser.login,
      created_at: now
    };
  }
  
  // 5. 生成 JWT token
  const token = signToken({ sub: user.id });
  
  return { token, user };
}

// 处理 QQ 邮箱 OAuth 回调
export async function handleQQMailCallback(code, db) {
  // 1. 交换 code 获取 access token
  const tokenResponse = await fetch('https://mail.qq.com/cgi-bin/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Accept': 'application/json'
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: QQMAIL_CLIENT_ID,
      client_secret: QQMAIL_CLIENT_SECRET,
      code,
      redirect_uri: QQMAIL_REDIRECT_URI
    })
  });
  
  const tokenData = await tokenResponse.json();
  if (!tokenData.access_token) {
    throw new Error('Failed to get access token from QQ Mail');
  }
  
  // 2. 使用 access token 获取用户信息
  const userResponse = await fetch('https://mail.qq.com/cgi-bin/userinfo', {
    headers: {
      'Authorization': `Bearer ${tokenData.access_token}`
    }
  });
  
  const qmailUser = await userResponse.json();
  
  // 3. 检查用户是否已存在
  let user = db.prepare('SELECT id, email, username, created_at FROM users WHERE email = ?').get(qmailUser.email);
  
  // 4. 如果用户不存在，创建新用户
  if (!user) {
    const now = new Date().toISOString();
    const userId = `usr_${crypto.randomBytes(10).toString('hex')}`;
    // 使用 QQ 邮箱用户名作为用户名，邮箱作为邮箱
    db.prepare(
      'INSERT INTO users (id, email, username, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(
      userId,
      qmailUser.email,
      qmailUser.name || qmailUser.email.split('@')[0],
      hashPassword(crypto.randomBytes(16).toString('hex')), // 生成随机密码
      now
    );
    
    user = {
      id: userId,
      email: qmailUser.email,
      username: qmailUser.name || qmailUser.email.split('@')[0],
      created_at: now
    };
  }
  
  // 5. 生成 JWT token
  const token = signToken({ sub: user.id });
  
  return { token, user };
}

