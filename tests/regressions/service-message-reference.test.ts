import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseServiceMessageReference } from "../../artifacts/nearbuy-business/lib/serviceMessageReference";

test("parses service references and preserves the rest of the message", () => {
  assert.deepEqual(
    parseServiceMessageReference(
      "[Service: Coiffure | ref:service:6ae3004ef7628c00aea92263]\nEst-ce disponible samedi ?",
    ),
    {
      serviceId: "6ae3004ef7628c00aea92263",
      serviceName: "Coiffure",
      body: "Est-ce disponible samedi ?",
    },
  );
});

test("ignores messages without a valid service reference", () => {
  assert.equal(parseServiceMessageReference("Bonjour"), null);
  assert.equal(
    parseServiceMessageReference("[Service: Coiffure | ref:service:invalid]"),
    null,
  );
});

test("service-reference actions open the prefilled service editor", () => {
  const chat = readFileSync(
    new URL("../../artifacts/nearbuy-business/app/(home)/shops/[shopId]/chat/[conversationId].tsx", import.meta.url),
    "utf8",
  );
  assert.match(chat, /parseServiceMessageReference\(item\.text\)/);
  assert.match(chat, /edit-service\?serviceId=\$\{itemReference\.id\}/);
  assert.match(chat, /chat-\$\{itemReference\.type\}-\$\{itemReference\.id\}/);
});
