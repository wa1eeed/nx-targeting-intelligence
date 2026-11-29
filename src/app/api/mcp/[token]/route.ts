import { NextRequest, NextResponse } from "next/server";
import { handleMessage } from "@/lib/mcp/server";
import { env } from "@/lib/env";
import { timingSafeEqual } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Token-in-URL variant of the MCP endpoint:
//   https://host/api/mcp/<MCP_TOKEN>
// The token travels in the path, so the connector needs no Authorization header
// and no OAuth. Crucially, an invalid/missing token returns 403 WITHOUT a
// WWW-Authenticate header, so clients (e.g. Claude connectors) do NOT start an
// OAuth sign-in/registration flow — they just treat it as an unauthenticated
// server. Intended for a single internal operator; keep the URL secret.

function forbidden() {
  return new NextResponse(
    JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Forbidden" } }),
    { status: 403, headers: { "content-type": "application/json" } },
  );
}

function checkToken(token: string | undefined): boolean {
  if (!env.mcpToken || !token) return false;
  return timingSafeEqual(decodeURIComponent(token), env.mcpToken);
}

export async function POST(req: NextRequest, { params }: { params: { token: string } }) {
  if (!checkToken(params.token)) return forbidden();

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
  if (response === null) return new NextResponse(null, { status: 202 });
  return NextResponse.json(response, { status: 200 });
}

export async function GET(_req: NextRequest, { params }: { params: { token: string } }) {
  // A plain GET with a valid token returns 200 (some clients probe the URL on
  // connect). Stateless server: no SSE stream.
  if (!checkToken(params.token)) return forbidden();
  return NextResponse.json({ ok: true, transport: "streamable-http", mode: "stateless" });
}
