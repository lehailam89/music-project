"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resetPasswordPost = exports.forgotPasswordPost = exports.loginPost = exports.registerPost = void 0;
function validateCredentials(registering) {
    return (req, res, next) => {
        const { email, password, fullName } = req.body;
        let error;
        if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            error = "Vui lòng nhập địa chỉ email hợp lệ.";
        }
        else if (typeof password !== "string" || !password) {
            error = "Vui lòng nhập mật khẩu.";
        }
        else if (registering && password.length < 8) {
            error = "Mật khẩu cần ít nhất 8 ký tự.";
        }
        else if (registering && (typeof fullName !== "string" || !fullName.trim())) {
            error = "Vui lòng nhập tên của bạn.";
        }
        if (error) {
            res.status(400).render("client/pages/user/" + (registering ? "register" : "login"), {
                pageTitle: registering ? "Đăng ký" : "Đăng nhập", error,
                email: typeof email === "string" ? email : "",
                fullName: typeof fullName === "string" ? fullName : ""
            });
            return;
        }
        req.body.email = email.trim().toLowerCase();
        if (registering)
            req.body.fullName = fullName.trim();
        next();
    };
}
exports.registerPost = validateCredentials(true);
exports.loginPost = validateCredentials(false);
const forgotPasswordPost = (req, res, next) => {
    if (typeof req.body.email !== "string" || !req.body.email.trim()) {
        req.flash("error", "Email không được để trống!");
        res.redirect("back");
        return;
    }
    req.body.email = req.body.email.trim().toLowerCase();
    next();
};
exports.forgotPasswordPost = forgotPasswordPost;
const resetPasswordPost = (req, res, next) => {
    if (typeof req.body.password !== "string" || req.body.password.length < 8) {
        req.flash("error", "Mật khẩu cần ít nhất 8 ký tự.");
        res.redirect("back");
        return;
    }
    if (!req.body.confirmPassword) {
        req.flash("error", "Vui lòng nhập lại mật khẩu!");
        res.redirect("back");
        return;
    }
    if (req.body.password !== req.body.confirmPassword) {
        req.flash("error", "Xác nhận mật khẩu không đúng!");
        res.redirect("back");
        return;
    }
    next();
};
exports.resetPasswordPost = resetPasswordPost;
