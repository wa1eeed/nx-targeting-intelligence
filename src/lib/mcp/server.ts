import { zodToJsonSchema } from "zod-to-json-schema";
import { tools, runTool } from "./tools";

const PROTOCOL_VERSION = "2025-06-18";
const SERVER_INFO = { name: "nx-targeting-intelligence", version: "0.1.0" };

type RpcRequest = {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: any;
};

function result(id: any, res: unknown) {
  return { jsonrpc: "2.0", id, result: res };
}
function error(id: any, code: number, message: string, data?: unknown) {
  return { jsonrpc: "2.0", id, error: { code, message, data } };
}

function listToolsResult() {
  return {
    tools: tools.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: zodToJsonSchema(t.schema, { target: "openApi3", $refStrategy: "none" }),
    })),
  };
}

/**
 * Handle a single JSON-RPC message. Returns a response object, or null for
 * notifications (no id). Stateless — safe for serverless/edge request handling.
 */
export async function handleRpc(msg: RpcRequest): Promise<object | null> {
  const { id, method } = msg;
  const isNotification = id === undefined || id === null;

  try {
    switch (method) {
      case "initialize":
        return result(id, {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
        });

      case "notifications/initialized":
      case "notifications/cancelled":
        return null;

      case "ping":
        return result(id, {});

      case "tools/list":
        return result(id, listToolsResult());

      case "tools/call": {
        const name = msg.params?.name as string;
        const args = msg.params?.arguments ?? {};
        try {
          const out = await runTool(name, args, { source: "mcp" });
          return result(id, {
            content: [{ type: "text", text: JSON.stringify(out ?? null, null, 2) }],
          });
        } catch (e: any) {
          // Tool execution errors are returned as tool results with isError,
          // per MCP guidance, so the model can read and react to them.
          return result(id, {
            content: [{ type: "text", text: `Error: ${e?.message ?? "tool failed"}` }],
            isError: true,
          });
        }
      }

      default:
        if (isNotification) return null;
        return error(id, -32601, `Method not found: ${method}`);
    }
  } catch (e: any) {
    if (isNotification) return null;
    return error(id, -32603, e?.message ?? "Internal error");
  }
}

export async function handleMessage(body: unknown): Promise<object | object[] | null> {
  if (Array.isArray(body)) {
    const responses = await Promise.all(body.map((m) => handleRpc(m as RpcRequest)));
    const filtered = responses.filter((r): r is object => r !== null);
    return filtered.length ? filtered : null;
  }
  return handleRpc(body as RpcRequest);
}
