/**
 * Node HTTP shim so the MCP gateway can run in a container (Glama builds from
 * the repo Dockerfile) as well as on Cloudflare Workers.
 *
 * There is no duplicated protocol logic here: it imports the Workers module and
 * adapts Node's req/res to the Web Fetch API objects that worker.js expects.
 * Node 18+ provides global Request/Response/Headers/URL, so worker.js runs
 * unmodified.
 */
import http from "node:http";
import worker from "./worker.js";

const PORT = Number(process.env.PORT || 3000);

function toWebRequest(req) {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v === undefined) continue;
    headers.set(k, Array.isArray(v) ? v.join(", ") : String(v));
  }
  // Only reachable methods are POST/GET/DELETE/OPTIONS; no body on GET/DELETE.
  const hasBody = req.method !== "GET" && req.method !== "DELETE";
  return new Request(url.toString(), {
    method: req.method,
    headers,
    ...(hasBody ? { body: req, duplex: "half" } : {}),
  });
}

async function writeWebResponse(res, webResponse) {
  const headers = {};
  webResponse.headers.forEach((v, k) => {
    headers[k] = v;
  });
  const body = webResponse.body ? Buffer.from(await webResponse.arrayBuffer()) : null;
  res.writeHead(webResponse.status, headers);
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    const webResponse = await worker.fetch(toWebRequest(req), process.env);
    await writeWebResponse(res, webResponse);
  } catch (e) {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: String(e) }));
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`munchausen-crypto-analytics MCP listening on :${PORT} (POST /mcp)`);
});