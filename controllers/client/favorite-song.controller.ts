import { RequestHandler } from "express";
import { getTracks, Listener } from "../../helpers/library";

export const index: RequestHandler = async (_req, res, next) => {
    const user: Listener | undefined = res.locals.user;
    if (!user) { res.sendStatus(401); return; }
    try {
        const tracks = await getTracks(user, { ids: user.favoriteMusic.map(String).reverse() });
        res.set("Cache-Control", "private, no-store");
        res.render("client/pages/library/index", { pageTitle: "Bài hát yêu thích", kind: "favorites", tracks });
    } catch (error) {
        next(error);
    }
};
