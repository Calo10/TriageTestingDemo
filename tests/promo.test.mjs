import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function loadApp() {
  const store = {};
  const localStorage = {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, value) => {
      store[key] = String(value);
    },
    removeItem: (key) => {
      delete store[key];
    },
  };

  const context = {
    localStorage,
    console,
    setTimeout,
    document: {
      getElementById: () => null,
      addEventListener: () => {},
    },
  };
  vm.createContext(context);

  const dataJs = readFileSync(new URL("../data.js", import.meta.url), "utf8");
  const appJs = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  vm.runInContext(`${dataJs}\n${appJs}`, context);

  return context;
}

describe("promo code discount (KAN-16)", () => {
  test("SAVE10 applies a single 10% discount", () => {
    const { computeTotals } = loadApp();
    const cart = [{ id: "p3", qty: 2 }];

    const totals = computeTotals(cart, "SAVE10");

    assert.equal(totals.discountRate, 0.1);
    assert.ok(Math.abs(totals.discount - 9.998) < 0.001);
  });

  test("invalid or missing promo applies no discount", () => {
    const { computeTotals } = loadApp();
    const cart = [{ id: "p3", qty: 1 }];

    assert.equal(computeTotals(cart, "").discountRate, 0);
    assert.equal(computeTotals(cart, "INVALID").discountRate, 0);
  });

  test("repeated apply does not stack discount rate", () => {
    const { computeTotals, setAppliedPromo, localStorage } = loadApp();
    const cart = [{ id: "p3", qty: 2 }];

    setAppliedPromo("SAVE10");
    localStorage.setItem("quickcart_discount_rate", "0.3");

    const totals = computeTotals(cart, "SAVE10");

    assert.equal(totals.discountRate, 0.1);
    assert.ok(Math.abs(totals.discount - 9.998) < 0.001);
  });
});
