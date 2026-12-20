"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.topics = void 0;
const mongoose_1 = require("mongoose");
const topic_model_1 = __importDefault(require("../../models/topic.model"));
const songs_model_1 = __importDefault(require("../../models/songs.model"));
const singer_model_1 = __importDefault(require("../../models/singer.model"));
function featuredSongs() {
    return __awaiter(this, void 0, void 0, function* () {
        const songs = yield songs_model_1.default.find({ status: "active", deleted: false })
            .select("title slug avatar singerId")
            .sort({ listen: -1, _id: -1 })
            .limit(5)
            .lean();
        if (!songs.length)
            return [];
        const singerIds = songs.map(song => song.singerId).filter(mongoose_1.isObjectIdOrHexString);
        const singers = yield singer_model_1.default.find({ _id: { $in: singerIds }, status: "active", deleted: false })
            .select("fullName")
            .lean();
        const names = new Map(singers.map(singer => [String(singer._id), singer.fullName]));
        return songs.map(song => {
            var _a;
            return (Object.assign(Object.assign({}, song), { avatar: (_a = song.avatar) === null || _a === void 0 ? void 0 : _a.replace(/^http:\/\/res\.cloudinary\.com\//, "https://res.cloudinary.com/"), artist: names.get(song.singerId || "") }));
        });
    });
}
const topics = (_req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const [topics, songs] = yield Promise.all([
            topic_model_1.default.find({ deleted: false, status: "active" })
                .select("title slug avatar description")
                .lean(),
            featuredSongs()
        ]);
        res.render("client/pages/topics/index", { pageTitle: "Chủ đề âm nhạc", topics, songs });
    }
    catch (error) {
        next(error);
    }
});
exports.topics = topics;
