// Run offline with Node 22 using Chesskit's installed TypeScript and React.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const root = path.resolve(__dirname, "../chesskit");
const app = Module.createRequire(path.join(root, "package.json"));
const ts = app("typescript");
const resolve = Module._resolveFilename;
Module._resolveFilename = function (name, ...rest) {
  return resolve.call(
    this,
    name.startsWith("@/") ? path.join(root, "src", name.slice(2)) : name,
    ...rest,
  );
};
require.extensions[".ts"] = require.extensions[".tsx"] = (mod, file) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  });
  mod._compile(outputText, file);
};
const { arrowPath } = app("@/components/board/arrowPath");
const { rankLines, parseEvaluationResults } = app(
  "@/lib/engine/helpers/parseResults",
);
const { Chess, SQUARES } = app("chess.js");
let knights = 0;
for (const from of SQUARES)
  for (const to of SQUARES)
    for (const flipped of [false, true]) {
      const d = arrowPath(from, to, flipped);
      if (from === to) {
        assert.equal(d, "");
        continue;
      }
      const dx = Math.abs(from.charCodeAt(0) - to.charCodeAt(0)),
        dy = Math.abs(from[1] - to[1]);
      if (dx === 2 && dy === 1) {
        assert.match(d, /H\d+ V\d+$/);
        knights++;
      } else if (dx === 1 && dy === 2) {
        assert.match(d, /V\d+ H\d+$/);
        knights++;
      } else assert.match(d, / L/);
    }
