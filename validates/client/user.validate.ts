import { Request, Response, NextFunction } from "express";

function validateCredentials(registering: boolean) {
    return (req: Request, res: Response, next: NextFunction): void => {
        const { email, password, fullName } = req.body;
        let error: string | undefined;
        if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            error = "Vui lòng nhập địa chỉ email hợp lệ.";
        } else if (typeof password !== "string" || !password) {
            error = "Vui lòng nhập mật khẩu.";
        } else if (registering && password.length < 8) {
            error = "Mật khẩu cần ít nhất 8 ký tự.";
        } else if (registering && (typeof fullName !== "string" || !fullName.trim())) {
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
        if (registering) req.body.fullName = fullName.trim();
        next();
    };
}

export const registerPost = validateCredentials(true);
export const loginPost = validateCredentials(false);

export const forgotPasswordPost = (req: Request, res: Response, next: NextFunction): void => {
    if (typeof req.body.email !== "string" || !req.body.email.trim()) {
        req.flash("error", "Email không được để trống!");
        res.redirect("back");
        return;
    }
    req.body.email = req.body.email.trim().toLowerCase();
    next();
};

export const resetPasswordPost = (req: Request, res: Response, next: NextFunction): void => {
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
