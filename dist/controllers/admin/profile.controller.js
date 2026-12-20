"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.profilePages = profilePages;
const mongoose_1 = require("mongoose");
const config_1 = require("../../config/config");
const uploadToCloudinary_1 = require("../../helpers/uploadToCloudinary");
const singer_model_1 = __importDefault(require("../../models/singer.model"));
const songs_model_1 = __importDefault(require("../../models/songs.model"));
const user_model_1 = __importDefault(require("../../models/user.model"));
const text = (value) => typeof value === "string" ? value.trim() : "";
function validateProfile({ fullName, status, email, phone }) {
    if (!fullName || fullName.length > 100)
        return "Vui lòng nhập tên từ 1 đến 100 ký tự.";
    if (!["active", "inactive"].includes(status))
        return "Vui lòng chọn trạng thái hợp lệ.";
    if (email !== undefined && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
        return "Vui lòng nhập địa chỉ email hợp lệ.";
    }
    if (phone && (!/^\+?[\d ().-]{6,24}$/.test(phone) || !/^\d{6,15}$/.test(phone.replace(/\D/g, "")))) {
        return "Vui lòng kiểm tra lại số điện thoại.";
    }
}
function profilePages(section) {
    const isUser = section === "users";
    const label = isUser ? "người dùng" : "ca sĩ";
    const base = `/${config_1.systemConfig.prefixAdmin}/${section}`;
    function page(action) {
        return (req, res, next) => __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c, _d, _e;
            const missing = () => {
                req.flash("error", `Không tìm thấy ${label}.`);
                res.redirect(base);
            };
            try {
                const id = req.params.id;
                if (!(0, mongoose_1.isObjectIdOrHexString)(id))
                    return missing();
                const filter = { _id: id, deleted: false };
                const fields = "fullName avatar status createdAt updatedAt";
                const profile = isUser
                    ? yield user_model_1.default.findOne(filter).select(fields + " email phone favoriteMusic").lean()
                    : yield singer_model_1.default.findOne(filter).select(fields).lean();
                if (!profile)
                    return missing();
                const context = { base, isUser, profile };
                if (action === "detail") {
                    const songCount = isUser
                        ? ("favoriteMusic" in profile ? ((_a = profile.favoriteMusic) === null || _a === void 0 ? void 0 : _a.length) || 0 : 0)
                        : yield songs_model_1.default.countDocuments({ singerId: id, deleted: false });
                    return res.render("admin/pages/profiles/detail", Object.assign(Object.assign({}, context), { songCount, pageTitle: `Chi tiết ${label}` }));
                }
                const changes = {};
                const renderEdit = (error, status = 400) => {
                    res.status(error ? status : 200).render("admin/pages/profiles/edit", Object.assign(Object.assign({}, context), { profile: Object.assign(Object.assign({}, profile), changes), error, pageTitle: `Chỉnh sửa ${label}` }));
                };
                if (action === "edit")
                    return renderEdit();
                changes.fullName = text((_b = req.body) === null || _b === void 0 ? void 0 : _b.fullName);
                changes.status = text((_c = req.body) === null || _c === void 0 ? void 0 : _c.status);
                if (isUser) {
                    changes.email = text((_d = req.body) === null || _d === void 0 ? void 0 : _d.email).toLowerCase();
                    if (((_e = req.body) === null || _e === void 0 ? void 0 : _e.phone) !== undefined)
                        changes.phone = text(req.body.phone);
                }
                const error = res.locals.avatarError || validateProfile(changes);
                if (error)
                    return renderEdit(error);
                if (isUser) {
                    const duplicate = yield user_model_1.default.exists({ email: changes.email, _id: { $ne: id }, deleted: false })
                        .collation({ locale: "en", strength: 2 });
                    if (duplicate)
                        return renderEdit("Email đã được sử dụng bởi tài khoản khác.", 409);
                }
                if (req.file) {
                    try {
                        const url = yield (0, uploadToCloudinary_1.uploadToCloudinary)(req.file.buffer);
                        changes.avatar = url.replace(/^http:/, "https:");
                    }
                    catch (_f) {
                        return renderEdit("Không thể tải ảnh lên. Hãy chọn lại ảnh và thử lại.", 502);
                    }
                }
                const result = isUser
                    ? yield user_model_1.default.updateOne(filter, { $set: changes })
                    : yield singer_model_1.default.updateOne(filter, { $set: changes });
                if (!result.matchedCount)
                    return missing();
                req.flash("success", `Đã cập nhật thông tin ${label}.`);
                res.redirect(`${base}/detail/${id}`);
            }
            catch (error) {
                next(error);
            }
        });
    }
    return { detail: page("detail"), edit: page("edit"), editPatch: page("save") };
}
