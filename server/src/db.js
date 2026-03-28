import mongoose from 'mongoose';
import chalk from 'chalk';

export async function connectDB() {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/gen-ai';
    await mongoose.connect(uri);
    console.log(chalk.green(`📦 MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`));
}