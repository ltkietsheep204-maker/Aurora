import { NextResponse } from "next/server";
import { fetchAllTokensForChain, searchTokens } from "@/lib/dexService";
import { generateTokens } from "@/lib/mockData";
import { ChainId } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const chain = (searchParams.get("chain") || "ethereum") as ChainId;
  const q = searchParams.get("q") || "";
  const category = searchParams.get("category") || "all";

  try {
    // If user searches, use DexScreener search
    if (q) {
      const tokens = await searchTokens(q);
      return NextResponse.json({ tokens, source: "dexscreener" });
    }

    // Otherwise fetch all token data from DEX APIs
    const tokens = await fetchAllTokensForChain(chain, { category });

    // If API returned tokens, use them
    if (tokens.length > 0) {
      return NextResponse.json({ tokens, source: "live" });
    }

    // Fallback to mock data if APIs are down
    const mockTokens = generateTokens(chain, 120);
    return NextResponse.json({ tokens: mockTokens, source: "mock" });
  } catch (error) {
    // Fallback to mock data on error
    const mockTokens = generateTokens(chain, 120);
    return NextResponse.json({ tokens: mockTokens, source: "mock" });
  }
}
