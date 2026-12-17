import { afterEach, describe, expect, it, vi } from "vitest";
import { buildQueryString, PanelClient, PanelHttpError } from "../src/panel-client.js";

describe("PanelClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds query strings and skips empty values", () => {
    expect(
      buildQueryString({ daemonId: "d1", page: 2, flag: true, skip: undefined, nil: null })
    ).toBe("?daemonId=d1&page=2&flag=true");
    expect(buildQueryString({ tag: ["a", "b"] })).toBe("?tag=%5B%22a%22%2C%22b%22%5D");
  });

  it("sends API key and requested content", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.method).toBe("POST");
      const headers = init?.headers as Record<string, string>;
      expect(headers["x-request-api-key"]).toBe("secretkey");
      expect(headers["Content-Type"]).toBe("application/json");
      expect(init?.body).toBe(JSON.stringify({ hello: "world" }));
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new PanelClient({
      baseUrl: "http://127.0.0.1:23333/",
      apiKey: "secretkey",
      timeoutMs: 1000
    });
    const result = await client.request({
      method: "POST",
      path: "/overview/setting",
      query: { a: "1" },
      body: { hello: "world" }
    });
    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "http://127.0.0.1:23333/api/overview/setting?a=1"
    );
  });

  it("returns plain text responses as strings", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("log text", { status: 200, headers: { "content-type": "text/plain" } }))
    );
    const client = new PanelClient({ baseUrl: "http://localhost:23333", apiKey: "k", timeoutMs: 1000 });
    const result = await client.request({ method: "GET", path: "/protected_instance/outputlog" });
    expect(result).toBe("log text");
  });

  it("throws PanelHttpError on non-2xx responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("forbidden", { status: 403 }))
    );
    const client = new PanelClient({ baseUrl: "http://localhost:23333", apiKey: "k", timeoutMs: 1000 });
    await expect(client.request({ method: "GET", path: "/instance" })).rejects.toBeInstanceOf(
      PanelHttpError
    );
  });

  it("supports per-client key override", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers["x-request-api-key"]).toBe("otherkey");
      return new Response("true", { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const client = new PanelClient({ baseUrl: "http://localhost:23333", apiKey: "k", timeoutMs: 1000 });
    const result = await client.withApiKey("otherkey").request({ method: "GET", path: "/ping" });
    expect(result).toBe(true);
  });
});
