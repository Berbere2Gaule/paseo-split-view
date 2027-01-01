import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test, { afterEach } from "node:test";
import { memo } from "react";
import { getEasyBrowser, subscribeEasyBrowser } from "../client/browser-bridge.ts";
import { isSiteCovered, visibleSlotsFor } from "../shared/logic.ts";

// Keep the real store and settings. Only the two app runtimes are unavailable in Node.
async function loadStore() {
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "react-native") {
        return nextResolve("data:text/javascript,export const Dimensions = { get: () => ({ width: 1280 }) }");
      }
      if (specifier === "@getpaseo/plugin/client") {
        return nextResolve("data:text/javascript,export const useSettings = () => ({})");
      }
      if (context.parentURL?.endsWith(".ts") && /^\.\.?\/[^.]+$/.test(specifier)) {
        return nextResolve(specifier + ".ts", context);
      }
      return nextResolve(specifier, context);
    },
  });
  try {
    return await import("../client/store.ts");
  } finally {
    hooks.deregister();
  }
}

const store = await loadStore();
const browserKey = Symbol.for("paseo-easy-browser/bridge@1");

afterEach(() => {
  delete globalThis[browserKey];
  store.resetStore();
});

const Site = () => null;
const local = { hostId: "h1", Site };
const remote = { hostId: "h2", Site: memo(Site) };

function publish(...snapshot) {
  const channel = { snapshot, sources: new Map(), listeners: new Set() };
  globalThis[browserKey] = channel;
  return channel;
}

test("the first reader creates an empty Easy Browser channel", () => {
  assert.equal(globalThis[browserKey], undefined);
  assert.equal(getEasyBrowser("h1"), null);
  assert.deepEqual(globalThis[browserKey], { snapshot: [], sources: new Map(), listeners: new Set() });
});

test("a publisher's channel, sources and existing listeners survive the first read", () => {
  const channel = publish(local);
  const source = Symbol();
  const listener = () => {};
  channel.sources.set(source, local);
  channel.listeners.add(listener);
  assert.equal(getEasyBrowser("h1"), local);
  assert.equal(globalThis[browserKey], channel);
  assert.equal(channel.sources.get(source), local);
  assert.ok(channel.listeners.has(listener));
});

test("a malformed snapshot, sources or listeners invalidates the channel", () => {
  for (const invalid of [{ snapshot: {} }, { sources: {} }, { listeners: [] }]) {
    Object.assign(publish(local), invalid);
    assert.equal(getEasyBrowser("h1"), null);
    assert.deepEqual(globalThis[browserKey], { snapshot: [], sources: new Map(), listeners: new Set() });
  }
});

test("the reader selects only the requested host and accepts function and memo components", () => {
  publish(local, remote);
  assert.equal(getEasyBrowser("h1"), local);
  assert.equal(getEasyBrowser("h2"), remote);
  assert.equal(getEasyBrowser("missing"), null);
  assert.equal(getEasyBrowser(null), null);
  assert.equal(getEasyBrowser(undefined), null);
});

test("invalid entries cannot shadow a valid component or match a non-string host", () => {
  publish(
    local,
    { hostId: "h1" },
    { hostId: "h1", Site: null },
    { hostId: "h1", Site: "bad" },
    { hostId: 42, Site },
    null,
    undefined,
  );
  assert.equal(getEasyBrowser("h1"), local);
  assert.equal(getEasyBrowser("42"), null);
  assert.equal(getEasyBrowser(42), null);
});

test("during a reload the last entry for the same host wins", () => {
  const replacement = { hostId: "h1", Site: memo(Site) };
  publish(local, replacement, remote);
  assert.equal(getEasyBrowser("h1"), replacement);
});

test("a subscriber sees publication and removal until it unsubscribes", () => {
  const seen = [];
  const unsubscribe = subscribeEasyBrowser(() => seen.push(getEasyBrowser("h1")));
  const channel = globalThis[browserKey];
  function update(snapshot) {
    channel.snapshot = snapshot;
    for (const listener of channel.listeners) listener();
  }
  update([local, remote]);
  update([remote]);
  assert.deepEqual(seen, [local, null]);
  unsubscribe();
  update([local]);
  assert.deepEqual(seen, [local, null]);
  assert.equal(channel.listeners.size, 0);
});

const a = { agentId: "a", hostId: "h1" };
const b = { agentId: "b", hostId: "h1" };
const c = { agentId: "c", hostId: "h2" };
const d = { agentId: "d", hostId: "h2" };
const pair = { left: a, right: b };
const workspace = { hostId: "h1", id: "project", key: "h1:project" };

function visible() {
  return visibleSlotsFor(store.getSlots(), store.getSplitUi().compareSession, store.getSite());
}