assert.equal(knights, 672);
assert.equal(arrowPath("g1", "f3", false), "M650 750 V550 H574");
assert.equal(arrowPath("g1", "f3", true), "M150 50 V250 H226");
const game = new Chess();
for (const side of ["w", "b"]) {
  const first = side === "w" ? "e2e4" : "e7e5";
  const other = side === "w" ? "g1f3" : "g8f6";
  const result = parseEvaluationResults(
    [
      "info depth 14 multipv 1 score cp -32 pv " + other,
      "info depth 14 multipv 2 score cp 81 pv " + first,
      "bestmove " + first,
    ],
    game.fen(),
  );
  assert.equal(result.lines[0].pv[0], first);
  assert.equal(result.lines[0].multiPv, 1);
  assert.equal(result.lines[0].cp, side === "w" ? 81 : -81);
  assert.equal(rankLines(result.lines.reverse(), side)[0].pv[0], first);
  game.move(first);
}
assert.deepEqual(
  rankLines([{ mate: 2 }, { mate: -5 }, { cp: 80 }, { mate: -2 }], "b").map(
    (l) => l.mate,
  ),
  [-2, -5, undefined, 2],
);
const { createElement: h } = app("react");
const { renderToStaticMarkup: render } = app("react-dom/server");
const { atom } = app("jotai");
const { ThemeProvider, createTheme, Box } = app("@mui/material");
const { boardLayout } = app("@/components/Workspace");
// Next replaces this font import at compile time. No font files are needed for markup tests.
require.cache[app.resolve("next/font/local")] = {
  loaded: true,
  exports: () => ({ className: "chess-font" }),
};
const { MoveList } = app(
  "@/sections/analysis/panelBody/classificationTab/movesPanel",
);
const { useOnlineGrades } = app("@/sections/online/useOnlineGrades");
const BoardControls = app("@/components/BoardControls").default;
const BoardSurface = app("@/components/board/BoardSurface").default;
const PlayerHeader = app("@/components/board/playerHeader").default;
function grades({ side }) {
  const { moves, grades } = useOnlineGrades(game, "demo", side, 2);
  return h(MoveList, { moves, grades, ply: 2, onSelect: () => {} });
}
function markup(component, props) {
  return render(
    h(ThemeProvider, { theme: createTheme() }, h(component, props)),
  );
}
for (const side of ["w", "b", "both", "off"]) {
  const html = markup(grades, { side });
  assert.equal(
    html.match(/data-move-grade="opening"/g)?.length ?? 0,
    side === "both" ? 2 : side === "off" ? 0 : 1,
  );
  assert.match(html, /title="e4"/);
  assert.match(html, /title="e5"/);
  if (side === "b")
    assert.ok(html.indexOf("data-move-grade") > html.indexOf('title="e5"'));
  if (side === "w")
    assert.ok(html.indexOf("data-move-grade") < html.indexOf('title="e5"'));
}
const surface = markup(BoardSurface, {
  position: game.fen(),
  boardWidth: 480,
  boardOrientation: "white",
  customArrows: [["g1", "f3", "#258750"]],
  replies: [{ pv: ["g1f3", "g8f6"], multiPv: 1 }],
});
assert.match(surface, /data-arrow="engine" d="M650 750 V550 H586"/);
assert.match(surface, /data-arrow="reply" d="M650 50 V250 H572"/);
const { PresetPicker } = app("@/components/board/BoardSettings");
const { boardPresets, squareColors } = app("@/components/board/presets");
const { boardPresetAtom, contrastAtom, pieceSetAtom } = app(
  "@/components/board/states",
);
const { createStore, Provider } = app("jotai");
{
  const { getSquareRenderer } = app("@/components/board/squareRenderer");
  const { showMoveBadgesAtom, showLegalMovesAtom } = app(
    "@/components/board/states",
  );
  const state = createStore();
  const currentPositionAtom = atom({
    lastMove: { from: "e2", to: "e4" },
    eval: { lines: [], moveClassification: "opening" },
  });
  const Cell = getSquareRenderer({
    currentPositionAtom,
    clickedSquaresAtom: atom([]),
    playableSquaresAtom: atom(["e3", "e4"]),
  });
  const draw = (square) =>
    markup(Provider, {
      store: state,
      children: h(Cell, { square, style: { width: 50, height: 50 } }),
    });
  assert.equal(state.get(showLegalMovesAtom), true);
  assert.match(draw("e3"), /data-legal-move="e3"/);
  assert.doesNotMatch(draw("d3"), /data-legal-move/);
  state.set(showLegalMovesAtom, false);
  assert.doesNotMatch(draw("e3"), /data-legal-move/);
  assert.equal(state.get(showMoveBadgesAtom), true);
  assert.match(draw("e4"), /data-move-grade="opening"/);
  assert.doesNotMatch(draw("e2"), /data-move-grade/);
  assert.match(draw("e4"), /pointer-events:none/);
  state.set(showMoveBadgesAtom, false);
  state.set(showLegalMovesAtom, true);
  assert.match(draw("e4"), /data-legal-move="e4"/);
  assert.doesNotMatch(draw("e4"), /data-move-grade/);
  assert.match(
    markup(Provider, {
      store: state,
      children: h(app("@/sections/engineSettings/arrowOptions").default),
    }),
    /Show move badges on board/,
  );
  assert.match(
    markup(Provider, { store: state, children: h(grades, { side: "both" }) }),
    /data-move-grade="opening"/,
  );
  state.set(showMoveBadgesAtom, true);
  state.set(currentPositionAtom, { lastMove: { from: "e2", to: "e4" } });
  assert.doesNotMatch(draw("e4"), /data-move-grade/);
  console.log(
    "Legal move dots, destination badge, independent visibility, history and ungraded moves passed.",
  );
}

