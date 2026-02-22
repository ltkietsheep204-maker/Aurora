import { NextResponse } from "next/server";
import { fetchInsiderFeed } from "@/lib/onchainService";
import { ChainId } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const chain = (searchParams.get("chain") || "ethereum") as ChainId;
  const minVolume = parseInt(searchParams.get("minVolume") || "1000");

  try {
    const activities = await fetchInsiderFeed(chain, minVolume);

    return NextResponse.json({
      activities,
      count: activities.length,
      chain,
      source: "live",
    });
  } catch (err) {
    console.error("Insider feed API error:", err);
    return NextResponse.json(
      { error: "Failed to fetch insider feed", activities: [] },
      { status: 500 }
    );
  }
}
