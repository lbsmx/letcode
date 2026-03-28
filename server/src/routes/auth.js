import { Router } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const router = Router();

const env = () => ({
    GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
    JWT_SECRET: process.env.JWT_SECRET,
    CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
});

/**
 * GET /api/auth/github
 * 重定向到 GitHub 授权页
 */
router.get('/github', (req, res) => {
    const { GITHUB_CLIENT_ID } = env();
    const params = new URLSearchParams({
        client_id: GITHUB_CLIENT_ID,
        scope: 'read:user user:email',
    });
    res.redirect(`https://github.com/login/oauth/authorize?${params}`);
});

/**
 * GET /api/auth/github/callback
 * GitHub 回调：用 code 换 access_token → 获取用户信息 → 签发 JWT → 重定向前端
 */
router.get('/github/callback', async (req, res) => {
    const { code } = req.query;
    const { GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, JWT_SECRET, CLIENT_URL } = env();
    if (!code) {
        return res.redirect(CLIENT_URL);
    }

    try {
        // 1. 用 code 换 access_token
        const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
            },
            body: JSON.stringify({
                client_id: GITHUB_CLIENT_ID,
                client_secret: GITHUB_CLIENT_SECRET,
                code,
            }),
        });
        const tokenData = await tokenRes.json();

        if (tokenData.error) {
            return res.redirect(CLIENT_URL);
        }

        // 2. 用 access_token 获取 GitHub 用户信息
        const userRes = await fetch('https://api.github.com/user', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        const githubUser = await userRes.json();

        // 3. 创建或更新用户
        const user = await User.findOneAndUpdate(
            { githubId: String(githubUser.id) },
            {
                username: githubUser.login,
                displayName: githubUser.name || githubUser.login,
                avatar: githubUser.avatar_url,
                email: githubUser.email || '',
            },
            { upsert: true, new: true },
        );

        // 4. 签发 JWT
        const token = jwt.sign(
            { userId: user._id, username: user.username },
            JWT_SECRET,
            { expiresIn: '7d' },
        );

        // 5. 重定向到前端，token 通过 URL 参数传递（前端会立即存储并清除 URL）
        res.redirect(`${CLIENT_URL}/auth/callback?token=${token}`);
    } catch (error) {
        console.error('GitHub OAuth error:', error);
        res.redirect(env().CLIENT_URL);
    }
});

/**
 * GET /api/auth/me
 * 获取当前登录用户信息（需要 Authorization header）
 */
router.get('/me', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No token provided' });
    }

    try {
        const payload = jwt.verify(authHeader.slice(7), env().JWT_SECRET);
        const user = await User.findById(payload.userId).select('-__v');
        if (!user) {
            return res.status(401).json({ error: 'User not found' });
        }
        res.json(user);
    } catch {
        res.status(401).json({ error: 'Invalid token' });
    }
});

export default router;