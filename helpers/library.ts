import { isObjectIdOrHexString } from "mongoose";
import Song from "../models/songs.model";
import Singer from "../models/singer.model";
import User from "../models/user.model";

export type Listener = InstanceType<typeof User>;
export const active = { status: "active", deleted: false };
export const mediaUrl = (url?: string | null) =>
    (url || "").replace(/^http:\/\/res\.cloudinary\.com\//, "https://res.cloudinary.com/");

export async function getArtists() {
    // Use an actual release for artists whose portraits are missing or unreachable.
    const releases = await Song.aggregate<{ _id: string, cover: string, count: number }>([
        { $match: active },
        { $sort: { listen: -1, _id: -1 } },
        { $group: { _id: "$singerId", cover: { $first: "$avatar" }, count: { $sum: 1 } } }
    ]);
    const ids = releases.map(item => item._id).filter(isObjectIdOrHexString);
    const artists = await Singer.find({ ...active, _id: { $in: ids } }).select("avatar fullName").lean();
    const byId = new Map(artists.map(item => [String(item._id), item]));
    return releases.flatMap(item => {
        const artist = byId.get(String(item._id));
        return artist ? [{
            id: String(artist._id), name: artist.fullName || "Nghệ sĩ",
            photo: mediaUrl(artist.avatar), cover: mediaUrl(item.cover), count: item.count
        }] : [];
    }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "vi"));
}

export async function getTracks(user?: Listener, options: { ids?: string[], artist?: string, limit?: number } = {}) {
    const { ids, artist, limit } = options;
    if (ids && !ids.length) return [];
    const query = Song.find({
        ...active,
        ...(ids && { _id: { $in: ids } }),
        ...(artist && { singerId: artist })
    }).select("title slug avatar audio lyrics singerId").sort({ _id: -1 });
    if (limit) query.limit(limit);
    const songs = await query.lean();
    const singerIds = songs.map(song => song.singerId).filter(isObjectIdOrHexString);
    const singers = await Singer.find({ ...active, _id: { $in: singerIds } }).select("fullName").lean();
    const names = new Map(singers.map(item => [String(item._id), item.fullName]));
    const saved = new Set(user?.favoriteMusic.map(String));
    const positions = new Map(ids?.map((id, index) => [id, index]));
    if (ids) songs.sort((a, b) => positions.get(String(a._id))! - positions.get(String(b._id))!);
    return songs.map(song => ({
        id: String(song._id), title: song.title || "Chưa đặt tên", artist: names.get(song.singerId || "") || "Nghệ sĩ chưa cập nhật",
        artistId: names.has(song.singerId || "") ? song.singerId : undefined,
        audio: mediaUrl(song.audio), cover: mediaUrl(song.avatar), url: "/songs/detail/" + song.slug,
        hasLyrics: !!song.lyrics?.trim(), favorite: saved.has(String(song._id))
    }));
}
