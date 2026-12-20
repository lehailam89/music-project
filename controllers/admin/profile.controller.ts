import { RequestHandler } from "express";
import { isObjectIdOrHexString } from "mongoose";
import { systemConfig } from "../../config/config";
import { uploadToCloudinary } from "../../helpers/uploadToCloudinary";
import Singer from "../../models/singer.model";
import Song from "../../models/songs.model";
import User from "../../models/user.model";

const text = (value: unknown) => typeof value === "string" ? value.trim() : "";

function validateProfile({ fullName, status, email, phone }: Record<string, string>) {
    if (!fullName || fullName.length > 100) return "Vui lòng nhập tên từ 1 đến 100 ký tự.";
    if (!["active", "inactive"].includes(status)) return "Vui lòng chọn trạng thái hợp lệ.";
    if (email !== undefined && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
        return "Vui lòng nhập địa chỉ email hợp lệ.";
    }
    if (phone && (!/^\+?[\d ().-]{6,24}$/.test(phone) || !/^\d{6,15}$/.test(phone.replace(/\D/g, "")))) {
        return "Vui lòng kiểm tra lại số điện thoại.";
    }
}

export function profilePages(section: "singers" | "users") {
    const isUser = section === "users";
    const label = isUser ? "người dùng" : "ca sĩ";
    const base = `/${systemConfig.prefixAdmin}/${section}`;

    function page(action: "detail" | "edit" | "save"): RequestHandler {
        return async (req, res, next) => {
            const missing = () => {
                req.flash("error", `Không tìm thấy ${label}.`);
                res.redirect(base);
            };
            try {
                const id = req.params.id;
                if (!isObjectIdOrHexString(id)) return missing();
                const filter = { _id: id, deleted: false };
                const fields = "fullName avatar status createdAt updatedAt";
                const profile = isUser
                    ? await User.findOne(filter).select(fields + " email phone favoriteMusic").lean()
                    : await Singer.findOne(filter).select(fields).lean();
                if (!profile) return missing();

                const context = { base, isUser, profile };
                if (action === "detail") {
                    const songCount = isUser
                        ? ("favoriteMusic" in profile ? profile.favoriteMusic?.length || 0 : 0)
                        : await Song.countDocuments({ singerId: id, deleted: false });
                    return res.render("admin/pages/profiles/detail", {
                        ...context, songCount, pageTitle: `Chi tiết ${label}`
                    });
                }

                const changes: Record<string, string> = {};
                const renderEdit = (error?: string, status = 400) => {
                    res.status(error ? status : 200).render("admin/pages/profiles/edit", {
                        ...context, profile: { ...profile, ...changes }, error, pageTitle: `Chỉnh sửa ${label}`
                    });
                };
                if (action === "edit") return renderEdit();

                changes.fullName = text(req.body?.fullName);
                changes.status = text(req.body?.status);
                if (isUser) {
                    changes.email = text(req.body?.email).toLowerCase();
                    if (req.body?.phone !== undefined) changes.phone = text(req.body.phone);
                }
                const error = res.locals.avatarError || validateProfile(changes);
                if (error) return renderEdit(error);
                if (isUser) {
                    const duplicate = await User.exists({ email: changes.email, _id: { $ne: id }, deleted: false })
                        .collation({ locale: "en", strength: 2 });
                    if (duplicate) return renderEdit("Email đã được sử dụng bởi tài khoản khác.", 409);
                }
                if (req.file) {
                    try {
                        const url = await uploadToCloudinary(req.file.buffer);
                        changes.avatar = url.replace(/^http:/, "https:");
                    } catch {
                        return renderEdit("Không thể tải ảnh lên. Hãy chọn lại ảnh và thử lại.", 502);
                    }
                }
                const result = isUser
                    ? await User.updateOne(filter, { $set: changes })
                    : await Singer.updateOne(filter, { $set: changes });
                if (!result.matchedCount) return missing();
                req.flash("success", `Đã cập nhật thông tin ${label}.`);
                res.redirect(`${base}/detail/${id}`);
            } catch (error) {
                next(error);
            }
        };
    }

    return { detail: page("detail"), edit: page("edit"), editPatch: page("save") };
}
