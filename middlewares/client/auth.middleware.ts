import { Request, Response, NextFunction } from "express";

export const requireAuth = (_req: Request, res: Response, next: NextFunction): void => {
    if (!res.locals.user) {
        res.redirect("/user/login");
        return;
    }
    next();
};
