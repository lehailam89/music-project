import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Request, Response } from "express";
import md5 from "md5";
import User from "../models/user.model";

const deriveKey = promisify(scrypt);

export async function hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString("hex");
    const key = await deriveKey(password, salt, 64) as Buffer;
    return `scrypt:${salt}:${key.toString("hex")}`;
}

export async function checkPassword(password: string, stored: string): Promise<boolean> {
    // Existing accounts are upgraded after a successful login.
    if (!stored.startsWith("scrypt:")) return md5(password) === stored;
    const [, salt, hash] = stored.split(":");
    if (!salt || !hash) return false;
    const actual = await deriveKey(password, salt, 64) as Buffer;
    const expected = Buffer.from(hash, "hex");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function cookieOptions(req: Request) {
    return {
        httpOnly: true,
        sameSite: "lax" as const,
        secure: req.secure || process.env.VERCEL === "1" || process.env.NODE_ENV === "production"
    };
}

export async function signIn(req: Request, res: Response, user: InstanceType<typeof User>, destination = "/topics") {
    // Older accounts can share the same token because the old default ran at schema creation.
    if (!/^[a-f0-9]{64}$/.test(user.tokenUser)) {
        user.tokenUser = randomBytes(32).toString("hex");
    }
    if (user.isModified()) await user.save();
    res.cookie("tokenUser", user.tokenUser, cookieOptions(req));
    res.redirect(destination);
}
