const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const express = require("express");
require("ts-node/register/transpile-only");
const adminRoutes = require("../routes/admin/index.route").default;
const Account = require("../models/account.model").default;
const Role = require("../models/role.model").default;
const User = require("../models/user.model").default;
const Singer = require("../models/singer.model").default;
const Song = require("../models/songs.model").default;
const cloud = require("../helpers/uploadToCloudinary");

const app = express();
app.set("view engine", "pug");
app.locals.prefixAdmin = "admin";
app.use(express.urlencoded({ extended: true }), require("method-override")("_method"), require("cookie-parser")());
app.use(require("express-session")({ secret: "test-only", resave: false, saveUninitialized: false }));
app.use(require("express-flash")());
adminRoutes(app);

let server, base, listener, singer;
const get = (path, options) => fetch(base + path, { redirect: "manual", headers: { cookie: "token=test" }, ...options });
function save(section, id, fields, image) {
    const body = new FormData();
    for (const [key, value] of Object.entries(fields)) body.set(key, value);
    if (image) body.set("avatar", image, "avatar.png");
    return get(`/${section}/edit/${id}?_method=PATCH`, { method: "POST", body });
}

before(async () => {
    // Exercise the real routes, auth middleware, Mongoose queries and templates without a live database.
    Account.collection.findOne = async () => ({ fullName: "Admin" });
    Role.collection.findOne = async () => null;
    Song.collection.countDocuments = async filter => filter.singerId === String(singer._id) ? 3 : 0;
    for (const model of [Singer, User]) {
        const current = () => model === User ? listener : singer;
        const matches = filter => filter.deleted === false && !current().deleted && String(filter._id) === String(current()._id);
        model.collection.find = () => ({ toArray: async () => [{ ...current() }] });
        model.collection.findOne = async filter => {
            if (filter.email) {
                assert.equal(String(filter._id.$ne), String(listener._id));
                return filter.email === "taken@example.org" ? { _id: singer._id } : null;
            }
            return matches(filter) ? { ...current() } : null;
        };
        model.collection.updateOne = async (filter, update) => {
            assert.ok(matches(filter));
            Object.assign(current(), update.$set);
            return { matchedCount: 1 };
        };
    }
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    base = "http://127.0.0.1:" + server.address().port + "/admin";
});
after(() => server.close());
beforeEach(() => {
    listener = new User({
        fullName: "Người nghe", email: "user@example.org", phone: "0901234567",
        avatar: "https://example.org/user.png", password: "private-password", tokenUser: "private-token"
    }).toObject();
    singer = new Singer({ fullName: "Ca sĩ", status: "active" }).toObject();
    cloud.uploadToCloudinary = async () => "http://res.cloudinary.com/test/photo.png";
});

test("admin login is required and missing or deleted profiles are handled", async () => {
    const anonymous = await get("/users/edit/" + listener._id, { headers: {} });
    assert.equal(anonymous.headers.get("location"), "/admin/auth/login");
    singer.deleted = true;
    assert.equal((await get("/singers/detail/" + singer._id)).headers.get("location"), "/admin/singers");
    assert.equal((await get("/users/edit/invalid")).headers.get("location"), "/admin/users");
    assert.equal((await save("singers", singer._id, { fullName: "Changed", status: "active" })).headers.get("location"), "/admin/singers");
    assert.equal(singer.fullName, "Ca sĩ");
});

test("lists, details and edit forms show the correct profile and avatar", async () => {
    for (const [section, profile] of [["singers", singer], ["users", listener]]) {
        for (const path of ["", "/detail/" + profile._id, "/edit/" + profile._id]) {
            const response = await get("/" + section + path);
            assert.equal(response.status, 200);
            const html = await response.text();
            assert.ok(html.includes(profile.fullName));
            assert.ok(html.includes(`/admin/${section}/edit/${profile._id}`));
            assert.match(html, /person-avatar/);
            if (section === "users") assert.ok(html.includes(listener.avatar));
            if (path.startsWith("/edit")) assert.match(html, /_method=PATCH/);
            if (section === "singers" && path.startsWith("/detail")) assert.match(html, /<dd>3<\/dd>/);
            assert.doesNotMatch(html, /private-password|private-token/);
        }
    }
});

test("editing a listener keeps the old photo and ignores unrelated fields", async () => {
    const result = await save("users", listener._id, {
        fullName: "  Lâm  ", status: "inactive", email: "LAM@example.org", phone: "0987654321",
        avatar: "ignored", tokenUser: "ignored", password: "ignored", deleted: "true"
    });
    assert.equal(result.headers.get("location"), "/admin/users/detail/" + listener._id);
    assert.equal(listener.fullName, "Lâm");
    assert.equal(listener.status, "inactive");
    assert.equal(listener.phone, "0987654321");
    assert.equal(listener.email, "lam@example.org");
    assert.equal(listener.avatar, "https://example.org/user.png");
    assert.equal(listener.tokenUser, "private-token");
    assert.equal(listener.password, "private-password");
    assert.equal(listener.deleted, false);
});

test("both forms accept a replacement image and save the updated profile", async () => {
    for (const [section, profile] of [["singers", singer], ["users", listener]]) {
        const fields = { fullName: "Tên mới", status: "active", email: listener.email };
        const result = await save(section, profile._id, fields, png());
        assert.equal(result.headers.get("location"), `/admin/${section}/detail/${profile._id}`);
        assert.equal(profile.avatar, "https://res.cloudinary.com/test/photo.png");
        assert.equal(profile.fullName, "Tên mới");
        assert.ok((await (await get("/" + section + "/detail/" + profile._id)).text()).includes("Tên mới"));
    }
});

function png() {
    const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
    return new Blob([bytes], { type: "image/png" });
}

test("invalid fields, duplicate email and failed image uploads never change the record", async () => {
    const fields = { fullName: "Test", status: "active", email: listener.email };
    for (const invalid of [{ fullName: " " }, { status: "other" }, { email: "bad" }, { phone: "abc" }]) {
        assert.equal((await save("users", listener._id, { ...fields, ...invalid })).status, 400);
    }
    assert.equal((await save("users", listener._id, { ...fields, email: "Taken@example.org" })).status, 409);
    const invalidImage = new Blob(["bad"], { type: "image/png" });
    assert.equal((await save("users", listener._id, fields, invalidImage)).status, 400);
    cloud.uploadToCloudinary = async () => { throw new Error("offline"); };
    assert.equal((await save("users", listener._id, fields, png())).status, 502);
    assert.equal(listener.fullName, "Người nghe");
    assert.equal(listener.avatar, "https://example.org/user.png");
});
