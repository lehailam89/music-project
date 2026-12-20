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
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.googleCallback = exports.isLocalHost = void 0;
const passport_1 = __importDefault(require("passport"));
const passport_google_oauth20_1 = require("passport-google-oauth20");
const user_model_1 = __importDefault(require("../models/user.model"));
const clientID = (_a = process.env.GOOGLE_CLIENT_ID) === null || _a === void 0 ? void 0 : _a.trim();
const clientSecret = (_b = process.env.GOOGLE_CLIENT_SECRET) === null || _b === void 0 ? void 0 : _b.trim();
const isLocalHost = (host) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
exports.isLocalHost = isLocalHost;
function callbackUrl() {
    var _a;
    const value = (_a = process.env.GOOGLE_CALLBACK_URL) === null || _a === void 0 ? void 0 : _a.trim();
    if (!value || !URL.canParse(value))
        return;
    const url = new URL(value);
    const local = (0, exports.isLocalHost)(url.hostname);
    if (url.protocol !== "https:" && !(local && url.protocol === "http:"))
        return;
    if (!["/auth/google/callback", "/user/google/callback"].includes(url.pathname))
        return;
    if (url.search || url.hash || url.username || url.password)
        return;
    return url;
}
exports.googleCallback = clientID && clientSecret ? callbackUrl() : undefined;
if (clientID && clientSecret && exports.googleCallback) {
    passport_1.default.use(new passport_google_oauth20_1.Strategy({
        clientID, clientSecret, callbackURL: exports.googleCallback.href
    }, (_accessToken, _refreshToken, profile, done) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c;
        try {
            const address = (_a = profile.emails) === null || _a === void 0 ? void 0 : _a.find(item => item.verified === true);
            const email = address === null || address === void 0 ? void 0 : address.value.trim().toLowerCase();
            if (!email || !profile.id)
                return done(null, false, { reason: "unverified" });
            let user = yield user_model_1.default.findOne({ googleId: profile.id });
            if (!user) {
                const existing = yield user_model_1.default.findOne({ email }).collation({ locale: "en", strength: 2 });
                if (existing && existing.googleId !== profile.id) {
                    return done(null, false, { reason: "conflict" });
                }
                user = yield user_model_1.default.findOneAndUpdate({ googleId: profile.id }, {
                    $setOnInsert: {
                        email,
                        fullName: profile.displayName || email.split("@")[0],
                        avatar: ((_c = (_b = profile.photos) === null || _b === void 0 ? void 0 : _b[0]) === null || _c === void 0 ? void 0 : _c.value) || ""
                    }
                }, { upsert: true, new: true });
            }
            if (!user || user.deleted || user.status !== "active") {
                return done(null, false, { reason: "inactive" });
            }
            done(null, user);
        }
        catch (error) {
            done(error);
        }
    })));
}
exports.default = passport_1.default;
