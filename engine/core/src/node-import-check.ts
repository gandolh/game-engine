import * as core from "@engine/core";
import * as render from "@engine/core/render";

if (typeof core.createRenderer !== "function") {
  throw new Error("node-import-check: @engine/core did not resolve createRenderer");
}
if (typeof render.createRenderer !== "function") {
  throw new Error("node-import-check: @engine/core/render did not resolve createRenderer");
}

// eslint-disable-next-line no-console -- deliberate: the parent test greps stdout for this
console.log("NODE_IMPORT_CHECK_OK");