test("opening and closing a site leaves the pair, recent pairs, pins and undo intact", () => {
  store.setSlots({ left: c, right: d });
  store.setSlots(pair);
  store.togglePinPair(a, b);
  const slots = store.getSlots();
  const recent = store.getRecentPairs();
  const pinned = store.getPinnedPairs();
  const undo = store.getUndoSnapshot();
  assert.deepEqual(recent, [pair, { left: c, right: d }]);
  assert.deepEqual(pinned, [pair]);
  assert.ok(undo);
  const saved = structuredClone(store.getState());
  function assertUnchanged() {
    assert.equal(store.getSlots(), slots);
    assert.equal(store.getRecentPairs(), recent);
    assert.equal(store.getPinnedPairs(), pinned);
    assert.equal(store.getUndoSnapshot(), undo);
    assert.deepEqual(store.getState(), saved);
  }
  store.openSite("right", workspace);
  assert.deepEqual(store.getSite(), { side: "right", workspace });
  assertUnchanged();
  store.closeSite();
  assert.equal(store.getSite(), null);
  assertUnchanged();
  assert.equal(store.undoLastChange(), true);
  assert.deepEqual(store.getSlots(), { left: c, right: d });
});

test("a second site replaces the first and closing it reveals both conversations", () => {
  const other = { hostId: "h2", id: "project", key: "h2:project" };
  store.setSlots(pair);
  store.openSite("right", workspace);
  assert.deepEqual(visible(), { left: a, right: null });
  store.openSite("left", other);
  assert.deepEqual(store.getSite(), { side: "left", workspace: other });
  assert.deepEqual(visible(), { left: null, right: b });
  store.closeSite();
  assert.equal(store.getSite(), null);
  assert.deepEqual(visible(), pair);
});

test("swapping moves the site with the covered conversation without rewriting history", () => {
  store.setSlots(pair);
  store.openSite("right", workspace);
  store.swapSlotsAndModes();
  assert.deepEqual(store.getSite(), { side: "left", workspace });
  assert.deepEqual(visible(), { left: null, right: a });
  store.closeSite();
  assert.deepEqual(visible(), { left: b, right: a });
  assert.deepEqual(store.getRecentPairs(), [pair]);
});

test("closing a maximized site restores both sides", () => {
  store.setSlots(pair);
  store.openSite("left", workspace);
  store.toggleMaximizedState("left");
  assert.equal(store.getSplitUi().maximized, "left");
  store.closeSite();
  assert.equal(store.getSplitUi().maximized, null);
  assert.deepEqual(visible(), pair);
});

test("replacing beside a site never shifts the old conversation into an empty covered side", () => {
  store.setSlots({ left: a, right: null });
  store.openSite("right", workspace);
  store.assignSlot("left", c);
  assert.deepEqual(store.getSite(), { side: "right", workspace });
  assert.deepEqual(store.getSlots(), { left: c, right: null });
  assert.deepEqual(store.getRecentPairs(), []);
  store.closeSite();
  assert.deepEqual(visible(), { left: c, right: null });
  assert.deepEqual(store.getRecentPairs(), []);
});

test("replacing beside a covered conversation records only the pair finally shown", () => {
  store.setSlots(pair);
  store.openSite("left", workspace);
  store.sendAgent(c, "right");
  assert.deepEqual(store.getSite(), { side: "left", workspace });
  assert.deepEqual(store.getSlots(), { left: a, right: c });
  assert.deepEqual(store.getRecentPairs(), [pair]);
  store.assignSlot("right", d);
  assert.deepEqual(store.getSite(), { side: "left", workspace });
  assert.deepEqual(visible(), { left: null, right: d });
  assert.deepEqual(store.getRecentPairs(), [pair]);
  store.closeSite();
  assert.deepEqual(visible(), { left: a, right: d });
  assert.deepEqual(store.getRecentPairs(), [{ left: a, right: d }, pair]);
});

test("undoing the second replacement keeps the site and defers the restored pair until close", () => {
  store.setSlots(pair);
  store.openSite("right", workspace);
  store.assignSlot("left", c);
  store.assignSlot("left", d);
  assert.deepEqual(visible(), { left: d, right: null });
  assert.deepEqual(store.getRecentPairs(), [pair]);
  assert.equal(store.undoLastChange(), true);
  assert.deepEqual(store.getSite(), { side: "right", workspace });
  assert.deepEqual(store.getSlots(), { left: c, right: b });
  assert.deepEqual(visible(), { left: c, right: null });
  assert.deepEqual(store.getRecentPairs(), [pair]);
  store.closeSite();
  assert.deepEqual(visible(), { left: c, right: b });
  assert.deepEqual(store.getRecentPairs(), [{ left: c, right: b }, pair]);
});

test("sending a conversation to the site's side replaces the site and records the pair", () => {
  store.setSlots(pair);
  store.openSite("right", workspace);
  store.sendAgent(c, "right");
  assert.equal(store.getSite(), null);
  assert.deepEqual(visible(), { left: a, right: c });
  assert.deepEqual(store.getRecentPairs(), [{ left: a, right: c }, pair]);
});

