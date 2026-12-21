import { Router } from "express";
import * as library from "../../controllers/client/library.controller";

export const libraryRoutes = Router();
libraryRoutes.get("/items", library.items);
libraryRoutes.get("/artist/:id", library.artist);
libraryRoutes.use((_req, res, next) => {
    if (res.locals.user) return next();
    res.sendStatus(401);
});
libraryRoutes.get("/recent", library.recent);
libraryRoutes.patch("/recent/:id", library.recordPlay);
libraryRoutes.delete("/recent", library.clearRecent);
libraryRoutes.get("/playlist/:id", library.playlist);
libraryRoutes.post("/playlists", library.create);
libraryRoutes.patch("/playlists/:id", library.change);
libraryRoutes.delete("/playlists/:id", library.remove);
