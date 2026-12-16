import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const node = process.execPath;
const temp = await mkdtemp(join(tmpdir(), "roook-test-"));
const db = join(temp, "games.sqlite");
const base = "http://127.0.0.1:8418";
let child;
async function start() {
  child = spawn(node, [fileURLToPath(new URL("../online/server.mjs", import.meta.url))], {
    stdio: "inherit",
    env: { ...process.env, CHESS_PORT: "8418", CHESS_ORIGIN: base, CHESS_DATABASE: db },
  });
  for (let i=0; i<30; i++) {
    await new Promise(resolve => setTimeout(resolve, 50));
    try { if ((await fetch(base + "/api/online/health")).ok) return; } catch {}
  }
  throw Error("Server failed to start");
}
async function stop() {
  if (!child || child.exitCode !== null) return;
  const exited = once(child, "exit");
  child.kill();
  await exited;
}
async function call(path, details, cookie, origin=base) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (details) Object.assign(headers, {origin, "content-type":"application/json"});
  const res = await fetch(base + "/api/online" + (path === "/recent" ? "" : "/rooms") + path, { method: details ? "POST" : "GET", headers, body: details ? JSON.stringify(details) : undefined });
  return { status: res.status, data: await res.json(), cookie: res.headers.get("set-cookie")?.split(";")[0] };
}
try {
  await start();
  const importGame = (id, origin=base) => fetch(base + "/api/online/chesscom", {
    method: "POST",
    headers: {origin, "content-type":"application/json"},
    body: JSON.stringify({id}),
  });
  assert.equal((await importGame("188338997002", "https://other.invalid")).status,403);
  for (const id of ["https://www.chess.com/game/live/1", "1/2", "1?x", null, 123, ""]) {
    assert.equal((await importGame(id)).status,400);
  }
  const avatar = (username, origin=base) => fetch(base + "/api/online/chesscom/avatar", {
    method: "POST",
    headers: {origin, "content-type":"application/json"},
    body: JSON.stringify({username}),
  });
  assert.equal((await avatar("gothamchess", "https://other.invalid")).status,403);
  for (const username of ["https://example.com", "../player", "a?b", "abc xyz", "", null, 123]) {
    assert.equal((await avatar(username)).status,400);
  }
  console.log("Chess.com imports and avatars validate the origin, game ID and username.");
  assert.equal((await call("", {name:"No", minutes:3, increment:0}, undefined, "https://other.invalid")).status, 403);
  const a = await call("", {name:"Alice", side:"white", minutes:3, increment:2, public:true});
  assert.equal(a.status, 201);
  assert.equal(a.data.ratings, "off");
  assert.equal(a.data.side, "w");
  assert.equal((await call("")).data.length, 1);
  const room = "/" + a.data.id;
  const b = await call(room + "/join", {name:"Bob"});
  assert.equal(b.data.side, "b");
  assert.equal(b.data.active, true);
  assert.equal(b.data.ratings, "off");
  assert.equal((await call(room+"/ratings",{ratings:"mine"})).status,403);
  assert.equal((await call(room+"/ratings",{ratings:"bad"},a.cookie)).status,400);
  const own = (await call(room+"/ratings",{ratings:"mine"},a.cookie)).data;
  assert.equal(own.revision,b.data.revision+1);
  assert.equal(own.ratings,"mine");
  assert.equal((await call(room,null,b.cookie)).data.ratings,"mine");
  assert.equal((await call(room+"/ratings",{ratings:"both"},b.cookie)).data.ratings,"both");
  assert.equal((await call(room,null,a.cookie)).data.ratings,"both");
  assert.equal((await call(room+"/ratings",{ratings:"off"},b.cookie)).data.ratings,"off");
  assert.equal((await call(room+"/ratings",{ratings:"mine"},a.cookie)).data.ratings,"mine");
  assert.equal((await call(room + "/join", {name:"Carol"})).status, 409);
  assert.equal((await call(room + "/move", {uci:"e7e5", ply:0}, b.cookie)).status, 409);
  assert.equal((await call(room + "/move", {uci:"e2e5", ply:0}, a.cookie)).status, 400);
  assert.equal((await call(room+"/hint",{ply:0},a.cookie)).status,403);
  const first = await call(room + "/move", {uci:"e2e4", ply:0}, a.cookie);
  assert.deepEqual(first.data.moves, ["e4"]);
  assert(first.data.clocks.w > 180000);
  assert.equal((await call(room + "/move", {uci:"e7e5", ply:0}, b.cookie)).status, 409);
  const second = await call(room + "/move", {uci:"e7e5", ply:1}, b.cookie);
  assert.deepEqual(second.data.moves, ["e4", "e5"]);
  assert.equal((await call(room+"/chat", {text:"Good luck!"}, b.cookie)).status,404);
  assert(!("chat" in second.data));
  const before = await call(room, null, a.cookie);
  assert.equal(before.data.side, "w");
  await stop();
  await start();
  const after = await call(room, null, b.cookie);
  assert.deepEqual(after.data.moves, ["e4", "e5"]);
  assert.equal(after.data.side, "b");
  assert.equal(after.data.ratings,"mine");
  assert(!("chat" in after.data));
  const testDb = new DatabaseSync(db);
  testDb.prepare("UPDATE rooms SET white_ms = 1, clock_at = ? WHERE id = ?").run(Date.now() - 300, a.data.id);
  testDb.close();
  assert.equal((await call(room + "/clock", {}, a.cookie)).data.result, "0-1");
  assert(!("chat" in (await call(room)).data));
  assert.equal((await call("/recent",null,a.cookie)).data[0].id,a.data.id);
  assert.deepEqual((await call("/recent")).data,[]);
  assert.equal((await call(room+"/ratings",{ratings:"off"},a.cookie)).status,409);
  const offer = await call(room+"/rematch",{},a.cookie);
  assert.equal(offer.data.rematchOffer,"w");
  const rematch = await call(room+"/rematch",{},b.cookie);
  assert.ok(rematch.data.rematchId);
  const next = "/" + rematch.data.rematchId;
  assert.equal((await call(next,null,a.cookie)).data.side,"b");
  assert.equal((await call(next,null,a.cookie)).data.ratings,"mine");
  assert.equal((await call(next+"/draw",{})).status,403);
  assert.equal((await call(next+"/draw",{},b.cookie)).data.drawOffer,"w");
  assert.equal((await call(next+"/decline",{},a.cookie)).data.drawOffer,null);
  assert.equal((await call(next+"/draw",{},a.cookie)).data.drawOffer,"b");
  assert.equal((await call(next+"/draw",{},b.cookie)).data.result,"1/2-1/2");
  const custom = await call("",{name:"Alice",side:"black",minutes:5,increment:0,fen:"8/8/8/8/8/5kq1/8/7K b - - 0 1"},a.cookie);
  assert.equal(custom.data.black,"Alice");
  const match = "/"+custom.data.id;
  await call(match+"/join",{name:"White"},b.cookie);
  assert.equal((await call(match+"/move",{uci:"g3g2",ply:0},a.cookie)).data.reason,"checkmate");
  console.log("Guest history, no chat endpoint, draw, rematch, custom mate passed.");
  const cheat = await call("",{name:"A",side:"white",minutes:5,increment:0,public:true,cheat:true},a.cookie);
  const url = "/"+cheat.data.id;
  assert.equal(cheat.data.cheat,true);
  assert.equal((await call("")).data.find(x=>x.id===cheat.data.id).cheat,1);
  assert.equal((await call(url+"/join",{name:"B"},b.cookie)).status,409);
  assert.equal((await call(url+"/join",{name:"B",cheat:true},b.cookie)).status,200);
  assert.equal((await call(url+"/hint",{ply:0})).status,403);
  assert.equal((await call(url+"/hint",{ply:0},b.cookie)).status,409);
  assert.equal((await call(url+"/guess",{count:0},a.cookie)).status,409);
  const beforeHint = (await call(url,null,b.cookie)).data;
  for(let n=0;n<2;n++)assert.equal((await call(url+"/hint",{ply:0},a.cookie)).status,200);
  const afterHint = (await call(url,null,b.cookie)).data;
  delete beforeHint.clocks;delete afterHint.clocks;
  assert.deepEqual(beforeHint,afterHint);
  await call(url+"/move",{ply:0,uci:"e2e4"},a.cookie);
  await call(url+"/move",{ply:1,uci:"c7c5"},b.cookie);
  assert.equal((await call(url+"/hint",{ply:0},a.cookie)).status,409);
  await call(url+"/hint",{ply:2},a.cookie);
  const ended = await call(url+"/resign",{},a.cookie);
  assert.deepEqual(ended.data.scorecard.totals,{w:1,b:1});
  assert.equal((await call(url+"/guess",{count:2},a.cookie)).status,400);
  assert.equal((await call(url+"/guess",{count:0})).status,403);
  const firstGuess = await call(url+"/guess",{count:0},a.cookie);
  assert.equal(firstGuess.data.scorecard.reveal,undefined);
  assert.equal((await call(url+"/guess",{count:1},a.cookie)).status,409);
  await stop();await start();
  assert.equal((await call(url,null,b.cookie)).data.scorecard.reveal,undefined);
  const revealed = await call(url+"/guess",{count:1},b.cookie);
  assert.deepEqual(revealed.data.scorecard.reveal,{used:{w:1,b:0},guesses:{w:0,b:1}});
  assert.equal((await call(url)).data.scorecard,null);
  await call(url+"/rematch",{},a.cookie);
  const again=await call(url+"/rematch",{},b.cookie);
  const fresh=(await call("/"+again.data.rematchId,null,b.cookie)).data;
  assert.equal(fresh.cheat,true);assert.equal(fresh.scorecard,null);
  const blackStart = await call("",{name:"A",side:"black",minutes:5,increment:0,cheat:true,fen:"8/8/8/8/8/5kq1/8/7K b - - 0 1"},a.cookie);
  const blackRoom="/"+blackStart.data.id;
  await call(blackRoom+"/join",{name:"B",cheat:true},b.cookie);
  await call(blackRoom+"/hint",{ply:0},a.cookie);
  const mate=await call(blackRoom+"/move",{ply:0,uci:"g3g2"},a.cookie);
  assert.deepEqual(mate.data.scorecard.totals,{w:0,b:1});
  console.log("Cheat Chess: consent, turn, private hints, deduplication, unplayed hints, locked guesses, restart, reveal, rematch and black-first mate passed.");
  const unlimited = {ratings:"mine",name:"A",side:"white",minutes:0,increment:0,public:true};
  assert.equal((await call("", {...unlimited,increment:1},a.cookie)).status,400);
  const free = await call("",unlimited,a.cookie);
  const freePath = "/" + free.data.id;
  assert.equal(free.data.untimed,true);
  assert.equal((await call("")).data.find(x=>x.id===free.data.id).initialMs,0);
  assert.equal((await call(freePath+"/join",{name:"B"},b.cookie)).data.active,true);
  assert.equal((await call(freePath,null,b.cookie)).data.ratings,"mine");
  console.log("Shared move ratings, both players, spectator restrictions, restart and rematch passed.");
  const ages = new DatabaseSync(db);
  ages.prepare("UPDATE rooms SET clock_at=? WHERE id=?").run(Date.now()-86400000,free.data.id);
  ages.close();
  assert.equal((await call(freePath+"/clock",{},a.cookie)).data.result,null);
  assert.deepEqual((await call(freePath+"/move",{ply:0,uci:"e2e4"},a.cookie)).data.moves,["e4"]);
  await call(freePath+"/resign",{},b.cookie);
  await call(freePath+"/rematch",{},a.cookie);
  const replay = (await call(freePath+"/rematch",{},b.cookie)).data.rematchId;
  assert.equal((await call("/"+replay,null,a.cookie)).data.untimed,true);
  assert.equal((await call("/"+replay+"/move",{ply:0,uci:"d2d4"},b.cookie)).data.active,true);
  console.log("Untimed games, late move and untimed rematch passed.");
  console.log("Online API: legal moves, turn and ply enforcement, origin protection, clock and recovery after restart passed.");
} finally {
  await stop();
  await rm(temp, { recursive: true, force: true });
}
