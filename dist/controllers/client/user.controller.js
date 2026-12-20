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
exports.editPost = exports.edit = exports.info = exports.resetPasswordPost = exports.resetPassword = exports.otpPasswordPost = exports.otpPassword = exports.forgotPasswordPost = exports.forgotPassword = exports.logout = exports.loginPost = exports.registerPost = exports.login = exports.register = void 0;
const user_model_1 = __importDefault(require("../../models/user.model"));
const forgot_password_model_1 = __importDefault(require("../../models/forgot-password.model"));
const generate_1 = require("../../helpers/generate");
const sendMail_1 = require("../../helpers/sendMail");
const clientAuth_1 = require("../../helpers/clientAuth");
const google_controller_1 = require("./google.controller");
function authPage(req, res, page, error) {
    var _a, _b;
    const reason = req.query.google;
    const googleError = typeof reason === "string" && Object.prototype.hasOwnProperty.call(google_controller_1.googleErrors, reason)
        ? google_controller_1.googleErrors[reason] : undefined;
    res.set("Cache-Control", "no-store");
    res.render("client/pages/user/" + page, {
        pageTitle: page === "login" ? "Đăng nhập" : "Đăng ký",
        error: error || googleError,
        email: (_a = req.body) === null || _a === void 0 ? void 0 : _a.email,
        fullName: (_b = req.body) === null || _b === void 0 ? void 0 : _b.fullName
    });
}
const register = (req, res) => authPage(req, res, "register");
exports.register = register;
const login = (req, res) => authPage(req, res, "login");
exports.login = login;
const findByEmail = (email) => user_model_1.default.findOne({ email, deleted: false })
    .collation({ locale: "en", strength: 2 });
const registerPost = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { fullName, email, password } = req.body;
    try {
        if (yield findByEmail(email)) {
            return authPage(req, res.status(409), "register", "Email đã được sử dụng. Hãy đăng nhập để tiếp tục.");
        }
        const user = yield user_model_1.default.create({ fullName, email, password: yield (0, clientAuth_1.hashPassword)(password) });
        yield (0, clientAuth_1.signIn)(req, res, user);
    }
    catch (_a) {
        authPage(req, res.status(503), "register", "Chưa thể tạo tài khoản. Vui lòng thử lại sau.");
    }
});
exports.registerPost = registerPost;
const loginPost = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { email, password } = req.body;
    try {
        const user = yield findByEmail(email);
        if (!(user === null || user === void 0 ? void 0 : user.password) || !(yield (0, clientAuth_1.checkPassword)(password, user.password))) {
            return authPage(req, res.status(401), "login", "Email hoặc mật khẩu chưa đúng. Nếu đã dùng Google, hãy chọn Tiếp tục với Google.");
        }
        if (user.status !== "active") {
            return authPage(req, res.status(403), "login", "Tài khoản đã bị khóa.");
        }
        if (!user.password.startsWith("scrypt:"))
            user.password = yield (0, clientAuth_1.hashPassword)(password);
        yield (0, clientAuth_1.signIn)(req, res, user);
    }
    catch (_a) {
        authPage(req, res.status(503), "login", "Chưa thể đăng nhập. Vui lòng thử lại sau.");
    }
});
exports.loginPost = loginPost;
const logout = (req, res) => {
    res.clearCookie("tokenUser", (0, clientAuth_1.cookieOptions)(req));
    res.redirect("/user/login");
};
exports.logout = logout;
const forgotPassword = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    res.render("client/pages/user/forgot-password", {
        title: "Quên mật khẩu"
    });
});
exports.forgotPassword = forgotPassword;
const forgotPasswordPost = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const email = req.body.email;
    const user = yield findByEmail(email);
    if (!user) {
        req.flash("error", "Email không tồn tại!");
        res.redirect("back");
        return;
    }
    const otp = (0, generate_1.generateRandomNumber)(8);
    const objectForgotPassword = {
        email: email,
        otp: otp,
        expireAt: Date.now()
    };
    const forgotPassword = new forgot_password_model_1.default(objectForgotPassword);
    yield forgotPassword.save();
    const subject = `Mã OTP để xác minh lấy lại mật khẩu`;
    const html = `
        Mã OTP của bạn là: <b>${otp}</b>. Luôn bảo mật mã này và không chia sẻ cho người khác, thời hạn sử dụng là 3 phút!!
    `;
    (0, sendMail_1.sendMail)({ email, subject, html });
    res.redirect(`/user/password/otp?email=${encodeURIComponent(email)}`);
});
exports.forgotPasswordPost = forgotPasswordPost;
const otpPassword = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const email = req.query.email;
    res.render("client/pages/user/otp-password", {
        title: "Nhập mã OTP",
        email: email
    });
});
exports.otpPassword = otpPassword;
const otpPasswordPost = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const email = req.body.email;
    const otp = req.body.otp;
    if (typeof email !== "string" || typeof otp !== "string" || !/^\d{8}$/.test(otp)) {
        res.redirect("/user/password/forgot");
        return;
    }
    const result = yield forgot_password_model_1.default.findOneAndDelete({
        email: email,
        otp: otp,
        expireAt: { $gt: new Date(Date.now() - 180000) }
    });
    if (!result) {
        req.flash("error", "OTP không hợp lệ!");
        res.redirect("back");
        return;
    }
    const user = yield findByEmail(email);
    if (!user || user.status !== "active") {
        req.flash("error", "Người dùng không tồn tại!");
        res.redirect("back");
        return;
    }
    yield (0, clientAuth_1.signIn)(req, res, user, "/user/password/reset");
});
exports.otpPasswordPost = otpPasswordPost;
const resetPassword = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    res.render("client/pages/user/reset-password", {
        pageTitle: "Đổi mật khẩu"
    });
});
exports.resetPassword = resetPassword;
const resetPasswordPost = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const password = req.body.password;
    const tokenUser = req.cookies.tokenUser;
    yield user_model_1.default.updateOne({
        tokenUser: tokenUser,
    }, {
        password: yield (0, clientAuth_1.hashPassword)(password)
    });
    req.flash("success", "Đổi mật khẩu thành công!");
    res.redirect("/topics");
});
exports.resetPasswordPost = resetPasswordPost;
const info = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    res.render("client/pages/user/info", {
        title: "Thông tin tài khoản"
    });
});
exports.info = info;
const edit = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const tokenUser = req.cookies.tokenUser;
    const user = yield user_model_1.default.findOne({ tokenUser: tokenUser, deleted: false });
    if (!user) {
        req.flash("error", "Người dùng không tồn tại!");
        return res.redirect("/user/info");
    }
    res.render("client/pages/user/edit", {
        title: "Chỉnh sửa thông tin cá nhân",
        user: user
    });
});
exports.edit = edit;
const editPost = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const tokenUser = req.cookies.tokenUser;
    const updateData = {
        fullName: req.body.fullName,
        email: req.body.email,
        phone: req.body.phone,
    };
    if (req.body.avatar) {
        updateData.avatar = req.body.avatar;
    }
    yield user_model_1.default.findOneAndUpdate({ tokenUser: tokenUser, deleted: false }, updateData);
    req.flash("success", "Cập nhật thông tin thành công!");
    res.redirect("/user/info");
});
exports.editPost = editPost;