test("opening a saved pair closes the site", () => {
  store.setSlots(pair);
  store.openSite("left", workspace);
  store.openPair({ left: c, right: d });
  assert.equal(store.getSite(), null);
  assert.deepEqual(visible(), { left: c, right: d });
});

test("a comparison previews its anchor over a site and cancelling reveals the site again", () => {
  store.setSlots(pair);
  store.openSite("left", workspace);
  assert.deepEqual(visible(), { left: null, right: b });
  store.startCompare(c);
  assert.deepEqual(store.getSite(), { side: "left", workspace });
  assert.deepEqual(visible(), { left: c, right: b });
  assert.deepEqual(store.getSlots(), pair);
  store.cancelPickerState();
  assert.deepEqual(visible(), { left: null, right: b });
});

test("a picker covers only its own site side, while a comparison covers either side", () => {
  store.setSlots(pair);
  store.openSite("left", workspace);
  const site = store.getSite();
  assert.equal(isSiteCovered(site, store.getSplitUi()), false);
  store.openPickerForSide("left");
  assert.equal(isSiteCovered(site, store.getSplitUi()), true);
  store.openPickerForSide("right");
  assert.equal(isSiteCovered(site, store.getSplitUi()), false);
  store.startCompare(c);
  assert.equal(store.getSplitUi().picking, "right");
  assert.equal(isSiteCovered(site, store.getSplitUi()), true);
});

test("completing a comparison with a sent conversation closes the site", () => {
  store.setSlots(pair);
  store.openSite("right", workspace);
  store.startCompare(c);
  assert.deepEqual(store.getSite(), { side: "right", workspace });
  assert.deepEqual(visible(), { left: c, right: b });
  store.sendAgent(d, "right");
  assert.equal(store.getSite(), null);
  assert.equal(store.getSplitUi().compareSession, null);
  assert.deepEqual(visible(), { left: c, right: d });
});

test("choosing a site beside an existing right anchor preserves the original pair", () => {
  store.setSlots(pair);
  store.startCompare(b);
  store.openSite("left", workspace);
  assert.equal(store.getSplitUi().compareSession, null);
  assert.equal(store.getSplitUi().picking, null);
  assert.deepEqual(store.getSite(), { side: "left", workspace });
  assert.deepEqual(visible(), { left: null, right: b });
  assert.deepEqual(store.getSlots(), pair);
  assert.equal(store.getUndoSnapshot(), null);
  store.closeSite();
  assert.deepEqual(visible(), pair);
});

test("a moved comparison anchor stays on the right and undo uncovers the previous pair", () => {
  store.setSlots(pair);
  store.startCompare(c);
  store.sendAgent(c, "right");
  assert.equal(store.getSplitUi().picking, "left");
  store.openSite("left", workspace);
  assert.equal(store.getSplitUi().compareSession, null);
  assert.deepEqual(store.getSite(), { side: "left", workspace });
  assert.deepEqual(store.getSlots(), { left: null, right: c });
  assert.deepEqual(store.getRecentPairs(), [pair]);
  assert.equal(store.undoLastChange(), true);
  assert.equal(store.getSite(), null);
  assert.deepEqual(visible(), pair);
  assert.deepEqual(store.getRecentPairs(), [pair]);
});

test("undo records a previously hidden pair when restoring it closes the site", () => {
  store.setSlots(pair);
  store.openSite("right", workspace);
  store.assignSlot("left", c);
  store.startCompare(d);
  store.openSite("right", workspace);
  assert.deepEqual(store.getSite(), { side: "right", workspace });
  assert.deepEqual(store.getSlots(), { left: d, right: null });
  assert.deepEqual(store.getRecentPairs(), [pair]);
  assert.equal(store.undoLastChange(), true);
  assert.equal(store.getSite(), null);
  assert.deepEqual(visible(), { left: c, right: b });
  assert.deepEqual(store.getRecentPairs(), [{ left: c, right: b }, pair]);
});

test("saved state contains conversations and never the site, even after edits and a swap", () => {
  store.setSlots(pair);
  const before = structuredClone(store.getState());
  assert.equal("site" in before, false);
  store.openSite("right", workspace);
  assert.deepEqual(store.getState(), before);
  store.assignSlot("left", c);
  assert.deepEqual(store.getState(), { ...before, left: c });
  store.swapSlotsAndModes();
  assert.deepEqual(store.getSite(), { side: "left", workspace });
  assert.deepEqual(store.getState(), { ...before, left: b, right: c });
  store.closeSite();
  assert.deepEqual(store.getState(), {
    ...before,
    left: b,
    right: c,
    recentPairs: [{ left: b, right: c }, pair],
  });
});
