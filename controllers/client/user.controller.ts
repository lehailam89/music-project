import User from '../../models/user.model';
import ForgotPassword from '../../models/forgot-password.model';
import { generateRandomNumber } from '../../helpers/generate';
import { sendMail } from '../../helpers/sendMail';
import { Request, Response } from "express";
import { checkPassword, cookieOptions, hashPassword, signIn } from "../../helpers/clientAuth";
import { googleErrors } from "./google.controller";

function authPage(req: Request, res: Response, page: "login" | "register", error?: string) {
    const reason = req.query.google;
    const googleError = typeof reason === "string" && Object.prototype.hasOwnProperty.call(googleErrors, reason)
        ? googleErrors[reason as keyof typeof googleErrors] : undefined;
    res.set("Cache-Control", "no-store");
    res.render("client/pages/user/" + page, {
        pageTitle: page === "login" ? "Đăng nhập" : "Đăng ký",
        error: error || googleError,
        email: req.body?.email,
        fullName: req.body?.fullName
    });
}

export const register = (req: Request, res: Response) => authPage(req, res, "register");
export const login = (req: Request, res: Response) => authPage(req, res, "login");

const findByEmail = (email: string) => User.findOne({ email, deleted: false })
    .collation({ locale: "en", strength: 2 });

export const registerPost = async (req: Request, res: Response) => {
    const { fullName, email, password } = req.body;
    try {
        if (await findByEmail(email)) {
            return authPage(req, res.status(409), "register", "Email đã được sử dụng. Hãy đăng nhập để tiếp tục.");
        }
        const user = await User.create({ fullName, email, password: await hashPassword(password) });
        await signIn(req, res, user);
    } catch {
        authPage(req, res.status(503), "register", "Chưa thể tạo tài khoản. Vui lòng thử lại sau.");
    }
};

export const loginPost = async (req: Request, res: Response) => {
    const { email, password } = req.body;
    try {
        const user = await findByEmail(email);
        if (!user?.password || !await checkPassword(password, user.password)) {
            return authPage(req, res.status(401), "login", "Email hoặc mật khẩu chưa đúng. Nếu đã dùng Google, hãy chọn Tiếp tục với Google.");
        }
        if (user.status !== "active") {
            return authPage(req, res.status(403), "login", "Tài khoản đã bị khóa.");
        }
        if (!user.password.startsWith("scrypt:")) user.password = await hashPassword(password);
        await signIn(req, res, user);
    } catch {
        authPage(req, res.status(503), "login", "Chưa thể đăng nhập. Vui lòng thử lại sau.");
    }
};

export const logout = (req: Request, res: Response) => {
    res.clearCookie("tokenUser", cookieOptions(req));
    res.redirect("/user/login");
};

//[GET] /user/password/forgot
export const forgotPassword = async (req: Request, res: Response) => {
    res.render("client/pages/user/forgot-password", {
        title: "Quên mật khẩu"
    });
}

//[POST] /user/password/forgot
export const forgotPasswordPost = async (req: Request, res: Response): Promise<void> => {
    const email = req.body.email;

    const user = await findByEmail(email);

    if (!user) {
        req.flash("error", "Email không tồn tại!");
        res.redirect("back");
        return;
    }

    // Việc 1: Tạo mã OTP và lưu OTP, email vào collection forgot-password
    const otp = generateRandomNumber(8);

    const objectForgotPassword = {
        email: email,
        otp: otp,
        expireAt: Date.now()
    };

    const forgotPassword = new ForgotPassword(objectForgotPassword);
    await forgotPassword.save();

    // Việc 2: Gửi mã OTP qua email của user
    const subject = `Mã OTP để xác minh lấy lại mật khẩu`;
    const html = `
        Mã OTP của bạn là: <b>${otp}</b>. Luôn bảo mật mã này và không chia sẻ cho người khác, thời hạn sử dụng là 3 phút!!
    `;

    sendMail({email, subject, html});

    res.redirect(`/user/password/otp?email=${encodeURIComponent(email)}`);
};

//[GET] /user/password/otp
export const otpPassword = async (req: Request, res: Response) => {
    const email = req.query.email;
   
    res.render("client/pages/user/otp-password", {
        title: "Nhập mã OTP",
        email: email
    });
}

//[POST] /user/password/otp
export const otpPasswordPost = async (req: Request, res: Response): Promise<void> => {
    const email = req.body.email;
    const otp = req.body.otp;

    if (typeof email !== "string" || typeof otp !== "string" || !/^\d{8}$/.test(otp)) {
        res.redirect("/user/password/forgot");
        return;
    }
    const result = await ForgotPassword.findOneAndDelete({
        email: email,
        otp: otp,
        expireAt: { $gt: new Date(Date.now() - 180000) }
    });

    if (!result) {
        req.flash("error", "OTP không hợp lệ!");
        res.redirect("back");
        return; 
    }

    const user = await findByEmail(email);

    if (!user || user.status !== "active") {
        req.flash("error", "Người dùng không tồn tại!");
        res.redirect("back");
        return;
    }

    await signIn(req, res, user, "/user/password/reset");
};

//[GET] /user/password/reset
export const resetPassword = async (req: Request, res: Response) => {
    res.render("client/pages/user/reset-password", {
        pageTitle: "Đổi mật khẩu"
    });
}

//[POST] /user/password/reset
export const resetPasswordPost = async (req: Request, res: Response): Promise<void> => {
    const password = req.body.password;
    const tokenUser = req.cookies.tokenUser;

    await User.updateOne({
        tokenUser: tokenUser,
    }, {
        password: await hashPassword(password)
    });

    req.flash("success", "Đổi mật khẩu thành công!");

    res.redirect("/topics");
};

//[GET] /user/info
export const info = async (req: Request, res: Response) => {
    res.render("client/pages/user/info", {
        title: "Thông tin tài khoản"
    });
}

//[GET] /user/edit
export const edit = async (req: Request, res: Response) => {
    const tokenUser = req.cookies.tokenUser;
    const user = await User.findOne({ tokenUser: tokenUser, deleted: false });
    if (!user) {
        req.flash("error", "Người dùng không tồn tại!");
        return res.redirect("/user/info");
    }
    res.render("client/pages/user/edit", {
        title: "Chỉnh sửa thông tin cá nhân",
        user: user
    });
}

//[POST] /user/edit
export const editPost = async (req: Request, res: Response) => {
    const tokenUser = req.cookies.tokenUser;
    const updateData: any = {
        fullName: req.body.fullName,
        email: req.body.email,
        phone: req.body.phone,
    };

    if (req.body.avatar) {
        updateData.avatar = req.body.avatar;
    }

    await User.findOneAndUpdate({ tokenUser: tokenUser, deleted: false }, updateData);

    req.flash("success", "Cập nhật thông tin thành công!");
    res.redirect("/user/info");
};
