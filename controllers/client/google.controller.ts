import { randomBytes } from "node:crypto";
import { RequestHandler } from "express";
import passport, { googleCallback, isLocalHost } from "../../config/passport";
import { cookieOptions, signIn } from "../../helpers/clientAuth";
import User from "../../models/user.model";

export const googleErrors = {
    config: "Google chưa được cấu hình cho địa chỉ này. Bạn có thể tiếp tục bằng email.",
    cancelled: "Bạn đã hủy đăng nhập bằng Google. Thử lại khi bạn sẵn sàng.",
    expired: "Phiên xác thực Google không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.",
    unverified: "Hãy chọn tài khoản Google có email đã được xác minh.",
    conflict: "Email này đã có tài khoản HaiLam. Hãy đăng nhập bằng phương thức bạn đã dùng trước đây.",
    inactive: "Tài khoản HaiLam này không còn hoạt động.",
    failed: "Không thể kết nối với Google lúc này. Vui lòng thử lại sau."
};

const stateCookie = "googleState";

// The callback can land on a different serverless instance. Bind it to the browser,
// independently of the in-memory session used for flash messages.
export const startGoogle: RequestHandler = (req, res, next) => {
    const page = req.query.from === "register" ? "register" : "login";
    const host = req.get("host")?.toLowerCase();
    if (googleCallback && isLocalHost(req.hostname) && isLocalHost(googleCallback.hostname) &&
        req.hostname !== googleCallback.hostname && host === req.hostname + ":" + googleCallback.port) {
        // Set the state cookie on the same local host that will receive Google's callback.
        res.redirect(`${googleCallback.origin}/auth/google?from=${page}`);
        return;
    }
    if (!googleCallback || host !== googleCallback.host) {
        res.redirect(`/user/${page}?google=config`);
        return;
    }
    if (req.query.code || req.body?.code || req.query.error) {
        res.redirect(`/user/${page}?google=expired`);
        return;
    }

    const state = page + "." + randomBytes(32).toString("hex");
    res.cookie(stateCookie, state, { ...cookieOptions(req), maxAge: 10 * 60 * 1000 });
    passport.authenticate("google", {
        scope: ["openid", "profile", "email"], session: false, state, prompt: "select_account"
    })(req, res, next);
};

export const finishGoogle: RequestHandler = (req, res, next) => {
    const state = req.cookies[stateCookie];
    const page = typeof state === "string" && state.startsWith("register.") ? "register" : "login";
    const fail = (reason: keyof typeof googleErrors) => res.redirect(`/user/${page}?google=${reason}`);
    res.clearCookie(stateCookie, cookieOptions(req));
    if (!googleCallback) return void fail("config");
    if (!state || typeof state !== "string" || state !== req.query.state) return void fail("expired");
    if (req.query.error === "access_denied") return void fail("cancelled");
    if (req.query.error || typeof req.query.code !== "string" || !req.query.code) return void fail("failed");

    passport.authenticate("google", { session: false },
        async (error: unknown, user: unknown, info?: { reason?: keyof typeof googleErrors }) => {
            if (error || !(user instanceof User)) return fail(info?.reason || "failed");
            try {
                await signIn(req, res, user);
            } catch {
                fail("failed");
            }
        })(req, res, next);
};
