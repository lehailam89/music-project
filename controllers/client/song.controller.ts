import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import Topic from '../../models/topic.model';
import Song from '../../models/songs.model';
import Singer from '../../models/singer.model';
import User from '../../models/user.model'; // Import model User

//[GET] /songs/:slugTopic
export const list = async (req: Request, res: Response): Promise<void> => {
    const topic = await Topic.findOne({
        slug: req.params.slugTopic,
        status: "active",
        deleted: false
    });

    if (!topic) {
        res.status(404).send('Topic not found');
        return;
    }
    
    const page = parseInt(req.query.page as string) || 1;
    const limit = 6; // Số bài hát trên mỗi trang
    const skip = (page - 1) * limit;

    const totalSongs = await Song.countDocuments({
        topicId: topic._id,
        status: "active",
        deleted: false
    });
    
    const totalPages = Math.ceil(totalSongs / limit);

    const songs = await Song.find({
        topicId: topic._id,
        status: "active",
        deleted: false
    })
    .select("avatar title slug singerId like").skip(skip)
    .limit(limit)
    .lean();

    for(const song of songs){
        const infoSinger = await Singer.findOne({
            _id: song.singerId,
            status: "active",
            deleted: false
        });

        (song as any).infoSinger = infoSinger; 
    }

    res.render('client/pages/songs/list', {
        pageTitle: "Danh sách bài hát",
        songs: songs, // Thêm biến songs vào render
        currentPage: page,
        totalPages: totalPages
    });
}

const mediaUrl = (url?: string | null) =>
    (url || "").replace(/^http:\/\/res\.cloudinary\.com\//, "https://res.cloudinary.com/");

function plainText(value = "") {
    return value.replace(/<br\s*\/?>|<\/(?:div|p)>/gi, "\n")
        .replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();
}

// [GET] /songs/detail/:slugSong
export const detail = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const active = { status: "active", deleted: false };
        const song = await Song.findOne({ ...active, slug: req.params.slugSong }).lean();
        if (!song) {
            res.status(404).send("Không tìm thấy bài hát.");
            return;
        }
        const [topic, related] = await Promise.all([
            mongoose.isObjectIdOrHexString(song.topicId)
                ? Topic.findOne({ ...active, _id: song.topicId }).select("title slug").lean()
                : null,
            Song.find({ ...active, _id: { $ne: song._id }, audio: { $type: "string", $ne: "" } })
                .select("title avatar audio slug singerId topicId lyrics")
                .sort({ listen: -1, _id: -1 }).limit(8).lean()
        ]);
        related.sort((a, b) => Number(b.topicId === song.topicId) - Number(a.topicId === song.topicId));
        const songs = [song, ...related];
        const ids = songs.map(item => item.singerId).filter(mongoose.isObjectIdOrHexString);
        const singers = await Singer.find({ ...active, _id: { $in: ids } }).select("fullName avatar").lean();
        const byId = new Map(singers.map(item => [String(item._id), item]));
        const favorites = new Set(res.locals.user?.favoriteMusic?.map(String) || []);
        const tracks = songs.map(item => ({
            id: String(item._id),
            title: item.title,
            url: "/songs/detail/" + item.slug,
            artist: byId.get(String(item.singerId))?.fullName || "Nghệ sĩ chưa cập nhật",
            cover: mediaUrl(item.avatar),
            audio: mediaUrl(item.audio),
            hasLyrics: !!item.lyrics?.trim(),
            favorite: favorites.has(String(item._id))
        }));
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
            artistPhoto: mediaUrl(byId.get(String(song.singerId))?.avatar),
            description: plainText(song.description || ""),
            listens: song.listen || 0,
            likes: song.like || 0
        });
    } catch (error) {
        next(error);
    }
};

// [PATCH] /songs/like/:typeLike/:idSong
export const like = async (req: Request, res: Response) => {
    const idSong: string = req.params.idSong;
    const typeLike: string = req.params.typeLike;

    const song = await Song.findOne({
        _id: idSong,
        status: "active",
        deleted: false
    });

    if (!song || song.like === null || song.like === undefined) {
        res.status(404).send('Song not found or like count is invalid');
        return;
    }

    const newLike: number = typeLike == "like" ? song.like + 1 : song.like - 1; 
        await Song.updateOne({
            _id: idSong,
        },{
            like: newLike
        });
    

    res.json({
        code: 200,
        message: "Thành công!!",
        like: newLike
    })
}

// [PATCH] /songs/favorite/:typeFavorite/:idSong
export const favorite = async (req: Request, res: Response) => {
    const idSong: string = req.params.idSong;
    const typeFavorite: string = req.params.typeFavorite;
    if (!res.locals.user) {
        res.sendStatus(401);
        return;
    }
    const user = await User.findOne({ _id: res.locals.user._id, deleted: false, status: "active" });

    if (!user) {
        res.status(401).send('User not found');
        return;
    }

    const song = await Song.findOne({ _id: idSong });

    if (!song) {
        res.status(404).send('Song not found');
        return;
    }

    const songObjectId = new mongoose.Types.ObjectId(idSong);
    const userObjectId = new mongoose.Types.ObjectId(user._id);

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

    await user.save();
    await song.save();

    res.json({
        code: 200,
        message: "Thành công!"
    });
};

// [PATCH] /songs/listen/:idSong
export const listen = async (req: Request, res: Response) => {  
    const idSong: String = req.params.idSong;

    const song = await Song.findOne({
        _id: idSong
    });

    const listen: number = (song?.listen ?? 0) + 1;

    await Song.updateOne({
        _id: idSong
    }, {
        listen: listen
    });

    const songNew = await Song.findOne({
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
}
