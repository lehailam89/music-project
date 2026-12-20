"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuth = void 0;
const requireAuth = (_req, res, next) => {
    if (!res.locals.user) {
        res.redirect("/user/login");
        return;
    }
    next();
};
exports.requireAuth = requireAuth;
