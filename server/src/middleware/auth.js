import jwt from 'jsonwebtoken';

/**
 * JWT 认证中间件
 * 验证 Authorization: Bearer <token>，将 userId 挂到 req.userId
 */
export function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Authentication required' });
    }

    try {
        const payload = jwt.verify(authHeader.slice(7), process.env.JWT_SECRET);
        req.userId = payload.userId;
        req.username = payload.username;
        next();
    } catch {
        res.status(401).json({ error: 'Invalid or expired token' });
    }
}