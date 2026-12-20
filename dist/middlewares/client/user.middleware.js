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
exports.infoUser = void 0;
const user_model_1 = __importDefault(require("../../models/user.model"));
const infoUser = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    const tokenUser = req.cookies.tokenUser;
    if (!tokenUser)
        return next();
    if (typeof tokenUser !== "string" || !/^[a-f0-9]{64}$/.test(tokenUser)) {
        delete req.cookies.tokenUser;
        res.clearCookie("tokenUser");
        return next();
    }
    try {
        const user = yield user_model_1.default.findOne({ tokenUser, deleted: false, status: "active" })
            .select("-password -tokenUser");
        if (user)
            res.locals.user = user;
        else {
            delete req.cookies.tokenUser;
            res.clearCookie("tokenUser");
        }
        next();
    }
    catch (error) {
        next(error);
    }
});
exports.infoUser = infoUser;
