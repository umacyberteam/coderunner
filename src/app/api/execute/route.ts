import { NextRequest, NextResponse } from "next/server";
import { executeCode, ExecutionError } from "@/server/execution";
import { enforceRateLimit } from "@/server/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = (forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown").slice(0, 80);
  const rate = enforceRateLimit(ip);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many requests. Please wait before running again." }, {
      status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) }
    });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 150_000) return NextResponse.json({ error: "Request payload is too large." }, { status: 413 });

  try {
    const payload: unknown = await request.json();
    const result = await executeCode(payload);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = error instanceof ExecutionError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status });
  }
}
