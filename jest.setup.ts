/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-require-imports, @typescript-eslint/no-unused-vars */
import "@testing-library/jest-dom";

try {
  const fetch = require("node-fetch");
  const Response = fetch.Response;

  if (!Response.json) {
    Response.json = function (data: any, init: any) {
      const headers = new fetch.Headers(init?.headers);
      if (!headers.has("content-type")) {
        headers.set("content-type", "application/json");
      }
      return new Response(JSON.stringify(data), {
        ...init,
        headers,
      });
    };
  }

  if (!globalThis.fetch) globalThis.fetch = fetch;
  if (!globalThis.Headers) globalThis.Headers = fetch.Headers;
  if (!globalThis.Request) globalThis.Request = fetch.Request;
  if (!globalThis.Response) globalThis.Response = Response;

  if (typeof window !== "undefined") {
    if (!window.fetch) (window as any).fetch = fetch;
    if (!window.Headers) (window as any).Headers = fetch.Headers;
    if (!window.Request) (window as any).Request = fetch.Request;
    if (!window.Response) (window as any).Response = Response;
  }
} catch (e) {
  // node-fetch fallback
}

if (typeof global.TextEncoder === "undefined") {
  const { TextEncoder, TextDecoder } = require("util");
  global.TextEncoder = TextEncoder;
  global.TextDecoder = TextDecoder;
}
