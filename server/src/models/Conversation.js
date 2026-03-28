import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, default: '' },
}, { _id: false, timestamps: true });

const conversationSchema = new mongoose.Schema({
    title: { type: String, default: '新对话' },
    messages: [messageSchema],
}, { timestamps: true });

export default mongoose.model('Conversation', conversationSchema);