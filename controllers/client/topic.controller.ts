import { Request, Response, NextFunction } from "express";
import { isObjectIdOrHexString } from "mongoose";
import Topic from "../../models/topic.model";
import Song from "../../models/songs.model";
import Singer from "../../models/singer.model";

async function featuredSongs() {
    const songs = await Song.find({ status: "active", deleted: false })
        .select("title slug avatar singerId")
        .sort({ listen: -1, _id: -1 })
        .limit(5)
        .lean();

    if (!songs.length) return [];
    const singerIds = songs.map(song => song.singerId).filter(isObjectIdOrHexString);
    const singers = await Singer.find({ _id: { $in: singerIds }, status: "active", deleted: false })
        .select("fullName")
        .lean();
    const names = new Map(singers.map(singer => [String(singer._id), singer.fullName]));
    return songs.map(song => ({
        ...song,
        avatar: song.avatar?.replace(/^http:\/\/res\.cloudinary\.com\//, "https://res.cloudinary.com/"),
        artist: names.get(song.singerId || "")
    }));
}

// GET /topics
export const topics = async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const [topics, songs] = await Promise.all([
            Topic.find({ deleted: false, status: "active" })
                .select("title slug avatar description")
                .lean(),
            featuredSongs()
        ]);
        res.render("client/pages/topics/index", { pageTitle: "Chủ đề âm nhạc", topics, songs });
    } catch (error) {
        next(error);
    }
};
