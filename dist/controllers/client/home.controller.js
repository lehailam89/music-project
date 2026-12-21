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
exports.index = void 0;
const library_1 = require("../../helpers/library");
const topic_model_1 = __importDefault(require("../../models/topic.model"));
const index = (_req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const user = res.locals.user;
        const [topics, tracks, artists, recent] = yield Promise.all([
            topic_model_1.default.find(library_1.active).select("title slug avatar").limit(12).lean(),
            (0, library_1.getTracks)(user, { limit: 12 }),
            (0, library_1.getArtists)(),
            (0, library_1.getTracks)(user, { ids: (user === null || user === void 0 ? void 0 : user.recentMusic.slice(0, 8).map(String)) || [] })
        ]);
        res.set("Cache-Control", "private, no-store");
        res.render("client/pages/home/index", {
            pageTitle: "Trang chủ | HaiLam", artists, tracks, recent,
            topics: topics.map(topic => (Object.assign(Object.assign({}, topic), { avatar: (0, library_1.mediaUrl)(topic.avatar) })))
        });
    }
    catch (error) {
        next(error);
    }
});
exports.index = index;
