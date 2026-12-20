import { RequestHandler } from "express";
import multer from "multer";

const upload = multer({
    limits: { files: 1, fileSize: 5 * 1024 * 1024, fields: 10, fieldSize: 4096 }
}).single("avatar");

function isImage({ mimetype, buffer }: Express.Multer.File) {
    switch (mimetype) {
        case "image/jpeg":
            return buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
        case "image/png":
            return buffer.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
        case "image/webp":
            return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
        default:
            return false;
    }
}

export const parseAvatar: RequestHandler = (req, res, next) => {
    upload(req, res, error => {
        if (error || (req.file && !isImage(req.file))) {
            res.locals.avatarError = "Vui lòng chọn một ảnh JPG, PNG hoặc WebP không quá 5 MB.";
        }
        next();
    });
};
