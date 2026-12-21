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
Object.defineProperty(exports, "__esModule", { value: true });
exports.libraryRoutes = void 0;
const express_1 = require("express");
const library = __importStar(require("../../controllers/client/library.controller"));
exports.libraryRoutes = (0, express_1.Router)();
exports.libraryRoutes.get("/items", library.items);
exports.libraryRoutes.get("/artist/:id", library.artist);
exports.libraryRoutes.use((_req, res, next) => {
    if (res.locals.user)
        return next();
    res.sendStatus(401);
});
exports.libraryRoutes.get("/recent", library.recent);
exports.libraryRoutes.patch("/recent/:id", library.recordPlay);
exports.libraryRoutes.delete("/recent", library.clearRecent);
exports.libraryRoutes.get("/playlist/:id", library.playlist);
exports.libraryRoutes.post("/playlists", library.create);
exports.libraryRoutes.patch("/playlists/:id", library.change);
exports.libraryRoutes.delete("/playlists/:id", library.remove);
