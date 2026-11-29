import { NextRequest, NextResponse } from "next/server";
import { handleMessage } from "@/lib/mcp/server";
import { env } from "@/lib/env";
import { timingSafeEqual } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function unauthorized() {
  // No `WWW-Authenticate` header on purpose: it would make MCP clients (e.g.
  // Claude connectors) start an OAuth sign-in/registration flow. This server
  // authenticates with a static Bearer token (or the token-in-URL route), so a
  // plain 401 is returned with no auth challenge.
  return new NextResponse(
    JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Unauthorized" } }),
    {
      status: 401,
      headers: { "content-type": "application/json" },
    },
  );
}

function checkAuth(req: NextRequest): boolean {
  if (!env.mcpToken) return false; // never allow if no token configured
  const header = req.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  return timingSafeEqual(match[1].trim(), env.mcpToken);
}

export async function POST(req: NextRequest) {
  if (!checkAuth(req)) return unauthorized();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
      { status: 400 },
    );
  }

  const response = await handleMessage(body);

  // Notifications only → 202 Accepted with no body.
  if (response === null) {
    return new NextResponse(null, { status: 202 });
  }
  return NextResponse.json(response, {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

// Streamable HTTP clients may open a GET stream; we run stateless, so decline.
export async function GET(req: NextRequest) {
  if (!checkAuth(req)) return unauthorized();
  return new NextResponse("Method Not Allowed", { status: 405, headers: { allow: "POST" } });
}
