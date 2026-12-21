import { Request, Response, RequestHandler } from "express";
import { isObjectIdOrHexString, Types } from "mongoose";
import { active, getArtists, getTracks, Listener, mediaUrl } from "../../helpers/library";
import User from "../../models/user.model";
import Singer from "../../models/singer.model";
import Song from "../../models/songs.model";

function handle(action: (req: Request, res: Response, user: Listener) => Promise<void>): RequestHandler {
    return (req, res, next) => {
        res.set("Cache-Control", "private, no-store");
        if (req.params.id && !isObjectIdOrHexString(req.params.id)) {
            res.sendStatus(404);
            return;
        }
        action(req, res, res.locals.user).catch(next);
    };
}

export const items = handle(async (_req, res) => {
    res.render("client/partials/library-items", { artists: await getArtists() });
});

export const artist = handle(async (req, res, user) => {
    const singer = await Singer.findOne({ ...active, _id: req.params.id }).select("fullName avatar").lean();
    if (!singer) { res.sendStatus(404); return; }
    const tracks = await getTracks(user, { artist: String(singer._id) });
    res.render("client/pages/library/index", {
        pageTitle: singer.fullName, kind: "artist", portrait: mediaUrl(singer.avatar), tracks
    });
});

export const recent = handle(async (_req, res, user) => {
    const tracks = await getTracks(user, { ids: user.recentMusic.map(String) });
    res.render("client/pages/library/index", { pageTitle: "Nghe gần đây", kind: "recent", tracks });
});

export const playlist = handle(async (req, res, user) => {
    const list = user.playlists.id(req.params.id);
    if (!list) { res.sendStatus(404); return; }
    const tracks = await getTracks(user, { ids: list.songs.map(String) });
    res.render("client/pages/library/index", { pageTitle: list.name, kind: "playlist", list, tracks });
});

export const recordPlay = handle(async (req, res, user) => {
    const song = await Song.findOne({ ...active, _id: req.params.id }).select("_id").lean();
    if (!song) { res.sendStatus(404); return; }
    const remaining = { $filter: {
        input: { $ifNull: ["$recentMusic", []] }, as: "track", cond: { $ne: ["$$track", song._id] }
    }};
    await User.updateOne({ ...active, _id: user._id }, [
        { $set: { recentMusic: { $slice: [{ $concatArrays: [[song._id], remaining] }, 30] } } }
    ], { timestamps: false });
    res.sendStatus(204);
});

export const clearRecent = handle(async (_req, res, user) => {
    await User.updateOne({ ...active, _id: user._id }, { $set: { recentMusic: [] } }, { timestamps: false });
    res.sendStatus(204);
});

function playlistName(value: unknown) {
    return typeof value === "string" && value.trim().length <= 80 ? value.trim() : "";
}

export const create = handle(async (req, res, user) => {
    const name = playlistName(req.body?.name);
    if (!name) { res.sendStatus(400); return; }
    const songs: Types.ObjectId[] = [];
    if (req.body.song) {
        if (!isObjectIdOrHexString(req.body.song)) { res.sendStatus(400); return; }
        const song = await Song.findOne({ ...active, _id: req.body.song }).select("_id").lean();
        if (!song) { res.sendStatus(404); return; }
        songs.push(song._id);
    }
    const list = { _id: new Types.ObjectId(), name, songs, pinned: false };
    const result = await User.updateOne({ ...active, _id: user._id }, { $push: { playlists: list } });
    if (!result.matchedCount) { res.sendStatus(404); return; }
    res.status(201).json({ id: list._id });
});

export const change = handle(async (req, res, user) => {
    const list = user.playlists.id(req.params.id);
    if (!list) { res.sendStatus(404); return; }
    const { action, song, name } = req.body || {};
    let update;
    if (action === "rename" && playlistName(name)) {
        update = { $set: { "playlists.$.name": playlistName(name) } };
    } else if (action === "pin") {
        update = { $set: { "playlists.$.pinned": !list.pinned } };
    } else if ((action === "add" || action === "remove") && isObjectIdOrHexString(song)) {
        if (action === "add" && !await Song.exists({ ...active, _id: song })) { res.sendStatus(404); return; }
        const entry = { "playlists.$.songs": new Types.ObjectId(song) };
        update = action === "add" ? { $addToSet: entry } : { $pull: entry };
    } else {
        res.sendStatus(400);
        return;
    }
    const result = await User.updateOne({ ...active, _id: user._id, "playlists._id": list._id }, update);
    res.sendStatus(result.matchedCount ? 204 : 404);
});

export const remove = handle(async (req, res, user) => {
    const list = user.playlists.id(req.params.id);
    if (!list) { res.sendStatus(404); return; }
    await User.updateOne({ ...active, _id: user._id }, { $pull: { playlists: { _id: list._id } } });
    res.sendStatus(204);
});
