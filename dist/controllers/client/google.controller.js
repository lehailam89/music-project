"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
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
exports.finishGoogle = exports.startGoogle = exports.googleErrors = void 0;
const node_crypto_1 = require("node:crypto");
const passport_1 = __importStar(require("../../config/passport"));
const clientAuth_1 = require("../../helpers/clientAuth");
const user_model_1 = __importDefault(require("../../models/user.model"));
exports.googleErrors = {
    config: "Google chưa được cấu hình cho địa chỉ này. Bạn có thể tiếp tục bằng email.",
    cancelled: "Bạn đã hủy đăng nhập bằng Google. Thử lại khi bạn sẵn sàng.",
    expired: "Phiên xác thực Google không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.",
    unverified: "Hãy chọn tài khoản Google có email đã được xác minh.",
    conflict: "Email này đã có tài khoản HaiLam. Hãy đăng nhập bằng phương thức bạn đã dùng trước đây.",
    inactive: "Tài khoản HaiLam này không còn hoạt động.",
    failed: "Không thể kết nối với Google lúc này. Vui lòng thử lại sau."
};
const stateCookie = "googleState";
const startGoogle = (req, res, next) => {
    var _a, _b;
    const page = req.query.from === "register" ? "register" : "login";
    const host = (_a = req.get("host")) === null || _a === void 0 ? void 0 : _a.toLowerCase();
    if (passport_1.googleCallback && (0, passport_1.isLocalHost)(req.hostname) && (0, passport_1.isLocalHost)(passport_1.googleCallback.hostname) &&
        req.hostname !== passport_1.googleCallback.hostname && host === req.hostname + ":" + passport_1.googleCallback.port) {
        res.redirect(`${passport_1.googleCallback.origin}/auth/google?from=${page}`);
        return;
    }
    if (!passport_1.googleCallback || host !== passport_1.googleCallback.host) {
        res.redirect(`/user/${page}?google=config`);
        return;
    }
    if (req.query.code || ((_b = req.body) === null || _b === void 0 ? void 0 : _b.code) || req.query.error) {
        res.redirect(`/user/${page}?google=expired`);
        return;
    }
    const state = page + "." + (0, node_crypto_1.randomBytes)(32).toString("hex");
    res.cookie(stateCookie, state, Object.assign(Object.assign({}, (0, clientAuth_1.cookieOptions)(req)), { maxAge: 10 * 60 * 1000 }));
    passport_1.default.authenticate("google", {
        scope: ["openid", "profile", "email"], session: false, state, prompt: "select_account"
    })(req, res, next);
};
exports.startGoogle = startGoogle;
const finishGoogle = (req, res, next) => {
    const state = req.cookies[stateCookie];
    const page = typeof state === "string" && state.startsWith("register.") ? "register" : "login";
    const fail = (reason) => res.redirect(`/user/${page}?google=${reason}`);
    res.clearCookie(stateCookie, (0, clientAuth_1.cookieOptions)(req));
    if (!passport_1.googleCallback)
        return void fail("config");
    if (!state || typeof state !== "string" || state !== req.query.state)
        return void fail("expired");
    if (req.query.error === "access_denied")
        return void fail("cancelled");
    if (req.query.error || typeof req.query.code !== "string" || !req.query.code)
        return void fail("failed");
    passport_1.default.authenticate("google", { session: false }, (error, user, info) => __awaiter(void 0, void 0, void 0, function* () {
        if (error || !(user instanceof user_model_1.default))
            return fail((info === null || info === void 0 ? void 0 : info.reason) || "failed");
        try {
            yield (0, clientAuth_1.signIn)(req, res, user);
        }
        catch (_a) {
            fail("failed");
        }
    }))(req, res, next);
};
exports.finishGoogle = finishGoogle;
