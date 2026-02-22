import { NextResponse } from "next/server";
import { fetchSmartMoneyTokens } from "@/lib/onchainService";
import { ChainId } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const chain = (searchParams.get("chain") || "ethereum") as ChainId;

  try {
    const tokens = await fetchSmartMoneyTokens(chain);

    return NextResponse.json({
      tokens,
      count: tokens.length,
      chain,
      source: "live",
    });
  } catch (err) {
    console.error("Smart money API error:", err);
    return NextResponse.json(
      { error: "Failed to fetch smart money data", tokens: [] },
      { status: 500 }
    );
  }
}
