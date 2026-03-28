import { Router } from 'express';
import CodeFile from '../models/CodeFile.js';

const router = Router();

/**
 * GET /api/code/:filename - 获取当前用户的代码文件内容
 */
router.get('/:filename', async (req, res) => {
    try {
        const file = await CodeFile.findOne({
            userId: req.userId,
            filename: req.params.filename,
        });
        if (!file) {
            return res.status(404).json({ error: 'File not found' });
        }
        res.json(file);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * PUT /api/code/:filename - 前端编辑器同步代码到服务端（按用户隔离）
 * 请求体: { content: string, language?: string }
 */
router.put('/:filename', async (req, res) => {
    try {
        const { content, language } = req.body;
        const file = await CodeFile.findOneAndUpdate(
            { userId: req.userId, filename: req.params.filename },
            { content, ...(language && { language }) },
            { upsert: true, new: true },
        );
        res.json(file);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;