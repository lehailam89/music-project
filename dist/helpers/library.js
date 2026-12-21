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
exports.mediaUrl = exports.active = void 0;
exports.getArtists = getArtists;
exports.getTracks = getTracks;
const mongoose_1 = require("mongoose");
const songs_model_1 = __importDefault(require("../models/songs.model"));
const singer_model_1 = __importDefault(require("../models/singer.model"));
exports.active = { status: "active", deleted: false };
const mediaUrl = (url) => (url || "").replace(/^http:\/\/res\.cloudinary\.com\//, "https://res.cloudinary.com/");
exports.mediaUrl = mediaUrl;
function getArtists() {
    return __awaiter(this, void 0, void 0, function* () {
        const releases = yield songs_model_1.default.aggregate([
            { $match: exports.active },
            { $sort: { listen: -1, _id: -1 } },
            { $group: { _id: "$singerId", cover: { $first: "$avatar" }, count: { $sum: 1 } } }
        ]);
        const ids = releases.map(item => item._id).filter(mongoose_1.isObjectIdOrHexString);
        const artists = yield singer_model_1.default.find(Object.assign(Object.assign({}, exports.active), { _id: { $in: ids } })).select("avatar fullName").lean();
        const byId = new Map(artists.map(item => [String(item._id), item]));
        return releases.flatMap(item => {
            const artist = byId.get(String(item._id));
            return artist ? [{
                    id: String(artist._id), name: artist.fullName || "Nghệ sĩ",
                    photo: (0, exports.mediaUrl)(artist.avatar), cover: (0, exports.mediaUrl)(item.cover), count: item.count
                }] : [];
        }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "vi"));
    });
}
function getTracks(user_1) {
    return __awaiter(this, arguments, void 0, function* (user, options = {}) {
        const { ids, artist, limit } = options;
        if (ids && !ids.length)
            return [];
        const query = songs_model_1.default.find(Object.assign(Object.assign(Object.assign({}, exports.active), (ids && { _id: { $in: ids } })), (artist && { singerId: artist }))).select("title slug avatar audio lyrics singerId").sort({ _id: -1 });
        if (limit)
            query.limit(limit);
        const songs = yield query.lean();
        const singerIds = songs.map(song => song.singerId).filter(mongoose_1.isObjectIdOrHexString);
        const singers = yield singer_model_1.default.find(Object.assign(Object.assign({}, exports.active), { _id: { $in: singerIds } })).select("fullName").lean();
        const names = new Map(singers.map(item => [String(item._id), item.fullName]));
        const saved = new Set(user === null || user === void 0 ? void 0 : user.favoriteMusic.map(String));
        const positions = new Map(ids === null || ids === void 0 ? void 0 : ids.map((id, index) => [id, index]));
        if (ids)
            songs.sort((a, b) => positions.get(String(a._id)) - positions.get(String(b._id)));
        return songs.map(song => {
            var _a;
            return ({
                id: String(song._id), title: song.title || "Chưa đặt tên", artist: names.get(song.singerId || "") || "Nghệ sĩ chưa cập nhật",
                artistId: names.has(song.singerId || "") ? song.singerId : undefined,
                audio: (0, exports.mediaUrl)(song.audio), cover: (0, exports.mediaUrl)(song.avatar), url: "/songs/detail/" + song.slug,
                hasLyrics: !!((_a = song.lyrics) === null || _a === void 0 ? void 0 : _a.trim()), favorite: saved.has(String(song._id))
            });
        });
    });
}
