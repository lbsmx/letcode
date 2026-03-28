import mongoose from 'mongoose';

const testCaseSchema = new mongoose.Schema({
    input: { type: mongoose.Schema.Types.Mixed, required: true },
    expected: { type: mongoose.Schema.Types.Mixed },
}, { _id: false });

const problemSchema = new mongoose.Schema({
    order: { type: Number, required: true, unique: true },
    title: { type: String, required: true },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], required: true },
    description: { type: String, required: true },
    template: { type: String, required: true },
    testCases: [testCaseSchema],
}, { timestamps: true });

export default mongoose.model('Problem', problemSchema);