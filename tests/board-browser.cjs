const assert = require("node:assert/strict");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  try {
    const base = process.argv[2] || "http://127.0.0.1:18419";
    if (!base.startsWith("http://127.0.0.1:"))
      throw Error("Run on the isolated local server.");
    const a = await browser.newPage();
    const b = await browser.newPage({ viewport: { width: 375, height: 812 } });
    for (const page of [a, b]) {
      page.setDefaultTimeout(11000);
      page.on("pageerror", (error) => errors.push(String(error)));
    }
    const button = (p, name) => p.getByRole("button", { name, exact: true });
    const square = (p, name) =>
      p.locator('[data-square="' + name + '"]').first();
    const move = async (p, from, to) => {
      await square(p, from).click();
      await square(p, to).click();
    };
    const choose = async (p, name, value) => {
      await p.getByRole("combobox", { name }).click();
      await p.getByRole("option", { name: value, exact: true }).click();
    };
    const fixedBoard = async (page, wide = null) => {
      const viewport = page.viewportSize();
      const size = viewport.width + "x" + viewport.height;
      try {
        await page.waitForFunction((wide) => {
          const board = document
            .querySelector("[data-boardid]")
            ?.getBoundingClientRect();
          const controls = document
            .querySelector('[aria-label="Board controls"]')
            ?.getBoundingClientRect();
          const panel = document.querySelector("[data-board-workspace] aside");
          const root = document.scrollingElement;
          if (!board || !controls || !panel) return false;
          const bounds = panel.getBoundingClientRect();
          const layout =
            wide === null ||
            (wide ? bounds.left > board.right : bounds.top > board.bottom);
          return (
            layout &&
            board.width > (innerHeight <= 540 ? 160 : 250) &&
            Math.abs(board.width - board.height) < 2 &&
            root.scrollWidth <= innerWidth + 1 &&
            root.scrollHeight <= innerHeight + 1 &&
            root.scrollTop === 0 &&
            board.top >= 0 &&
            board.bottom <= controls.top + 1 &&
            controls.bottom <= innerHeight + 1 &&
            bounds.bottom <= innerHeight + 1 &&
            bounds.height > 60 &&
            getComputedStyle(panel).overflowY === "auto"
          );
        }, wide);
      } catch (error) {
        const metrics = await page.evaluate(() => {
          const rect = (selector) =>
            document.querySelector(selector)?.getBoundingClientRect().toJSON();
          const root = document.scrollingElement;
          return {
            viewport: [innerWidth, innerHeight],
            document: [root.scrollWidth, root.scrollHeight, root.scrollTop],
            main: rect("main"),
            board: rect("[data-boardid]"),
            controls: rect('[aria-label="Board controls"]'),
            panel: rect("[data-board-workspace] aside"),
          };
        });
        console.error("Layout failed", size, JSON.stringify(metrics));
        throw error;
      }
      const box = await page.locator("[data-boardid]").first().boundingBox();
      console.log("Viewport", size, "board", box.width, "x", box.height);
      if (wide === false && viewport.width === 320 && viewport.height === 640)
        assert.ok(
          box.width >= 265,
          "The evaluation bar must not reduce the 320px layout twice",
        );
      const top = await page
        .locator("[data-boardid]")
        .first()
        .evaluate((e) => e.getBoundingClientRect().top);
      await page.evaluate(() => {
        window.scrollTo(0, 400);
        const panel = document.querySelector("[data-board-workspace] aside");
        panel.scrollTop = panel.scrollHeight;
      });
      assert.equal(await page.evaluate(() => window.scrollY), 0);
      assert.equal(
        await page
          .locator("[data-boardid]")
          .first()
          .evaluate((e) => e.getBoundingClientRect().top),
        top,
      );
      await page.locator("[data-board-workspace] aside").evaluate((e) => {
        e.scrollTop = 0;
      });
    };
    await a.addInitScript(() => {
      window.searches = 0;
      const send = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (command, ...rest) {
        if (typeof command === "string" && command.startsWith("go depth "))
          window.searches++;
        return send.call(this, command, ...rest);
      };
    });
    await a.goto(base);
    await square(a, "e2").waitFor();
    assert.equal(await a.locator("nav svg").count(), 0);
    assert.equal(await a.locator("footer").count(), 0);
    const sources = a
      .getByRole("navigation")
      .getByRole("link", { name: "Sources and licences" });
    assert.equal(await sources.getAttribute("href"), "/sources/");
    const [info] = await Promise.all([
      a.context().waitForEvent("page"),
      sources.click(),
    ]);
    await info.getByRole("heading", { name: "Sources and licences" }).waitFor();
    await info.close();
    assert.equal(await a.getByText(/Variations|Opening explorer/).count(), 0);
    for (const [width, height, wide] of [
      [1440, 900, true],
      [1024, 768, false],
      [390, 844, false],
      [844, 390, true],
      [320, 640, false],
      [1280, 720, true],
    ]) {
      await a.setViewportSize({ width, height });
      await fixedBoard(a, wide);
    }
    assert.equal(
      await a.locator("header .MuiAvatar-root").first().innerText(),
      "♜",
    );
    for (const side of ["w", "b"]) {
      const row = a.locator('[data-player="' + side + '"]');
      const icon = row.locator('[role="img"]').first();
      assert.equal(await icon.innerText(), "♜");
      const colors = await icon.evaluate((e) => [
        getComputedStyle(e).color,
        getComputedStyle(e).backgroundColor,
      ]);
      const black = "rgb(0, 0, 0)",
        white = "rgb(255, 255, 255)";
      assert.deepEqual(colors, side === "w" ? [white, black] : [black, white]);
      assert.equal(
        await row.evaluate((e) => getComputedStyle(e).filter),
        side === "w" ? "none" : "grayscale(1)",
      );
    }
    const expectColors = async (light, dark) => {
      await a.waitForFunction(
        ([light, dark]) => {
          const color = (square) =>
            document.querySelector('[data-square="' + square + '"]')?.style
              .backgroundColor;
          return color("a8") === light && color("a1") === dark;
        },
        [light, dark],
      );
    };
    await expectColors("rgb(228, 228, 228)", "rgb(118, 118, 118)");
    await square(a, "e2").click();
    await a.locator('[data-legal-move="e4"]').waitFor();
    assert.equal(await a.locator("[data-legal-move]").count(), 2);
    await square(a, "e2").click();
    await a.setViewportSize({ width: 320, height: 640 });
    await button(a, "Board settings").click();
    const settings = a.getByRole("dialog");
    const themes = settings.getByRole("combobox", { name: /Board theme/ });
    await themes.waitFor();
    assert.equal((await themes.innerText()).trim(), "Mono");
    assert.equal(await settings.getByRole("combobox").count(), 2);
    assert.ok(
      await settings.evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    );
    await themes.click();
    const options = a.getByRole("option");
    await options.first().waitFor();
    assert.deepEqual(await options.allTextContents(), [
      "Mono",
      "Walnut",
      "Sage",
      "Ocean",
      "Plum",
      "Rose",
    ]);
    await a.getByRole("option", { name: "Ocean", exact: true }).click();
    await a.getByRole("listbox").waitFor({ state: "detached" });
    const ocean = () => expectColors("rgb(215, 231, 242)", "rgb(90, 127, 157)");
    await ocean();
    await settings.getByText("High contrast squares").click();
    await expectColors("rgb(237, 247, 255)", "rgb(44, 80, 111)");
    await settings.getByText("High contrast squares").click();
    await ocean();
    await settings.getByText("Show coordinates").click();
    await settings.getByText("Show legal moves").click();
    await button(a, "Close").click();
    await a.getByRole("dialog").waitFor({ state: "detached" });
    assert.equal(
      await a.evaluate(() => localStorage.getItem("board-coordinates")),
      "false",
    );
    await a.setViewportSize({ width: 1280, height: 720 });
    await a.reload();
    await ocean();
    assert.equal(
      await a.evaluate(() => localStorage.getItem("board-legal-moves")),
      "false",
    );
    await square(a, "e2").click();
    assert.equal(await a.locator("[data-legal-move]").count(), 0);
    await square(a, "e2").click();
    assert.equal(
      await a
        .getByRole("link", { name: "Sources and licences" })
        .getAttribute("target"),
      "_blank",
    );
    const loadBox = await button(a, "Load game").boundingBox(),
      resetBox = await button(a, "New analysis").boundingBox();
    assert.ok(Math.abs(loadBox.y - resetBox.y) < 2 && resetBox.x > loadBox.x);
    assert.equal(await button(a, "New analysis").locator("svg").count(), 1);
    const cancelDrag = async (from, to) => {
      const piece = a.locator('[data-square="' + from + '"] [data-piece="wP"]');
      const center = async (name) => {
        const box = await square(a, name).boundingBox();
        return [box.x + box.width / 2, box.y + box.height / 2];
      };
      await square(a, from).scrollIntoViewIfNeeded();
      await a.mouse.move(...(await center(from)));
      await a.mouse.down();
      await a.mouse.move(...(await center(to)), { steps: 10 });
      await a.waitForFunction(
        (el) => getComputedStyle(el).opacity === "0",
        await piece.elementHandle(),
      );
      await a.mouse.down({ button: "right" });
      await a.waitForFunction(
        (el) => getComputedStyle(el).opacity === "1",
        await piece.elementHandle(),
      );
      await a.mouse.up({ button: "right" });
      await a.mouse.move(...(await center(to)), { steps: 3 });
      await a.mouse.up();
      await piece.waitFor();
      assert.equal(await a.locator('[data-arrow="manual"]').count(), 0);
      assert.equal(await a.locator("#moves-panel").count(), 0);
    };
    await cancelDrag("e2", "e4");
    const draw = async (from, to) => {
      const start = await square(a, from).boundingBox(),
        end = await square(a, to).boundingBox();
      await a.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
      await a.mouse.down({ button: "right" });
      await a.mouse.move(end.x + end.width / 2, end.y + end.height / 2, {
        steps: 10,
      });
      await a.mouse.up({ button: "right" });
    };
    await draw("g1", "f3");
    const arrow = a.locator('[data-arrow="manual"]');
    assert.match(await arrow.getAttribute("d"), /V550 H586$/);
    await button(a, "Flip board").click();
    await a.waitForFunction(() =>
      document
        .querySelector('[data-arrow="manual"]')
        ?.getAttribute("d")
        .endsWith("V250 H214"),
    );
    await draw("g1", "f3");
    await arrow.waitFor({ state: "detached" });
    await a.keyboard.press("f");
    await a.locator('[data-square="e2"] [data-piece="wP"]').waitFor();
    await square(a, "e2").hover();
    await a.mouse.down();
    const target = await square(a, "e4").boundingBox();
    await a.mouse.move(
      target.x + target.width / 2,
      target.y + target.height / 2,
      { steps: 10 },
    );
    assert.equal(await a.locator("[data-legal-move]").count(), 0);
    await a.mouse.up();
    await a.locator('[data-player="b"][data-active="true"]').waitFor();
    await a.locator('#moves-panel [title="e4"]').waitFor();
    assert.doesNotMatch(
      await a.locator("aside").innerText(),
      /King.s Pawn Game|King.s Pawn Opening/,
    );
    const badge = (page, cell) =>
      square(page, cell).locator("[data-move-grade]");
    await badge(a, "e4").waitFor({ timeout: 30000 });
    const engineSettings = async (enabled) => {
      await button(a, "Engine settings").click();
      const dialog = a.getByRole("dialog");
      await dialog.waitFor();
      assert.equal(
        await dialog.getByText("Piece set", { exact: true }).count(),
        0,
      );
      const badges = dialog.getByRole("checkbox", {
        name: "Show move badges on board",
      });
      assert.equal(await badges.isChecked(), !enabled);
      await badges.setChecked(enabled);
      await button(a, "Close").click();
      await dialog.waitFor({ state: "detached" });
    };
    await engineSettings(false);
    await badge(a, "e4").waitFor({ state: "detached" });
    assert.equal(await a.locator("#moves-panel [data-move-grade]").count(), 1);
    assert.equal(
      await a.evaluate(() => localStorage.getItem("show-board-move-badges")),
      "false",
    );
    await engineSettings(true);
    await badge(a, "e4").waitFor();
    const free = a.getByRole("switch", { name: "Free move", exact: true });
    assert.equal(await free.isChecked(), false);
    await free.check();
    await move(a, "d2", "d4");
    await a.locator('[data-square="d4"] [data-piece="wP"]').waitFor();
    await badge(a, "d4").waitFor({ timeout: 30000 });
    await square(a, "a1").hover();
    await a.mouse.down();
    const c5 = await square(a, "c5").boundingBox();
    await a.mouse.move(c5.x + c5.width / 2, c5.y + c5.height / 2, {
      steps: 10,
    });
    await a.mouse.up();
    await a.locator('[data-square="c5"] [data-piece="wR"]').waitFor();
    assert.equal(await a.locator("#moves-panel button[title]").count(), 3);
    await button(a, "Go to previous move").click();
    await a.locator('[data-square="a1"] [data-piece="wR"]').waitFor();
    await button(a, "Go to next move").click();
    await a.locator('[data-square="c5"] [data-piece="wR"]').waitFor();
    await free.uncheck();
    await move(a, "g1", "f3");
    await a.locator('[data-square="g1"] [data-piece="wN"]').waitFor();
    await button(a, "Return to analysis").click();
    await a.locator('[data-square="d2"] [data-piece="wP"]').waitFor();
    assert.equal(await a.locator("#moves-panel button[title]").count(), 1);
    console.log(
      "Board badge settings, free clicks and drag, history and return to normal play passed.",
    );
    await button(a, "New analysis").click();
    await a.locator('[data-square="e2"] [data-piece="wP"]').waitFor();
    assert.equal(await a.locator("#moves-panel").count(), 0);
    await button(a, "Load game").click();
    const dialog = a.getByRole("dialog");
    await dialog.waitFor();
    assert.equal(await dialog.getByRole("textbox").count(), 1);
    assert.equal(await dialog.getByRole("combobox").count(), 0);
    await dialog.getByRole("textbox").fill("7k/8/5KQ1/8/8/8/8/8 w - - 0 1");
    await button(a, "Load").click();
    await a.locator('[data-square="g6"] [data-piece="wQ"]').waitFor();
    assert.equal(await a.locator("#moves-panel").count(), 0);
    assert.equal(await button(a, "Position").count(), 0);
    const refresh = button(a, "Refresh Stockfish");
    const verifyRefresh = async () => {
      const count = await a.evaluate(() => window.searches);
      await refresh.click();
      await a.waitForFunction((count) => window.searches > count, count);
    };
    await a.locator("[data-engine-line]").first().waitFor({ timeout: 18000 });
    await verifyRefresh();
    await a.locator('[data-square="g6"] [data-piece="wQ"]').waitFor();
    await a.route("https://lichess.org/game/export/**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/x-chess-pgn",
        headers: { "access-control-allow-origin": "*" },
        body: '[Event "Test"]\n[Site "https://lichess.org/abcD1234"]\n[White "Alice"]\n[Black "Bob"]\n[Result "1-0"]\n\n1. e4 { [%clk 0:05:00] } 1... e5 { [%clk 0:04:59] } 2. Nf3 1-0',
      }),
    );
    await a.getByRole("button", { name: /^Load (another )?game$/ }).click();
    await dialog
      .getByRole("textbox")
      .fill("https://lichess.org/game/abcD1234/black#1");
    await button(a, "Load").click();
    await a.locator('#moves-panel [title="e4"][aria-current="step"]').waitFor();
    await a.getByText("Accuracy", { exact: true }).waitFor({ timeout: 30000 });
    assert.equal(await a.locator("#moves-panel button[title]").count(), 3);
    await fixedBoard(a);
    assert.ok(
      (await square(a, "a8").boundingBox()).y >
        (await square(a, "a1").boundingBox()).y,
    );
    assert.equal(await button(a, "Analyze again").count(), 0);
    await verifyRefresh();
    await a
      .locator('button[aria-label="Refresh Stockfish"]:enabled')
      .waitFor({ timeout: 30000 });
    await a.locator('#moves-panel [title="e4"][aria-current="step"]').waitFor();
    console.log(
      "Lichess PGN fixture, black orientation, selected move and both Stockfish refresh actions passed.",
    );
    await a.goto(base + "/editor");
    await button(a, "Board settings").waitFor();
    await ocean();
    await fixedBoard(a);
    await cancelDrag("e2", "e4");
    await button(a, "Clear board").click();
    await button(a, "Go to previous move").click();
    await a.locator('[data-square="e1"] [data-piece="wK"]').waitFor();
    await a.goto(base + "/online");
    await a.getByLabel("Your name").fill("Alice");
    await choose(a, "Play as", "White");
    await choose(a, "Time control", "Untimed");
    assert.equal(
      (
        await a.getByRole("combobox", { name: "Move ratings" }).innerText()
      ).trim(),
      "Off",
    );
    await choose(a, "Move ratings", "My moves");
    await button(a, "Create game").click();
    await a.getByText("Waiting for a second player").waitFor();
    await ocean();
    await b.goto(a.url());
    await fixedBoard(b);
    await b.getByLabel("Your name").fill("Bob");
    await button(b, "Join game").click();
    await a.locator('[data-player="w"][data-active="true"]').waitFor();
    await fixedBoard(a);
    await fixedBoard(b);
    assert.equal(await a.locator("[data-clock]").count(), 0);
    await button(a, "Flip board").click();
    await cancelDrag("e2", "e4");
    await move(a, "e2", "e4");
    await b.locator('[data-player="b"][data-active="true"]').waitFor();
    await move(b, "e7", "e5");
    await a.locator('#moves-panel [title="e5"]').waitFor();
    await a.locator('#moves-panel [title="e4"] [data-move-grade]').waitFor();
    await b.locator('#moves-panel [title="e5"] [data-move-grade]').waitFor();
    assert.equal(await a.locator("#moves-panel [data-move-grade]").count(), 1);
    assert.equal(await b.locator("#moves-panel [data-move-grade]").count(), 1);
    await badge(b, "e5").waitFor();
    assert.equal(await a.locator("[data-square] [data-move-grade]").count(), 0);
    await button(a, "Go to previous move").click();
    await badge(a, "e4").waitFor();
    await a.locator('[data-square="e7"] [data-piece="bP"]').waitFor();
    await move(a, "g1", "f3");
    await a.getByRole("button", { name: /Back to live game/ }).click();
    await a.locator('[data-square="e5"] [data-piece="bP"]').waitFor();
    await choose(a, "Move ratings", "Both sides");
    await a.locator('#moves-panel [title="e5"] [data-move-grade]').waitFor();
    await b.locator('#moves-panel [title="e4"] [data-move-grade]').waitFor();
    await badge(a, "e5").waitFor();
    await choose(b, "Move ratings", "Off");
    for (const page of [a, b])
      await badge(page, "e5").waitFor({ state: "detached" });
    for (const page of [a, b])
      await page
        .locator("#moves-panel [data-move-grade]")
        .first()
        .waitFor({ state: "detached" });
    await move(a, "g1", "f3");
    await b.locator('[data-square="f3"] [data-piece="wN"]').waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Responsive layout, arrows, reset, editor history, untimed game and personal ratings passed.",
    );
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
