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
exports.hashPassword = hashPassword;
exports.checkPassword = checkPassword;
exports.cookieOptions = cookieOptions;
exports.signIn = signIn;
const node_crypto_1 = require("node:crypto");
const node_util_1 = require("node:util");
const md5_1 = __importDefault(require("md5"));
const deriveKey = (0, node_util_1.promisify)(node_crypto_1.scrypt);
function hashPassword(password) {
    return __awaiter(this, void 0, void 0, function* () {
        const salt = (0, node_crypto_1.randomBytes)(16).toString("hex");
        const key = yield deriveKey(password, salt, 64);
        return `scrypt:${salt}:${key.toString("hex")}`;
    });
}
function checkPassword(password, stored) {
    return __awaiter(this, void 0, void 0, function* () {
        if (!stored.startsWith("scrypt:"))
            return (0, md5_1.default)(password) === stored;
        const [, salt, hash] = stored.split(":");
        if (!salt || !hash)
            return false;
        const actual = yield deriveKey(password, salt, 64);
        const expected = Buffer.from(hash, "hex");
        return actual.length === expected.length && (0, node_crypto_1.timingSafeEqual)(actual, expected);
    });
}
function cookieOptions(req) {
    return {
        httpOnly: true,
        sameSite: "lax",
        secure: req.secure || process.env.VERCEL === "1" || process.env.NODE_ENV === "production"
    };
}
function signIn(req_1, res_1, user_1) {
    return __awaiter(this, arguments, void 0, function* (req, res, user, destination = "/topics") {
        if (!/^[a-f0-9]{64}$/.test(user.tokenUser)) {
            user.tokenUser = (0, node_crypto_1.randomBytes)(32).toString("hex");
        }
        if (user.isModified())
            yield user.save();
        res.cookie("tokenUser", user.tokenUser, cookieOptions(req));
        res.redirect(destination);
    });
}
