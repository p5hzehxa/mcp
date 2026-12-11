import { createMcpHandler } from "agents/mcp/server";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const MAX_NAME_LEN = 80;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 60;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT_MAX;
}

function sanitizeText(input: string): string {
  return input.replace(/[\u0000-\u001F\u007F<>]/g, "").trim();
}

function createServer() {
  const server = new McpServer({
    name: "Hello MCP Server",
    version: "1.0.0",
  });

  server.registerTool(
    "hello",
    {
      description: "Returns a greeting message",
      inputSchema: z.object({
        name: z.string().trim().min(1).max(MAX_NAME_LEN).optional(),
      }),
    },
    async ({ name }) => {
      const safeName = name ? sanitizeText(name) || "World" : "World";
      return {
        content: [{ type: "text", text: `Hello, ${safeName}!` }],
      };
    }
  );

  return server;
}

const handler = createMcpHandler(createServer);

const workerHandler = {
  async fetch(request: Request, env: Env & { MCP_API_KEY?: string }, ctx: ExecutionContext) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization, mcp-session-id",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
    if (isRateLimited(clientIp)) {
      return new Response(JSON.stringify({ error: "Too many requests" }), {
        status: 429,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (env.MCP_API_KEY) {
      const auth = request.headers.get("Authorization") || "";
      if (auth !== `Bearer ${env.MCP_API_KEY}`) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    try {
      const res = await handler(request, env, ctx);
      const headers = new Headers(res.headers);
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("X-Frame-Options", "DENY");
      headers.set("Referrer-Policy", "no-referrer");
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers,
      });
    } catch {
      return new Response(JSON.stringify({ error: "Internal server error" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
  },
};


const workerExport = {
  async fetch(request: Request, env: any, ctx: any) {
    return await handler(request, env, ctx);
  }
};
export default workerExport;
export const fetch = workerExport.fetch.bind(workerExport);
