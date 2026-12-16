// Exercise the real drag manager with a small stand-in for the browser event targets.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const file = path.resolve(
  __dirname,
  "../chesskit/src/components/board/boardDragBackend.ts",
);
const app = require("node:module").createRequire(file);
const ts = app("typescript");
const { createDragDropManager } = app("dnd-core");
const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});
const backendModule = {};
new Function("exports", "require", outputText)(backendModule, app);
class NodeStub {
  listeners = new Map();
  addEventListener(name, fn, opts) {
    const type = name + (opts === true || opts?.capture ? "Capture" : "");
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
  }
  removeEventListener(name, fn, opts) {
    this.listeners
      .get(name + (opts === true || opts?.capture ? "Capture" : ""))
      ?.delete(fn);
  }
  send(name, event) {
    for (const fn of this.listeners.get(name) ?? []) fn(event);
  }
  contains(other) {
    return this === other;
  }
  closest() {
    return this === piece ? piece : null;
  }
  getBoundingClientRect() {
    return { left: 0, top: 0 };
  }
  nodeType = 1;
}
global.Element = NodeStub;
global.MouseEvent = global.KeyboardEvent = class {
  constructor(type, values = {}) {
    Object.assign(this, { type, buttons: 0, cancelable: true }, values);
  }
  preventDefault() {
    this.defaultPrevented = true;
  }
  stopPropagation() {
    this.stopped = true;
  }
};
global.MutationObserver = class {
  observe() {}
  disconnect() {}
};
const doc = new NodeStub(),
  piece = new NodeStub(),
  square = new NodeStub();
doc.body = new NodeStub();
doc.elementFromPoint = () => square;
doc.elementsFromPoint = () => [square];
const manager = createDragDropManager(backendModule.boardDragBackend, {
  document: doc,
});
const monitor = manager.getMonitor(),
  backend = manager.getBackend(),
  registry = manager.getRegistry();
let ends = 0,
  drops = 0;
const id = registry.addSource("piece", {
  canDrag: () => true,
  beginDrag: () => ({ piece: "wP" }),
  endDrag() {
    ends++;
  },
});
const dest = registry.addTarget("piece", {
  canDrop: () => true,
  hover() {},
  drop() {
    drops++;
  },
});
backend.connectDragSource(id, piece);
backend.connectDropTarget(dest, square);
function send(type, button, buttons, target, x = 0) {
  const event = new MouseEvent(type, {
    button,
    buttons,
    target,
    clientX: x,
    clientY: 5,
    detail: 1,
  });
  if (type.startsWith("touch")) {
    event.touches = event.targetTouches =
      type === "touchend" ? [] : [{ target, clientX: x, clientY: 5 }];
  }
  doc.send(type + "Capture", event);
  if (!event.stopped) {
    target.send(type, event);
    doc.body.send(type, event);
    doc.send(type, event);
  }
  return event;
}
const down = () => send("mousedown", 0, 1, piece);
const move = () => {
  send("mousemove", 0, 1, square, 25);
  send("mousemove", 0, 1, square, 50);
};
const up = () => send("mouseup", 0, 0, square, 50);
const cancel = () => {
  assert.ok(send("mousedown", 2, 3, square).stopped);
  assert.ok(!monitor.isDragging());
  assert.ok(send("contextmenu", 2, 3, square).defaultPrevented);
  assert.ok(send("mouseup", 2, 1, square).stopped);
  move();
  up();
  assert.ok(send("click", 0, 0, square).stopped);
  assert.equal(drops, 0);
};
down();
cancel();
assert.equal(ends, 0);
down();
move();
assert.ok(monitor.isDragging());
cancel();
assert.equal(ends, 1);
assert.ok(!send("mousedown", 2, 2, square).stopped);
assert.ok(!send("mouseup", 2, 0, square).stopped);
down();
move();
up();
assert.equal(ends, 2);
assert.equal(drops, 1);
const touch = (type, x) => send(type, undefined, undefined, piece, x);
touch("touchstart", 0);
touch("touchmove", 25);
touch("touchmove", 50);
assert.ok(monitor.isDragging());
touch("touchend", 50);
assert.equal(ends, 3);
assert.equal(drops, 2);
backend.teardown();
console.log(
  "Cancelled before motion and during a drag, then right-click, mouse drop and touch drop passed.",
);
