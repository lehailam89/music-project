"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const node_crypto_1 = require("node:crypto");
const userSchema = new mongoose_1.default.Schema({
    fullName: String,
    email: String,
    password: String,
    googleId: { type: String, unique: true, sparse: true },
    tokenUser: {
        type: String,
        default: () => (0, node_crypto_1.randomBytes)(32).toString("hex")
    },
    phone: String,
    avatar: String,
    status: {
        type: String,
        default: "active"
    },
    favoriteMusic: [{
            type: mongoose_1.default.Schema.Types.ObjectId,
            ref: "Song"
        }],
    recentMusic: [{ type: mongoose_1.default.Schema.Types.ObjectId, ref: "Song" }],
    playlists: [{
            name: { type: String, required: true, trim: true, maxlength: 80 },
            pinned: { type: Boolean, default: false },
            songs: [{ type: mongoose_1.default.Schema.Types.ObjectId, ref: "Song" }]
        }],
    deleted: {
        type: Boolean,
        default: false
    },
    deletedAt: Date
}, {
    timestamps: true
});
const User = mongoose_1.default.model('User', userSchema, "users");
exports.default = User;
