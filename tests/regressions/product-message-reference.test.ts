import assert from "node:assert/strict";
import test from "node:test";
import { parseProductMessageReference } from "../../artifacts/nearbuy-business/lib/productMessageReference";

test("parses product context and keeps the customer message", () => {
  assert.deepEqual(
    parseProductMessageReference(
      "[Product: Shirt long | ref:product:6ad9335caa90398d75d05baf]\nBonjour, ce produit est-il disponible ?",
    ),
    {
      productId: "6ad9335caa90398d75d05baf",
      productName: "Shirt long",
      body: "Bonjour, ce produit est-il disponible ?",
    },
  );
});

test("accepts French product labels and leaves other messages untouched", () => {
  assert.equal(
    parseProductMessageReference(
      "[Produit: Robe bleue | ref:product:6ad9335caa90398d75d05baf] Vous l'avez en M ?",
    )?.productName,
    "Robe bleue",
  );
  assert.equal(
    parseProductMessageReference("[Service: Coiffure | ref:service:6ae3004ef7628c00aea92263]"),
    null,
  );
  assert.equal(parseProductMessageReference("Bonjour"), null);
});
