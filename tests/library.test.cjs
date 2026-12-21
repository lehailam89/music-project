const { test, before, after, beforeEach } = require("node:test");
const { once } = require("node:events");
const assert = require("node:assert/strict");
const express = require("express");
require("ts-node/register/transpile-only");
const { libraryRoutes } = require("../routes/client/library.route");
const { homeRoutes } = require("../routes/client/home.route");
const { favoriteSongRoutes } = require("../routes/client/favorite-song.route");
const User = require("../models/user.model").default;
const Song = require("../models/songs.model").default;
const Singer = require("../models/singer.model").default;
const Topic = require("../models/topic.model").default;
const singer = new Singer({ fullName: "Đông", status: "active" }).toObject();
const tracks = ["Một", "Hai"].map((title, i) => new Song({
    title, status: "active", slug: "song-" + i, singerId: String(singer._id), audio: "https://example.org/song.mp3"
}).toObject());
let server, base, listeners;
const app = express();
app.set("view engine", "pug");
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
    res.locals.user = listeners[req.get("x-viewer")];
    next();
});
app.use("/library", libraryRoutes);
app.use("/favorite-songs", favoriteSongRoutes);
app.use("/", homeRoutes);

const request = (path, method = "GET", data, viewer = "one") => fetch(base + path, {
    method, headers: { "x-viewer": viewer }, body: data && new URLSearchParams(data)
});
const cursor = data => ({ toArray: async () => data });
before(async () => {
    // Stub only database operations, preserving the schema, HTTP handlers and Pug views.
    Topic.collection.find = () => cursor([{ title: "Nhạc trẻ", slug: "nhac-tre" }]);
    Singer.collection.find = () => cursor([singer]);
    Singer.collection.findOne = async () => singer;
    Song.collection.aggregate = () => cursor([{ _id: String(singer._id), count: 2 }]);
    Song.collection.find = filter => cursor(tracks.filter(song =>
        !filter._id || filter._id.$in.some(id => id.equals(song._id))));
    Song.collection.findOne = async filter => tracks.find(song => song._id.equals(filter._id));
    User.collection.updateOne = async (filter, update) => {
        const user = Object.values(listeners).find(item => item._id.equals(filter._id));
        assert.ok(user && filter.deleted === false && filter.status === "active");
        const list = user.playlists.id(filter["playlists._id"]);
        if (Array.isArray(update)) {
            const [ids, n] = update[0].$set.recentMusic.$slice;
            const id = ids.$concatArrays[0][0];
            user.recentMusic = [id, ...user.recentMusic.filter(item => !item.equals(id))].slice(0, n);
        } else if (update.$push) user.playlists.push(update.$push.playlists);
        else if (update.$pull?.playlists) user.playlists.pull(update.$pull.playlists._id);
        else if (update.$addToSet) list.songs.addToSet(update.$addToSet["playlists.$.songs"]);
        else if (update.$pull) list.songs.pull(update.$pull["playlists.$.songs"]);
        else if (update.$set.recentMusic) user.recentMusic = [];
        else if ("playlists.$.pinned" in update.$set) list.pinned = update.$set["playlists.$.pinned"];
        else list.name = update.$set["playlists.$.name"];
        return { matchedCount: 1 };
    };
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    base = "http://127.0.0.1:" + server.address().port;
});
beforeEach(() => {
    listeners = { one: new User({ fullName: "Lâm", favoriteMusic: [tracks[1]._id] }), two: new User() };
});
after(() => server.close());

test("home and public artist pages have real tracks and only one persistent audio player", async () => {
    for (const viewer of ["guest", "one"]) {
        const html = await (await request("/", "GET", null, viewer)).text();
        assert.equal((html.match(/<audio/g) || []).length, 1);
        assert.ok(html.includes("Chào Lâm") === (viewer === "one"));
        assert.match(html, /href="\/songs\/nhac-tre"/);
        assert.match(html, /Mới lên sóng/);
        assert.ok(html.includes('data-play="' + tracks[0]._id + '"'));
        assert.ok(!html.includes(listeners.one.tokenUser));
    }
    const artist = await request("/library/artist/" + singer._id, "GET", null, "guest");
    assert.match(await artist.text(), /<h1>Đông<\/h1>/);
    assert.match(await (await request("/favorite-songs")).text(), /<strong>Hai<\/strong>/);
});

test("playlist mutations stay with their owner, with pin, rename and unique tracks", async () => {
    const creation = await request("/library/playlists", "POST", { name: "  Nhạc tối  ", song: tracks[1]._id });
    assert.equal(creation.status, 201);
    const { id } = await creation.json();
    const path = "/library/playlists/" + id;
    const page = "/library/playlist/" + id;
    const list = listeners.one.playlists.id(id);
    assert.equal(list.name, "Nhạc tối");
    assert.equal((await request(page, "GET", null, "two")).status, 404);
    assert.equal((await request(path, "DELETE", null, "two")).status, 404);
    assert.equal((await request(path, "PATCH", { action: "pin" }, "two")).status, 404);
    for (const action of ["add", "add", "pin", "rename"]) {
        const response = await request(path, "PATCH", { action, name: "<Chill>", song: tracks[0]._id });
        assert.equal(response.status, 204);
    }
    assert.equal(list.songs.length, 2);
    assert.ok(list.pinned);
    const sidebar = await (await request("/library/items")).text();
    assert.match(sidebar, /&lt;Chill&gt;/);
    assert.match(sidebar, /data-pinned="true"/);
    const html = await (await request(page)).text();
    assert.ok(html.indexOf("<strong>Hai</strong>") < html.indexOf("<strong>Một</strong>"));
    await request(path, "PATCH", { action: "remove", song: tracks[0]._id });
    assert.equal(list.songs.length, 1);
    assert.equal((await request(path, "DELETE")).status, 204);
    assert.equal((await request(page)).status, 404);
});

test("history is personal, de-duplicated, ordered and clearable", async () => {
    for (const n of [0, 1, 0]) {
        assert.equal((await request("/library/recent/" + tracks[n]._id, "PATCH")).status, 204);
    }
    assert.deepEqual([...listeners.one.recentMusic].map(String), tracks.map(t => String(t._id)));
    assert.equal(listeners.two.recentMusic.length, 0);
    assert.match(await (await request("/")).text(), /<h2>Nghe gần đây<\/h2>/);
    assert.equal((await request("/library/recent", "DELETE")).status, 204);
    assert.equal(listeners.one.recentMusic.length, 0);
});

test("guests and malformed inputs cannot write to playlists or history", async () => {
    assert.equal((await request("/library/playlists", "POST", { name: "test" }, "guest")).status, 401);
    assert.equal((await request("/library/recent", "DELETE", null, "guest")).status, 401);
    assert.equal((await request("/library/recent/bad-id", "PATCH")).status, 404);
    for (const name of ["  ", "a".repeat(81)]) {
        assert.equal((await request("/library/playlists", "POST", { name })).status, 400);
    }
    assert.equal(listeners.one.playlists.length, 0);
});
