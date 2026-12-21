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
exports.listen = exports.favorite = exports.like = exports.detail = exports.list = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const topic_model_1 = __importDefault(require("../../models/topic.model"));
const songs_model_1 = __importDefault(require("../../models/songs.model"));
const singer_model_1 = __importDefault(require("../../models/singer.model"));
const user_model_1 = __importDefault(require("../../models/user.model"));
const list = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const topic = yield topic_model_1.default.findOne({
        slug: req.params.slugTopic,
        status: "active",
        deleted: false
    });
    if (!topic) {
        res.status(404).send('Topic not found');
        return;
    }
    const page = parseInt(req.query.page) || 1;
    const limit = 6;
    const skip = (page - 1) * limit;
    const totalSongs = yield songs_model_1.default.countDocuments({
        topicId: topic._id,
        status: "active",
        deleted: false
    });
    const totalPages = Math.ceil(totalSongs / limit);
    const songs = yield songs_model_1.default.find({
        topicId: topic._id,
        status: "active",
        deleted: false
    })
        .select("avatar title slug singerId like").skip(skip)
        .limit(limit)
        .lean();
    for (const song of songs) {
        const infoSinger = yield singer_model_1.default.findOne({
            _id: song.singerId,
            status: "active",
            deleted: false
        });
        song.infoSinger = infoSinger;
    }
    res.render('client/pages/songs/list', {
        pageTitle: "Danh sách bài hát",
        songs: songs,
        currentPage: page,
        totalPages: totalPages
    });
});
exports.list = list;
const mediaUrl = (url) => (url || "").replace(/^http:\/\/res\.cloudinary\.com\//, "https://res.cloudinary.com/");
function plainText(value = "") {
    return value.replace(/<br\s*\/?>|<\/(?:div|p)>/gi, "\n")
        .replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();
}
const detail = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    try {
        const active = { status: "active", deleted: false };
        const song = yield songs_model_1.default.findOne(Object.assign(Object.assign({}, active), { slug: req.params.slugSong })).lean();
        if (!song) {
            res.status(404).send("Không tìm thấy bài hát.");
            return;
        }
        const [topic, related] = yield Promise.all([
            mongoose_1.default.isObjectIdOrHexString(song.topicId)
                ? topic_model_1.default.findOne(Object.assign(Object.assign({}, active), { _id: song.topicId })).select("title slug").lean()
                : null,
            songs_model_1.default.find(Object.assign(Object.assign({}, active), { _id: { $ne: song._id }, audio: { $type: "string", $ne: "" } }))
                .select("title avatar audio slug singerId topicId lyrics")
                .sort({ listen: -1, _id: -1 }).limit(8).lean()
        ]);
        related.sort((a, b) => Number(b.topicId === song.topicId) - Number(a.topicId === song.topicId));
        const songs = [song, ...related];
        const ids = songs.map(item => item.singerId).filter(mongoose_1.default.isObjectIdOrHexString);
        const singers = yield singer_model_1.default.find(Object.assign(Object.assign({}, active), { _id: { $in: ids } })).select("fullName avatar").lean();
        const byId = new Map(singers.map(item => [String(item._id), item]));
        const favorites = new Set(((_b = (_a = res.locals.user) === null || _a === void 0 ? void 0 : _a.favoriteMusic) === null || _b === void 0 ? void 0 : _b.map(String)) || []);
        const tracks = songs.map(item => {
            var _a, _b;
            return ({
                id: String(item._id),
                title: item.title,
                url: "/songs/detail/" + item.slug,
                artist: ((_a = byId.get(String(item.singerId))) === null || _a === void 0 ? void 0 : _a.fullName) || "Nghệ sĩ chưa cập nhật",
                cover: mediaUrl(item.avatar),
                audio: mediaUrl(item.audio),
                hasLyrics: !!((_b = item.lyrics) === null || _b === void 0 ? void 0 : _b.trim()),
                favorite: favorites.has(String(item._id))
            });
        });
        const lyrics = plainText(song.lyrics || "").split(/\r?\n/).map(line => {
            const stamp = line.match(/^\[(\d+):(\d+(?:\.\d+)?)\]/);
            return {
                time: stamp ? Number(stamp[1]) * 60 + Number(stamp[2]) : null,
                text: line.replace(/^(?:\[[^\]]+\])+\s*/, "").trim()
            };
        }).filter(line => line.text);
        res.render("client/pages/songs/detail", {
            pageTitle: tracks[0].title + " • " + tracks[0].artist,
            tracks, topic, lyrics,
            artistPhoto: mediaUrl((_c = byId.get(String(song.singerId))) === null || _c === void 0 ? void 0 : _c.avatar),
            description: plainText(song.description || ""),
            listens: song.listen || 0,
            likes: song.like || 0
        });
    }
    catch (error) {
        next(error);
    }
});
exports.detail = detail;
const like = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const idSong = req.params.idSong;
    const typeLike = req.params.typeLike;
    const song = yield songs_model_1.default.findOne({
        _id: idSong,
        status: "active",
        deleted: false
    });
    if (!song || song.like === null || song.like === undefined) {
        res.status(404).send('Song not found or like count is invalid');
        return;
    }
    const newLike = typeLike == "like" ? song.like + 1 : song.like - 1;
    yield songs_model_1.default.updateOne({
        _id: idSong,
    }, {
        like: newLike
    });
    res.json({
        code: 200,
        message: "Thành công!!",
        like: newLike
    });
});
exports.like = like;
const favorite = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const idSong = req.params.idSong;
    const typeFavorite = req.params.typeFavorite;
    if (!res.locals.user) {
        res.sendStatus(401);
        return;
    }
    const user = yield user_model_1.default.findOne({ _id: res.locals.user._id, deleted: false, status: "active" });
    if (!user) {
        res.status(401).send('User not found');
        return;
    }
    const song = yield songs_model_1.default.findOne({ _id: idSong });
    if (!song) {
        res.status(404).send('Song not found');
        return;
    }
    const songObjectId = new mongoose_1.default.Types.ObjectId(idSong);
    const userObjectId = new mongoose_1.default.Types.ObjectId(user._id);
    switch (typeFavorite) {
        case "favorite":
            if (!user.favoriteMusic.includes(songObjectId)) {
                user.favoriteMusic.push(songObjectId);
                song.likedBy.push(userObjectId);
            }
            break;
        case "unfavorite":
            user.favoriteMusic = user.favoriteMusic.filter((songId) => songId.toString() !== idSong);
            song.likedBy = song.likedBy.filter((userId) => userId.toString() !== user._id.toString());
            break;
        default:
            break;
    }
    yield user.save();
    yield song.save();
    res.json({
        code: 200,
        message: "Thành công!"
    });
});
exports.favorite = favorite;
const listen = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const idSong = req.params.idSong;
    const song = yield songs_model_1.default.findOne({
        _id: idSong
    });
    const listen = ((_a = song === null || song === void 0 ? void 0 : song.listen) !== null && _a !== void 0 ? _a : 0) + 1;
    yield songs_model_1.default.updateOne({
        _id: idSong
    }, {
        listen: listen
    });
    const songNew = yield songs_model_1.default.findOne({
        _id: idSong
    });
    if (!songNew) {
        res.status(404).send('Song not found');
        return;
    }
    res.json({
        code: 200,
        message: "Thành công!",
        listen: songNew.listen
    });
});
exports.listen = listen;
