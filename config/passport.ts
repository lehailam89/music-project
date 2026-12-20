import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import User from "../models/user.model";

const clientID = process.env.GOOGLE_CLIENT_ID?.trim();
const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
export const isLocalHost = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host);

function callbackUrl(): URL | undefined {
    const value = process.env.GOOGLE_CALLBACK_URL?.trim();
    if (!value || !URL.canParse(value)) return;
    const url = new URL(value);
    const local = isLocalHost(url.hostname);
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return;
    if (!["/auth/google/callback", "/user/google/callback"].includes(url.pathname)) return;
    if (url.search || url.hash || url.username || url.password) return;
    return url;
}

export const googleCallback = clientID && clientSecret ? callbackUrl() : undefined;

// Missing OAuth settings must not prevent email sign-in or the rest of the site from loading.
if (clientID && clientSecret && googleCallback) {
    passport.use(new GoogleStrategy({
        clientID, clientSecret, callbackURL: googleCallback.href
    }, async (_accessToken, _refreshToken, profile, done) => {
        try {
            const address = profile.emails?.find(item => item.verified === true);
            const email = address?.value.trim().toLowerCase();
            if (!email || !profile.id) return done(null, false, { reason: "unverified" });

            // A matching email alone does not prove ownership of an existing HaiLam account.
            let user = await User.findOne({ googleId: profile.id });
            if (!user) {
                const existing = await User.findOne({ email }).collation({ locale: "en", strength: 2 });
                if (existing && existing.googleId !== profile.id) {
                    return done(null, false, { reason: "conflict" });
                }

                user = await User.findOneAndUpdate({ googleId: profile.id }, {
                    $setOnInsert: {
                        email,
                        fullName: profile.displayName || email.split("@")[0],
                        avatar: profile.photos?.[0]?.value || ""
                    }
                }, { upsert: true, new: true });
            }
            if (!user || user.deleted || user.status !== "active") {
                return done(null, false, { reason: "inactive" });
            }
            done(null, user);
        } catch (error) {
            done(error);
        }
    }));
}

export default passport;
