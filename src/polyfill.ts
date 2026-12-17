// Node 18 does not always expose the Web Crypto API as a bare `crypto`
// global (the MCP SDK's Streamable HTTP transport uses crypto.randomUUID()).
// Install Node's WebCrypto implementation when the global is missing.
import { webcrypto } from "node:crypto";

if (typeof globalThis.crypto === "undefined" || typeof globalThis.crypto.randomUUID !== "function") {
  Object.defineProperty(globalThis, "crypto", {
    value: webcrypto,
    configurable: true,
    writable: true
  });
}
