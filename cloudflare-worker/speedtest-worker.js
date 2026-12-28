/**
 * BenchRig speed-test Worker (Cloudflare Workers, free tier).
 *
 * Gives you a CORS-enabled speed-test endpoint you fully control, so BenchRig
 * can test against *your* Worker instead of (or in addition to) Cloudflare's
 * shared edge. It can also proxy any upstream server that lacks CORS, which
 * lets you test against geographically specific origins.
 *
 * Endpoints (all send Access-Control-Allow-Origin: *):
 *   GET  /down?bytes=N        -> N bytes of uncompressible random data (default 25 MiB, max 100 MiB)
 *   POST /up                  -> sinks the body in streaming mode (max 55 MiB), returns { received }
 *   GET  /ping                -> tiny 204 for latency probes
 *   GET  /time                -> { serverTimeMs } for clock-drift calibration
 *   GET  /meta                -> { colo, ip, country, city } from request.cf
 *
 * Note: The arbitrary /proxy?url=... endpoint has been removed to eliminate SSRF risk.
 *
 * Deploy:
 *   1. npm i -g wrangler && wrangler login
 *   2. wrangler deploy   (from this folder; see wrangler.toml below)
 *   3. Add the resulting URL to public/network-servers.json, e.g.:
 *        [{ "key":"myedge", "name":"My Worker", "location":"Cloudflare edge",
 *           "type":"worker", "url":"https://benchrig-speedtest.<you>.workers.dev" }]
 *
 * wrangler.toml:
 *   name = "benchrig-speedtest"
 *   main = "speedtest-worker.js"
 *   compatibility_date = "2024-11-01"
 */

const CORS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "*",
    "Cache-Control": "no-store",
};

const MAX_DOWNLOAD_BYTES = 104_857_600; // 100 MiB
const MAX_UPLOAD_BYTES = 55 * 1024 * 1024; // 55 MiB
let cachedRandomChunk = null;

function getRandomChunk() {
    if (!cachedRandomChunk) {
        cachedRandomChunk = new Uint8Array(65536);
        crypto.getRandomValues(cachedRandomChunk);
    }
    return cachedRandomChunk;
}

export default {
    async fetch(request) {
        const url = new URL(request.url);
        if (request.method === "OPTIONS") return new Response(null, { headers: CORS });

        switch (url.pathname.replace(/\/+$/, "")) {
            case "/down": {
                const randomChunk = getRandomChunk();
                const bytes = Math.min(
                    Math.max(0, parseInt(url.searchParams.get("bytes") || "26214400", 10) || 0),
                    MAX_DOWNLOAD_BYTES,
                );
                let remaining = bytes;
                const stream = new ReadableStream({
                    pull(controller) {
                        if (remaining <= 0) { controller.close(); return; }
                        const n = Math.min(randomChunk.length, remaining);
                        controller.enqueue(n === randomChunk.length ? randomChunk : randomChunk.subarray(0, n));
                        remaining -= n;
                    },
                });
                return new Response(stream, {
                    headers: {
                        ...CORS,
                        "Content-Type": "application/octet-stream",
                        "Content-Encoding": "identity",
                        "Content-Length": String(bytes),
                    },
                });
            }
            case "/up": {
                const declared = parseInt(request.headers.get("content-length") || "0", 10);
                if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES) {
                    return new Response(JSON.stringify({ error: "Payload too large" }), {
                        status: 413,
                        headers: { ...CORS, "Content-Type": "application/json" },
                    });
                }
                let received = 0;
                if (request.body) {
                    const reader = request.body.getReader();
                    while (true) {
                        const { done, value } = await reader.read();
                        if (done) break;
                        received += value ? value.byteLength : 0;
                        if (received > MAX_UPLOAD_BYTES) {
                            await reader.cancel();
                            return new Response(JSON.stringify({ error: "Payload too large" }), {
                                status: 413,
                                headers: { ...CORS, "Content-Type": "application/json" },
                            });
                        }
                    }
                }
                return new Response(JSON.stringify({ received }), {
                    headers: { ...CORS, "Content-Type": "application/json" },
                });
            }
            case "/ping":
                return new Response(null, { status: 204, headers: CORS });
            case "/time":
                return new Response(JSON.stringify({ serverTimeMs: Date.now() }), {
                    headers: { ...CORS, "Content-Type": "application/json" },
                });
            case "/meta": {
                const cf = request.cf || {};
                return new Response(JSON.stringify({ colo: cf.colo, country: cf.country, city: cf.city, ip: request.headers.get("cf-connecting-ip") }), { headers: { ...CORS, "Content-Type": "application/json" } });
            }
            default:
                return new Response("BenchRig speed Worker. See /down, /up, /ping, /time, /meta.", { headers: { ...CORS, "Content-Type": "text/plain" } });
        }
    },
};
