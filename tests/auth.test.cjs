// Run with node tests/auth.test.cjs. No Google account or MongoDB connection required.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const express = require("express");
const cookieParser = require("cookie-parser");
const path = require("node:path");

const app = express();
const server = app.listen(0, "127.0.0.1");
let base, User, profile, accounts = [];
const request = (url, options) => fetch(base + url, { redirect: "manual", ...options });
const post = (url, body) => request(url, { method: "POST", body: new URLSearchParams(body) });
const cookie = (response, name) => response.headers.getSetCookie()
    .find(line => line.startsWith(name + "="))?.split(";")[0];

before(async () => {
    if (!server.listening) await once(server, "listening");
    base = "http://127.0.0.1:" + server.address().port;
    process.env.GOOGLE_CLIENT_ID = "test-id";
    process.env.GOOGLE_CLIENT_SECRET = "test-secret";
    process.env.GOOGLE_CALLBACK_URL = base + "/auth/google/callback";

    require("ts-node/register/transpile-only");
    const passport = require("../config/passport").default;
    const { userRoutes } = require("../routes/client/user.route");
    const { infoUser } = require("../middlewares/client/user.middleware");
    User = require("../models/user.model").default;
    // Keep the real Passport strategy, profile parser and Mongoose documents.
    const oauth = passport._strategy("google")._oauth2;
    oauth.getOAuthAccessToken = (code, params, done) => code === "bad"
        ? done(new Error("Provider failure")) : done(null, "access", null, {});
    oauth.get = (url, token, done) => done(null, JSON.stringify(profile));
    User.prototype.save = async function () {
        this.createdAt ??= new Date();
        this.updatedAt = new Date();
        if (!accounts.includes(this)) accounts.push(this);
        return this;
    };
    User.findOne = filter => {
        const account = accounts.find(row => Object.entries(filter).every(([k, v]) => row[k] === v));
        return Object.assign(Promise.resolve(account), {
            collation: () => Promise.resolve(account), select: () => Promise.resolve(account)
        });
    };
    User.create = data => new User(data).save();
    User.findOneAndUpdate = (filter, update) => User.create({ ...filter, ...update.$setOnInsert });
    app.set("view engine", "pug");
    app.set("views", path.resolve(__dirname, "../views"));
    app.use(express.urlencoded({ extended: true }), cookieParser(), passport.initialize(), infoUser);
    app.use("/auth", userRoutes);
    app.use("/user", userRoutes);
});
after(() => server.close());

async function start(from = "login") {
    const response = await request("/auth/google?from=" + from);
    const google = new URL(response.headers.get("location"));
    assert.equal(google.origin, "https://accounts.google.com");
    assert.equal(google.searchParams.get("redirect_uri"), process.env.GOOGLE_CALLBACK_URL);
    assert.equal(google.searchParams.get("scope"), "openid profile email");
    assert.match(response.headers.get("set-cookie"), /HttpOnly; SameSite=Lax/);
    const state = google.searchParams.get("state");
    assert.ok(state && state.length > 32);
    return (query = "code=ok") => request("/auth/google/callback?state=" + state + "&" + query,
        { headers: { cookie: cookie(response, "googleState") } });
}

test("login and registration pages include Google and email forms", async () => {
    for (const page of ["login", "register"]) {
        const html = await (await request("/user/" + page)).text();
        assert.ok(html.includes('action="/user/' + page + '"'));
        assert.ok(html.includes('href="/auth/google' + (page === "register" ? '?from=register' : '') + '"'));
        assert.match(html, /name="password"/);
        assert.equal(html.includes('name="fullName"'), page === "register");
    }
});

test("Google creates one account, signs in again, loads profile and logs out", async () => {
    profile = { sub: "123", name: "Listener", email: "Music@example.org", email_verified: true };
    const signUp = await (await start("register"))();
    assert.equal(signUp.headers.get("location"), "/topics");
    const token = cookie(signUp, "tokenUser");
    assert.match(token, /^tokenUser=[a-f0-9]{64}$/);
    const login = await (await start())();
    assert.equal(login.headers.get("location"), "/topics");
    assert.equal(accounts.length, 1);
    assert.equal(accounts[0].email, "music@example.org");
    const headers = { cookie: cookie(login, "tokenUser") };
    const info = await request("/user/info", { headers });
    assert.equal(info.status, 200);
    const profileHtml = await info.text();
    assert.match(profileHtml, /<h1>Listener<\/h1>/);
    assert.match(profileHtml, /href="\/user\/edit#phone"/);
    const edit = await request("/user/edit", { headers });
    assert.equal(edit.status, 200);
    const editHtml = await edit.text();
    assert.match(editHtml, /id="phone"/);
    assert.match(editHtml, /form="profile-edit" type="file" name="avatar"/);
    assert.match(editHtml, /action="\/user\/edit" method="post" enctype="multipart\/form-data"/);
    assert.equal(cookie(await request("/user/logout", { headers }), "tokenUser"), "tokenUser=");
});

test("Google rejects mismatched state, cancellation, failed exchange and unverified email", async () => {
    const invalid = await request("/auth/google/callback?code=test&state=wrong", {
        headers: { cookie: "googleState=login.different" }
    });
    assert.equal(invalid.headers.get("location"), "/user/login?google=expired");
    const cancelled = await (await start("register"))("error=access_denied");
    assert.equal(cancelled.headers.get("location"), "/user/register?google=cancelled");
    assert.match(await (await request(cancelled.headers.get("location"))).text(), /role="alert"/);
    const failed = await (await start())("code=bad");
    assert.equal(failed.headers.get("location"), "/user/login?google=failed");
    profile = { sub: "456", email: "other@example.org", email_verified: false };
    const refused = await (await start())();
    assert.equal(refused.headers.get("location"), "/user/login?google=unverified");
    assert.equal(cookie(refused, "tokenUser"), undefined);
});

test("Google refuses disabled accounts and does not merge by email", async () => {
    await User.create({ googleId: "disabled", status: "inactive" });
    await User.create({ email: "taken@example.org" });
    for (const [id, reason] of [["disabled", "inactive"], ["another", "conflict"]]) {
        profile = { sub: id, email: "taken@example.org", email_verified: true };
        const result = await (await start())();
        assert.equal(result.headers.get("location"), "/user/login?google=" + reason);
        assert.equal(cookie(result, "tokenUser"), undefined);
    }
});

test("email validation, signup, duplicate, login, and distinct session cookies", async () => {
    const data = { fullName: "Test", email: "Listener@Example.org", password: "test-password" };
    assert.equal((await post("/user/register", { ...data, password: "abc" })).status, 400);
    const created = await post("/user/register", { ...data, googleId: "ignored" });
    assert.equal(created.headers.get("location"), "/topics");
    const user = await User.findOne({ email: "listener@example.org" });
    assert.match(user.password, /^scrypt:/);
    assert.equal(user.googleId, undefined);
    assert.notEqual(new User().tokenUser, user.tokenUser);
    assert.equal((await post("/user/register", data)).status, 409);
    assert.equal((await post("/user/login", data)).headers.get("location"), "/topics");
    assert.equal((await post("/user/login", { ...data, password: "wrong" })).status, 401);
});

test("legacy accounts get an independent token and upgraded password", async () => {
    const data = { email: "legacy@example.org", password: "existing" };
    const account = await User.create({ email: data.email, password: require("md5")(data.password), tokenUser: "legacy" });
    const result = await post("/user/login", data);
    assert.match(cookie(result, "tokenUser"), /^tokenUser=[a-f0-9]{64}$/);
    assert.match(account.password, /^scrypt:/);
});
