import { Router } from 'express';
import Conversation from '../models/Conversation.js';

const router = Router();

/**
 * POST /api/conversations - 创建新会话
 */
router.post('/', async (req, res) => {
    try {
        const { title } = req.body;
        const conversation = await Conversation.create({ title: title || '新对话' });
        res.json({ id: conversation._id, title: conversation.title });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/conversations - 获取会话列表
 */
router.get('/', async (req, res) => {
    try {
        const conversations = await Conversation.find()
            .select('title createdAt updatedAt')
            .sort({ updatedAt: -1 });
        res.json(conversations);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/conversations/:id - 获取单个会话（含消息历史）
 */
router.get('/:id', async (req, res) => {
    try {
        const conversation = await Conversation.findById(req.params.id);
        if (!conversation) {
            return res.status(404).json({ error: 'Conversation not found' });
        }
        res.json(conversation);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * DELETE /api/conversations/:id - 删除会话
 */
router.delete('/:id', async (req, res) => {
    try {
        await Conversation.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;