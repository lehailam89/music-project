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
exports.remove = exports.change = exports.create = exports.clearRecent = exports.recordPlay = exports.playlist = exports.recent = exports.artist = exports.items = void 0;
const mongoose_1 = require("mongoose");
const library_1 = require("../../helpers/library");
const user_model_1 = __importDefault(require("../../models/user.model"));
const singer_model_1 = __importDefault(require("../../models/singer.model"));
const songs_model_1 = __importDefault(require("../../models/songs.model"));
function handle(action) {
    return (req, res, next) => {
        res.set("Cache-Control", "private, no-store");
        if (req.params.id && !(0, mongoose_1.isObjectIdOrHexString)(req.params.id)) {
            res.sendStatus(404);
            return;
        }
        action(req, res, res.locals.user).catch(next);
    };
}
exports.items = handle((_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    res.render("client/partials/library-items", { artists: yield (0, library_1.getArtists)() });
}));
exports.artist = handle((req, res, user) => __awaiter(void 0, void 0, void 0, function* () {
    const singer = yield singer_model_1.default.findOne(Object.assign(Object.assign({}, library_1.active), { _id: req.params.id })).select("fullName avatar").lean();
    if (!singer) {
        res.sendStatus(404);
        return;
    }
    const tracks = yield (0, library_1.getTracks)(user, { artist: String(singer._id) });
    res.render("client/pages/library/index", {
        pageTitle: singer.fullName, kind: "artist", portrait: (0, library_1.mediaUrl)(singer.avatar), tracks
    });
}));
exports.recent = handle((_req, res, user) => __awaiter(void 0, void 0, void 0, function* () {
    const tracks = yield (0, library_1.getTracks)(user, { ids: user.recentMusic.map(String) });
    res.render("client/pages/library/index", { pageTitle: "Nghe gần đây", kind: "recent", tracks });
}));
exports.playlist = handle((req, res, user) => __awaiter(void 0, void 0, void 0, function* () {
    const list = user.playlists.id(req.params.id);
    if (!list) {
        res.sendStatus(404);
        return;
    }
    const tracks = yield (0, library_1.getTracks)(user, { ids: list.songs.map(String) });
    res.render("client/pages/library/index", { pageTitle: list.name, kind: "playlist", list, tracks });
}));
exports.recordPlay = handle((req, res, user) => __awaiter(void 0, void 0, void 0, function* () {
    const song = yield songs_model_1.default.findOne(Object.assign(Object.assign({}, library_1.active), { _id: req.params.id })).select("_id").lean();
    if (!song) {
        res.sendStatus(404);
        return;
    }
    const remaining = { $filter: {
            input: { $ifNull: ["$recentMusic", []] }, as: "track", cond: { $ne: ["$$track", song._id] }
        } };
    yield user_model_1.default.updateOne(Object.assign(Object.assign({}, library_1.active), { _id: user._id }), [
        { $set: { recentMusic: { $slice: [{ $concatArrays: [[song._id], remaining] }, 30] } } }
    ], { timestamps: false });
    res.sendStatus(204);
}));
exports.clearRecent = handle((_req, res, user) => __awaiter(void 0, void 0, void 0, function* () {
    yield user_model_1.default.updateOne(Object.assign(Object.assign({}, library_1.active), { _id: user._id }), { $set: { recentMusic: [] } }, { timestamps: false });
    res.sendStatus(204);
}));
function playlistName(value) {
    return typeof value === "string" && value.trim().length <= 80 ? value.trim() : "";
}
exports.create = handle((req, res, user) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const name = playlistName((_a = req.body) === null || _a === void 0 ? void 0 : _a.name);
    if (!name) {
        res.sendStatus(400);
        return;
    }
    const songs = [];
    if (req.body.song) {
        if (!(0, mongoose_1.isObjectIdOrHexString)(req.body.song)) {
            res.sendStatus(400);
            return;
        }
        const song = yield songs_model_1.default.findOne(Object.assign(Object.assign({}, library_1.active), { _id: req.body.song })).select("_id").lean();
        if (!song) {
            res.sendStatus(404);
            return;
        }
        songs.push(song._id);
    }
    const list = { _id: new mongoose_1.Types.ObjectId(), name, songs, pinned: false };
    const result = yield user_model_1.default.updateOne(Object.assign(Object.assign({}, library_1.active), { _id: user._id }), { $push: { playlists: list } });
    if (!result.matchedCount) {
        res.sendStatus(404);
        return;
    }
    res.status(201).json({ id: list._id });
}));
exports.change = handle((req, res, user) => __awaiter(void 0, void 0, void 0, function* () {
    const list = user.playlists.id(req.params.id);
    if (!list) {
        res.sendStatus(404);
        return;
    }
    const { action, song, name } = req.body || {};
    let update;
    if (action === "rename" && playlistName(name)) {
        update = { $set: { "playlists.$.name": playlistName(name) } };
    }
    else if (action === "pin") {
        update = { $set: { "playlists.$.pinned": !list.pinned } };
    }
    else if ((action === "add" || action === "remove") && (0, mongoose_1.isObjectIdOrHexString)(song)) {
        if (action === "add" && !(yield songs_model_1.default.exists(Object.assign(Object.assign({}, library_1.active), { _id: song })))) {
            res.sendStatus(404);
            return;
        }
        const entry = { "playlists.$.songs": new mongoose_1.Types.ObjectId(song) };
        update = action === "add" ? { $addToSet: entry } : { $pull: entry };
    }
    else {
        res.sendStatus(400);
        return;
    }
    const result = yield user_model_1.default.updateOne(Object.assign(Object.assign({}, library_1.active), { _id: user._id, "playlists._id": list._id }), update);
    res.sendStatus(result.matchedCount ? 204 : 404);
}));
exports.remove = handle((req, res, user) => __awaiter(void 0, void 0, void 0, function* () {
    const list = user.playlists.id(req.params.id);
    if (!list) {
        res.sendStatus(404);
        return;
    }
    yield user_model_1.default.updateOne(Object.assign(Object.assign({}, library_1.active), { _id: user._id }), { $pull: { playlists: { _id: list._id } } });
    res.sendStatus(204);
}));
