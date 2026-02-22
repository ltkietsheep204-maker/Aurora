import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// This route is no longer needed as wallet data is fetched per-address
// Keeping it for backwards compatibility
export async function GET() {
  return NextResponse.json({
    wallets: [],
    message: "Use /api/wallets/[address] for wallet-specific data",
  });
}