{
  const {
    freeStep,
    freeMoveAtom,
    freeLineAtom,
    appendFreeMovesAtom,
    navigateFreeAtom,
  } = app("@/sections/analysis/freeMove");
  const { boardAtom, gameAtom } = app("@/sections/analysis/states");
  const state = createStore();
  const play = (from, to, promotion) =>
    state.set(appendFreeMovesAtom, [{ from, to, promotion }]);
  const jump = (index) => state.set(navigateFreeAtom, index);
  const position = () => state.get(boardAtom);
  assert.equal(state.get(freeMoveAtom), false);
  assert.equal(play("e7", "e5"), false);
  const imported = new Chess();
  imported.loadPgn("1. e4 e5 2. Nf3 *");
  const pgn = imported.pgn();
  state.set(gameAtom, imported);
  const original = new Chess();
  original.move("e4");
  state.set(boardAtom, original);
  state.set(freeMoveAtom, true);
  assert.ok(play("d2", "d4"));
  assert.equal(
    state.get(freeLineAtom).steps.at(-1).legal.before.split(" ")[1],
    "w",
  );
  assert.equal(position().turn(), "b");
  assert.ok(play("a1", "c5"));
  assert.equal(state.get(freeLineAtom).steps.at(-1).legal, undefined);
  assert.equal(position().get("c5").type, "r");
  assert.equal(position().getCastlingRights("w").q, false);
  assert.equal(position().getCastlingRights("w").k, true);
  assert.equal(play("c5", "e8"), false);
  assert.equal(play("c5", "c5"), false);
  assert.equal(play("c5", "b2"), false);
  assert.ok(play("c5", "b7"));
  assert.equal(position().get("b7").color, "w");
  const html = markup(Provider, {
    store: state,
    children: h(
      app("@/sections/analysis/panelBody/classificationTab/movesPanel").default,
    ),
  });
  assert.equal(html.match(/<button /g).length, 4);
  assert.match(html, /title="c5xb7"/);
  const last = position().fen();
  jump(0);
  assert.equal(position().fen(), new Chess().fen());
  jump(4);
  assert.equal(position().fen(), last);
  jump(2);
  state.set(freeMoveAtom, false);
  assert.equal(play("d4", "d5"), false);
  assert.equal(play("a8", "c3"), false);
  assert.ok(
    state.set(appendFreeMovesAtom, [
      { from: "e7", to: "e5" },
      { from: "g1", to: "f3" },
    ]),
  );
  assert.equal(state.get(freeLineAtom).steps.length, 4);
  assert.equal(position().get("f3").type, "n");
  jump("return");
  assert.equal(position(), original);
  assert.equal(state.get(freeLineAtom), null);
  assert.equal(state.get(gameAtom).pgn(), pgn);
  state.set(freeMoveAtom, true);
  state.set(boardAtom, new Chess());
  assert.ok(play("b8", "c6"));
  assert.ok(play("c6", "b4"));
  assert.equal(position().turn(), "w");
  assert.equal(position().get("b4").color, "b");
  const edit = (fen, from, to, promotion) =>
    new Chess(freeStep(new Chess(fen), { from, to, promotion }, true).after);
  const castle = edit("4k2r/8/8/8/8/8/8/4K3 w k - 0 1", "e8", "g8");
  assert.equal(castle.get("f8").type, "r");
  assert.equal(castle.get("g8").type, "k");
  assert.equal(
    edit("4k3/8/8/8/8/8/p7/4K3 w - - 0 1", "a2", "a1", "n").get("a1").type,
    "n",
  );
  assert.equal(
    edit("4k3/8/8/8/8/8/P7/4K3 b - - 0 1", "a2", "c8", "b").get("c8").type,
    "b",
  );
  assert.equal(
    edit("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2", "e5", "d6").get("d5"),
    undefined,
  );
  assert.equal(
    freeStep(
      new Chess("4k3/8/8/8/8/8/8/4K3 b - - 0 1"),
      { from: "e1", to: "e7" },
      true,
    ),
    null,
  );
  console.log(
    "Free move, history, restoring PGN, castling, promotion, captures and turn enforcement passed.",
  );
}
const store = createStore();
assert.equal(store.get(boardPresetAtom).id, "mono");
assert.equal(new Set(boardPresets.map((p) => p.id)).size, 6);
const contrastRatio = app("tinycolor2").readability;
for (const preset of boardPresets) {
  store.set(boardPresetAtom, preset.id);
  assert.equal(store.get(boardPresetAtom), preset);
  assert.ok(contrastRatio(...preset.high) > contrastRatio(...preset.normal));
  for (const high of [false, true]) {
    store.set(contrastAtom, high);
    const html = markup(Provider, { store, children: h(PresetPicker) });
    assert.match(html, /role="combobox"/);
    assert.ok(html.includes('value="' + preset.id + '"'));
    assert.ok(html.includes(preset.name));
    assert.match(html, /conic-gradient/);
    const { light, dark } = squareColors(preset, high);
    assert.ok(html.includes(light) && html.includes(dark));
  }
}
store.set(boardPresetAtom, "obsolete");
assert.equal(store.get(boardPresetAtom).id, "mono");
store.set(pieceSetAtom, "merida");
assert.match(
  markup(Provider, {
    store,
    children: h(app("@/components/board/BoardSettings").PiecePicker),
  }),
  /piece\/merida\/bR.svg/,
);
console.log("Six themes, contrast, piece previews and fallback passed.");
const controls = markup(BoardControls, { flip: () => {} });
assert.equal(controls.match(/<button /g).length, 7);
assert.match(controls, /Board settings/);
assert.match(controls, /Flip board/);
assert.ok(controls.includes("M16 4v15l4-4M8 20V5L4 9"));
assert.match(controls, /Copy PGN/);
const layout = markup(Box, { sx: boardLayout });
assert.match(layout, /min-aspect-ratio: 3\/2/);
assert.match(layout, /min-width: 920px/);
assert.match(layout, /100cqh/);
assert.match(layout, /grid-template-rows:auto minmax\(0, ?1fr\)/);
const { boardPanel, analysisColumn } = app("@/components/Workspace");
const analysisCss = markup(Box, { sx: analysisColumn });
assert.match(analysisCss, /--eval-gutter:30px/);
assert.match(analysisCss, /--eval-gutter:42px/);
assert.match(analysisCss, /--eval-gutter:0px/);
assert.match(
  analysisCss,
  /max-width:calc\(var\(--board-width\) \+ var\(--eval-gutter\)\)/,
);
const scrollPanel = markup(Box, { sx: boardPanel });
assert.match(scrollPanel, /overflow-y:auto/);
assert.match(scrollPanel, /overscroll-behavior:contain/);
{
  const { RouterContext } = app(
    "next/dist/shared/lib/router-context.shared-runtime",
  );
  const storage = app.resolve("@/hooks/useLocalStorage");
  const original = require.cache[storage];
  require.cache[storage] = {
    loaded: true,
    exports: { useLocalStorage: () => [true, () => {}] },
  };
  const Layout = app("@/sections/layout").default;
  const html = render(
    h(
      RouterContext.Provider,
      { value: { pathname: "/" } },
      h(
        Layout,
        null,
        h(Box, { "data-board-workspace": "analysis", sx: boardLayout }),
      ),
    ),
  );
  if (original) require.cache[storage] = original;
  else delete require.cache[storage];
  assert.doesNotMatch(html, /<footer/);
  assert.match(
    html,
    /<nav[^>]*>.*href="\/sources\/".*target="_blank".*Sources.*<\/nav>/s,
  );
  assert.match(html, /#__next[^}]*height:100dvh/);
  assert.match(html, /container-type:size/);
  assert.match(html, /:has\(\[data-board-workspace\]\)\{overflow:clip/);
  console.log(
    "Sources navigation, fixed viewport and separate scrolling panel passed.",
  );
}
for (const color of ["w", "b"]) {
  const html = markup(PlayerHeader, {
    gameAtom: atom(game),
    color,
    player: { name: "Player" },
    activeSide: "b",
    clocks: { w: "5:00", b: "4:35" },
  });
  assert.ok(html.includes('data-active="' + (color === "b") + '"'));
  assert.ok(html.includes('data-clock="' + color + '"'));
  assert.ok(html.includes(color === "w" ? "5:00" : "4:35"));
  assert.ok(html.includes("♜"));
  assert.equal(html.includes("grayscale(1)"), color === "w");
  assert.ok(!html.includes("To move"));
  assert.ok(
    html.includes(
      color === "w"
        ? "background-color:black;color:white"
        : "background-color:white;color:black",
    ),
  );
}
console.log(
  "Passed arrow geometry for both orientations, ranking, move ratings, rendered arrows, controls, layout CSS, player turns and clocks.",
);

async function verifyImports() {
  const { detectInput, importGame } = app("@/sections/loadGame/importGame");
  const load = (raw) =>
    importGame(detectInput(raw), new AbortController().signal);
  const pgn =
    '[Site "https://lichess.org/abcD1234"]\n[White "Alice"]\n[Black "Bob"]\n\n1. e4 e5 *';
  const position = "7k/8/5KQ1/8/8/8/8/8 w - - 0 1";
  const requests = [];
  const original = global.fetch;
  global.fetch = async (url, options) => {
    requests.push(url);
    assert.ok(options.signal);
    if (url === "/api/online/chesscom") return Response.json({ pgn });
    if (url.startsWith("/api/online/rooms/"))
      return Response.json({ pgn, result: "1-0", side: "b" });
    if (url.startsWith("https://lichess.org/game/export/")) {
      assert.equal(options.credentials, "omit");
      assert.equal(options.headers.Accept, "application/x-chess-pgn");
      if (url.includes("missing0")) return new Response("", { status: 404 });
      if (url.includes("slowDown")) return new Response("", { status: 429 });
      if (url.includes("htmlPage")) return new Response("<html></html>");
      return new Response(pgn);
    }
    if (url.startsWith("https://lichess.org/api/games/user/"))
      return Response.json({
        pgn,
        id: "abcD1234",
        players: { white: {}, black: {} },
      });
    if (url.startsWith("https://api.chess.com/pub/player/"))
      return Response.json({ games: [{ id: "123", pgn, end_time: 100 }] });
    throw Error("Unexpected request");
  };
  try {
    for (const text of [pgn, "e4 e5", "1. e4 e5", "e2e4 e7e5"])
      assert.deepEqual((await load(text)).game.history(), ["e4", "e5"]);
    for (const text of [
      position,
      position.split(" ")[0],
      "https://chess.luv.rip/?fen=" + encodeURIComponent(position),
      "lichess.org/analysis/" + position.replaceAll(" ", "_"),
    ])
      assert.equal((await load(text)).game.fen(), position);
    await assert.rejects(load("8/8/8/8/8/8/8/8 w - - 0 1"), /Invalid FEN/);
    await assert.rejects(load("1. e4 e9"), /read the moves/);
    assert.throws(() =>
      detectInput("https://www.chess.com.example.org/game/live/12"),
    );
    assert.deepEqual(requests, []);
    const id = "b90325ff-ec61-11f1-ba97-09ceb601000f";
    for (const text of [id, "188338997002", "chess.com/game/live/123"])
      assert.equal((await load(text)).game.history().length, 2);
    for (const [link, white, ply] of [
      ["https://lichess.org/abcD1234/black#1", false, 1],
      ["https://lichess.org/game/abcD1234", true, 0],
      ["lichess.org/game/abcD1234/black/analysis#2", false, 2],
      ["www.lichess.org/game/abcD1234/white?foo=bar#999", true, 2],
      ["https://lichess.org/abcD1234abcd#last", true, 2],
      ["https://lichess.org/game/abcD1234abcd?color=black#1", false, 1],
      ["https://lichess.org/embed/abcD1234/black#1", false, 1],
      [
        "https://lichess.org/embed/game/abcD1234?orientation=black&ply=2",
        false,
        2,
      ],
      ["https://lichess.org/game/export/abcD1234.pgn", true, 0],
      ["https://lichess.org/game/export/abcD1234", true, 0],
    ]) {
      const imported = await load(link);
      assert.equal(imported.white, white, link);
      assert.equal(imported.ply, ply, link);
      assert.deepEqual(imported.game.history(), ["e4", "e5"]);
      const request = new URL(requests.at(-1));
      assert.equal(request.pathname, "/game/export/abcD1234");
      assert.equal(request.searchParams.get("clocks"), "true");
      assert.equal(request.href.includes("abcd"), false);
    }
    for (const url of [
      "https://lichess.org.example.org/game/abcD1234",
      "https://lichess.org/game/abcD123",
      "https://lichess.org/game/abcD1234/foo",
    ])
      assert.throws(() => detectInput(url));
    await assert.rejects(load("lichess.org/game/missing0"), /not found/);
    await assert.rejects(load("lichess.org/game/slowDown"), /Wait a minute/);
    await assert.rejects(
      load("lichess.org/game/htmlPage"),
      /did not return a game/,
    );
    console.log(
      "Lichess links, orientation, ply, public ID and error handling passed.",
    );
    assert.equal(
      (await load("https://chess.luv.rip/online?game=" + "a".repeat(32))).white,
      false,
    );
    assert.deepEqual(detectInput("lichess.org/@/Alice").sites, ["Lichess"]);
    assert.deepEqual(detectInput("www.chess.com/member/Alice").sites, [
      "Chess.com",
    ]);
    assert.deepEqual(
      (await load("Alice")).groups.map((g) => g.site),
      ["Chess.com", "Lichess"],
    );
    console.log(
      "Single input passed for PGN, SAN, UCI, FEN, IDs, game links, profiles, usernames and invalid input.",
    );
  } finally {
    global.fetch = original;
  }
}
verifyImports().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
