import { Request, Response, NextFunction } from "express";
import User from "../../models/user.model";

export const infoUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const tokenUser = req.cookies.tokenUser;
    if (!tokenUser) return next();
    if (typeof tokenUser !== "string" || !/^[a-f0-9]{64}$/.test(tokenUser)) {
        delete req.cookies.tokenUser;
        res.clearCookie("tokenUser");
        return next();
    }

    try {
        const user = await User.findOne({ tokenUser, deleted: false, status: "active" })
            .select("-password -tokenUser");
        if (user) res.locals.user = user;
        else {
            delete req.cookies.tokenUser;
            res.clearCookie("tokenUser");
        }
        next();
    } catch (error) {
        next(error);
    }
};
