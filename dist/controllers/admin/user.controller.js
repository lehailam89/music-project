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
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.index = exports.editPatch = exports.edit = exports.detail = void 0;
const user_model_1 = __importDefault(require("../../models/user.model"));
const profile_controller_1 = require("./profile.controller");
_a = (0, profile_controller_1.profilePages)("users"), exports.detail = _a.detail, exports.edit = _a.edit, exports.editPatch = _a.editPatch;
const index = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const users = yield user_model_1.default.find({
        deleted: false
    }).select("fullName avatar email status");
    res.render("admin/pages/users/index", {
        pageTitle: "Quản lý người dùng",
        users: users
    });
});
exports.index = index;
