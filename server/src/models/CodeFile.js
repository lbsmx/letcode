import mongoose from 'mongoose';

const codeFileSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    filename: { type: String, required: true },
    content: { type: String, default: '' },
    language: { type: String, default: 'javascript' },
}, { timestamps: true });

// 同一用户下文件名唯一
codeFileSchema.index({ userId: 1, filename: 1 }, { unique: true });

export default mongoose.model('CodeFile', codeFileSchema);