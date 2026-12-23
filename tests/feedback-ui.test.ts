import assert from "node:assert/strict";
import test from "node:test";
import { feedbackHref, pagePath, sectionOf, spaceFromPath, thumbAriaLabel, thumbKey, validIntent } from "../lib/feedback.ts";
test("feedback helpers carry page, space, section and corpus hash", () => {
  assert.equal(pagePath("/spaces/torus-2"), "/spaces/torus-2/"); assert.equal(pagePath("/"), "/");
  assert.equal(sectionOf("/spaces/torus-2/"), "spaces"); assert.equal(sectionOf("/"), "home");
  assert.equal(spaceFromPath("/spaces/torus-2/"), "torus-2"); assert.equal(spaceFromPath("/spaces/"), undefined);
  const href = feedbackHref({ page: "/spaces/torus-2/", space: "torus-2", section: "spaces", corpusSha256: "abc" });
  assert.match(href, /^\/feedback\/\?/); assert.match(href, /page=%2Fspaces%2Ftorus-2%2F/);
  assert.match(href, /space=torus-2/); assert.match(href, /section=spaces/); assert.match(href, /corpus_sha256=abc/);
  assert.equal(thumbKey("/spaces/torus-2/", "space:groups", "HZ"), "thumb:/spaces/torus-2/|space:groups|HZ");
  assert.equal(thumbAriaLabel("Homotopy groups", "up"), "Helpful for Homotopy groups");
  assert.equal(thumbAriaLabel("Homotopy groups", "down"), "Not helpful for Homotopy groups");
  assert.equal(validIntent("review"), "review"); assert.equal(validIntent("bad"), undefined);
});
