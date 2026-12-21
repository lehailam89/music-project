import mongoose from "mongoose";
import { randomBytes } from "node:crypto";

const userSchema = new mongoose.Schema(
    {
        fullName: String,
        email: String,
        password: String,
        googleId: { type: String, unique: true, sparse: true },
        tokenUser: {
            type: String,
            default: () => randomBytes(32).toString("hex")
        },
        phone: String,
        avatar: String,
        status: {
            type: String,
            default: "active"
        },
        favoriteMusic: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: "Song"
        }],
        recentMusic: [{ type: mongoose.Schema.Types.ObjectId, ref: "Song" }],
        playlists: [{
            name: { type: String, required: true, trim: true, maxlength: 80 },
            pinned: { type: Boolean, default: false },
            songs: [{ type: mongoose.Schema.Types.ObjectId, ref: "Song" }]
        }],
        deleted: {
            type: Boolean,
            default: false
        },
        deletedAt: Date
    },
    {
        timestamps: true
    }
);

const User = mongoose.model('User', userSchema, "users");

export default User;
