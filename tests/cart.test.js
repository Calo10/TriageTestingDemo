import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appPath = path.join(__dirname, "..", "app.js");

function createCartApi() {
  const store = new Map();
  const localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };

  const context = {
    localStorage,
    document: { getElementById: () => null },
    console,
  };

  const cartSource = fs
    .readFileSync(appPath, "utf8")
    .split("function initShopPage")[0];

  vm.createContext(context);
  vm.runInContext(cartSource, context);

  return {
    getCart: () => JSON.parse(JSON.stringify(context.getCart())),
    saveCart: context.saveCart,
    setQty: context.setQty,
    removeFromCart: context.removeFromCart,
    localStorage,
  };
}

test("setQty removes line item when quantity reaches zero", () => {
  const { getCart, saveCart, setQty } = createCartApi();

  saveCart([{ id: "p1", qty: 1 }]);
  setQty("p1", 0);

  assert.deepEqual(getCart(), []);
});

test("setQty removes line item when quantity goes below one", () => {
  const { getCart, saveCart, setQty } = createCartApi();

  saveCart([{ id: "p1", qty: 2 }]);
  setQty("p1", -1);

  assert.deepEqual(getCart(), []);
});

test("setQty keeps other items when one is removed at zero", () => {
  const { getCart, saveCart, setQty } = createCartApi();

  saveCart([
    { id: "p1", qty: 1 },
    { id: "p2", qty: 3 },
  ]);
  setQty("p1", 0);

  assert.deepEqual(getCart(), [{ id: "p2", qty: 3 }]);
});

test("setQty updates quantity when above zero", () => {
  const { getCart, saveCart, setQty } = createCartApi();

  saveCart([{ id: "p1", qty: 2 }]);
  setQty("p1", 5);

  assert.deepEqual(getCart(), [{ id: "p1", qty: 5 }]);
});
