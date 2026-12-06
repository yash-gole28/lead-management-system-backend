import { Schema, model } from 'mongoose';
const userSchema = new Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Demo users have no password. Real auth must set a hash, never plaintext.
    password: { type: String, select: false },
}, { timestamps: true, versionKey: false });
export const User = model('User', userSchema);
