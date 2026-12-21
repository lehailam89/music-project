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
Object.defineProperty(exports, "__esModule", { value: true });
exports.index = void 0;
const library_1 = require("../../helpers/library");
const index = (_req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    const user = res.locals.user;
    if (!user) {
        res.sendStatus(401);
        return;
    }
    try {
        const tracks = yield (0, library_1.getTracks)(user, { ids: user.favoriteMusic.map(String).reverse() });
        res.set("Cache-Control", "private, no-store");
        res.render("client/pages/library/index", { pageTitle: "Bài hát yêu thích", kind: "favorites", tracks });
    }
    catch (error) {
        next(error);
    }
});
exports.index = index;
