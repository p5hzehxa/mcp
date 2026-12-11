const MAX_NAME_LEN = 80;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 60;
const rateBuckets = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT_MAX;
}

function sanitizeText(input) {
  return String(input || "").replace(/[\u0000-\u001F\u007F<>]/g, "").trim();
}

function jsonRpcResult(id, result) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function jsonRpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function computeCalc(op, a, b) {
  if (typeof a !== "number" || !Number.isFinite(a) || typeof b !== "number" || !Number.isFinite(b)) {
    return { error: "Arguments 'a' and 'b' must be finite numbers" };
  }
  if (op === "add") return { result: a + b };
  if (op === "sub") return { result: a - b };
  if (op === "mul") return { result: a * b };
  if (op === "div") {
    if (b === 0) return { error: "Division by zero" };
    return { result: a / b };
  }
  return { error: "Unsupported operation. Use add, sub, mul, or div" };
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization, X-API-Key"
        }
      });
    }

    const requiredKey = typeof env?.MCP_API_KEY === "string" ? env.MCP_API_KEY.trim() : "";
    if (requiredKey) {
      const authHeader = request.headers.get("Authorization") || "";
      const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      const xApiKey = (request.headers.get("X-API-Key") || "").trim();
      if (bearerToken !== requiredKey && xApiKey !== requiredKey) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" }
        });
      }
    }

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (isRateLimited(ip)) {
      return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
        status: 429,
        headers: { "Content-Type": "application/json" }
      });
    }

    if (request.method === "GET") {
      return new Response(JSON.stringify({ ok: true, name: "Hello MCP Server", version: "1.0.0" }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(JSON.stringify(jsonRpcError(null, -32700, "Parse error")), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const { id, method, params } = body || {};
    let payload;

    if (method === "initialize") {
      payload = jsonRpcResult(id, {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "Hello MCP Server", version: "1.0.0" }
      });
    } else if (method === "tools/list") {
      payload = jsonRpcResult(id, {
        tools: [
          {
            name: "hello",
            description: "Returns a greeting message",
            inputSchema: {
              type: "object",
              properties: {
                name: { type: "string", maxLength: MAX_NAME_LEN }
              }
            }
          },
          {
            name: "time",
            description: "Returns current UTC time and Asia/Amman time",
            inputSchema: {
              type: "object",
              properties: {}
            }
          },
          {
            name: "ping",
            description: "Returns server status and current UTC timestamp",
            inputSchema: {
              type: "object",
              properties: {}
            }
          },
          {
            name: "calc",
            description: "Performs basic arithmetic (add, sub, mul, div) on two numbers",
            inputSchema: {
              type: "object",
              required: ["op", "a", "b"],
              properties: {
                op: { type: "string", enum: ["add", "sub", "mul", "div"] },
                a: { type: "number" },
                b: { type: "number" }
              }
            }
          }
        ]
      });
    } else if (method === "tools/call") {
      const toolName = params?.name;
      if (toolName === "hello") {
        const rawName = params?.arguments?.name;
        if (rawName !== undefined && typeof rawName !== "string") {
          payload = jsonRpcError(id, -32602, "Invalid name argument");
        } else {
          const clean = sanitizeText(rawName).slice(0, MAX_NAME_LEN);
          const safeName = clean || "World";
          payload = jsonRpcResult(id, {
            content: [{ type: "text", text: `Hello, ${safeName}!` }]
          });
        }
      } else if (toolName === "time") {
        const now = new Date();
        const amman = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Amman",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false
        }).format(now);
        payload = jsonRpcResult(id, {
          content: [{ type: "text", text: JSON.stringify({ utc: now.toISOString(), asia_amman: amman }) }]
        });
      } else if (toolName === "ping") {
        payload = jsonRpcResult(id, {
          content: [{ type: "text", text: `pong | ${new Date().toISOString()}` }]
        });
      } else if (toolName === "calc") {
        const { op, a, b } = params?.arguments || {};
        const out = computeCalc(op, a, b);
        if (out.error) {
          payload = jsonRpcError(id, -32602, out.error);
        } else {
          payload = jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify({ op, a, b, result: out.result }) }]
          });
        }
      } else {
        payload = jsonRpcError(id, -32601, `Unknown tool: ${toolName}`);
      }
    } else {
      payload = jsonRpcError(id, -32601, `Method not found: ${method}`);
    }

    return new Response(JSON.stringify(payload), {
      headers: { "Content-Type": "application/json" }
    });
  }
};
