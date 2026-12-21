import { RequestHandler } from "express";
import { active, getArtists, getTracks, Listener, mediaUrl } from "../../helpers/library";
import Topic from "../../models/topic.model";

export const index: RequestHandler = async (_req, res, next) => {
    try {
        const user: Listener | undefined = res.locals.user;
        const [topics, tracks, artists, recent] = await Promise.all([
            Topic.find(active).select("title slug avatar").limit(12).lean(),
            getTracks(user, { limit: 12 }),
            getArtists(),
            getTracks(user, { ids: user?.recentMusic.slice(0, 8).map(String) || [] })
        ]);
        res.set("Cache-Control", "private, no-store");
        res.render("client/pages/home/index", {
            pageTitle: "Trang chủ | HaiLam", artists, tracks, recent,
            topics: topics.map(topic => ({ ...topic, avatar: mediaUrl(topic.avatar) }))
        });
    } catch (error) {
        next(error);
    }
};
