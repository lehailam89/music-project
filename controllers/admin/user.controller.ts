import { Request, Response } from "express";
import User from "../../models/user.model";
import { profilePages } from "./profile.controller";

export const { detail, edit, editPatch } = profilePages("users");

//[GET] /admin/users/
export const index = async (req: Request, res: Response) => {
    const users = await User.find({
        deleted: false
    }).select("fullName avatar email status");

    res.render("admin/pages/users/index", {
        pageTitle: "Quản lý người dùng",
        users: users
    })
}
