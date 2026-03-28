import { Router } from 'express';
import Problem from '../models/Problem.js';

const router = Router();

/**
 * GET /api/problems - 获取题目列表（不含完整描述）
 */
router.get('/', async (req, res) => {
    try {
        const problems = await Problem.find()
            .select('order title difficulty')
            .sort({ order: 1 });
        res.json(problems);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/problems/:id - 获取题目详情
 */
router.get('/:id', async (req, res) => {
    try {
        const problem = await Problem.findById(req.params.id);
        if (!problem) {
            return res.status(404).json({ error: 'Problem not found' });
        }
        res.json(problem);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;