import { Token, Wallet, WalletTokenTrade, ChainPnlSummary, InsiderActivity, ChainId } from "@/types";

// ── Randomizer helpers ──
const r = (min: number, max: number) => Math.random() * (max - min) + min;
const ri = (min: number, max: number) => Math.floor(r(min, max));

// Seeded PRNG (mulberry32) – deterministic random based on address
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return Math.abs(hash);
}

function createSeededRng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededR(rng: () => number, min: number, max: number) {
  return rng() * (max - min) + min;
}
function seededRi(rng: () => number, min: number, max: number) {
  return Math.floor(seededR(rng, min, max));
}

// CoinGecko icon base URL helper
const cgIcon = (id: string) => `https://assets.coingecko.com/coins/images/${id}`;

interface TokenMeta {
  symbol: string;
  name: string;
  price: number;
  logo: string;
  chain?: ChainId;
}

const TOKEN_DATA: TokenMeta[] = [
  // ── Major Layer 1s ──
  { symbol: "ETH", name: "Ethereum", price: 3450, logo: cgIcon("279/small/ethereum.png") },
  { symbol: "BTC", name: "Bitcoin (Wrapped)", price: 97500, logo: cgIcon("7598/small/wrapped_bitcoin_wbtc.png") },
  { symbol: "SOL", name: "Solana", price: 195, logo: cgIcon("4128/small/solana.png") },
  { symbol: "BNB", name: "BNB", price: 610, logo: cgIcon("825/small/bnb-icon2_2x.png") },
  { symbol: "AVAX", name: "Avalanche", price: 35.2, logo: cgIcon("12559/small/Avalanche_Circle_RedWhite_Trans.png") },
  { symbol: "MATIC", name: "Polygon", price: 0.38, logo: cgIcon("4713/small/polygon.png") },
  { symbol: "ARB", name: "Arbitrum", price: 0.82, logo: cgIcon("16547/small/photo_2023-03-29_21.11.31.jpeg") },
  { symbol: "OP", name: "Optimism", price: 1.65, logo: cgIcon("25244/small/Optimism.png") },
  { symbol: "FTM", name: "Fantom", price: 0.72, logo: cgIcon("4001/small/Fantom_round.png") },
  { symbol: "NEAR", name: "NEAR Protocol", price: 5.12, logo: cgIcon("10365/small/near.jpg") },
  { symbol: "ATOM", name: "Cosmos Hub", price: 8.95, logo: cgIcon("1481/small/cosmos_hub.png") },
  { symbol: "DOT", name: "Polkadot", price: 6.8, logo: cgIcon("12171/small/polkadot.png") },
  { symbol: "APT", name: "Aptos", price: 8.5, logo: cgIcon("26455/small/aptos_round.png") },
  { symbol: "SUI", name: "Sui", price: 3.45, logo: cgIcon("26375/small/sui_asset.jpeg") },
  { symbol: "SEI", name: "Sei", price: 0.42, logo: cgIcon("28205/small/Sei_Logo_-_Transparent.png") },
  { symbol: "INJ", name: "Injective", price: 22.5, logo: cgIcon("12882/small/Secondary_Symbol.png") },
  { symbol: "TIA", name: "Celestia", price: 5.8, logo: cgIcon("31967/small/tia.jpg") },
  { symbol: "STX", name: "Stacks", price: 1.85, logo: cgIcon("2069/small/Stacks_logo_full.png") },
  { symbol: "TON", name: "Toncoin", price: 5.35, logo: cgIcon("17980/small/ton_symbol.png") },
  { symbol: "TRX", name: "Tron", price: 0.241, logo: cgIcon("1094/small/tron-logo.png") },

  // ── DeFi Blue-chips ──
  { symbol: "AAVE", name: "Aave", price: 267, logo: cgIcon("12645/small/AAVE.png") },
  { symbol: "UNI", name: "Uniswap", price: 9.2, logo: cgIcon("12504/small/uni.jpg") },
  { symbol: "LINK", name: "Chainlink", price: 22.6, logo: cgIcon("877/small/chainlink-new-logo.png") },
  { symbol: "MKR", name: "Maker", price: 1650, logo: cgIcon("1364/small/Mark_Maker.png") },
  { symbol: "SNX", name: "Synthetix", price: 2.35, logo: cgIcon("3406/small/SNX.png") },
  { symbol: "CRV", name: "Curve DAO", price: 0.68, logo: cgIcon("12124/small/Curve.png") },
  { symbol: "LDO", name: "Lido DAO", price: 1.8, logo: cgIcon("13573/small/Lido_DAO.png") },
  { symbol: "COMP", name: "Compound", price: 52, logo: cgIcon("10775/small/COMP.png") },
  { symbol: "SUSHI", name: "SushiSwap", price: 0.95, logo: cgIcon("12271/small/512x512_Logo_no_chop.png") },
  { symbol: "1INCH", name: "1inch Network", price: 0.27, logo: cgIcon("13469/small/1inch-token.png") },
  { symbol: "BAL", name: "Balancer", price: 2.8, logo: cgIcon("11683/small/Balancer.png") },
  { symbol: "YFI", name: "yearn.finance", price: 7200, logo: cgIcon("11849/small/yfi-192x192.png") },
  { symbol: "DYDX", name: "dYdX", price: 1.15, logo: cgIcon("17500/small/dydx.png") },
  { symbol: "GMX", name: "GMX", price: 28.5, logo: cgIcon("18323/small/arbritrum_gmx.png") },
  { symbol: "PENDLE", name: "Pendle", price: 4.8, logo: cgIcon("15069/small/Pendle_Logo_Normal-03.png") },
  { symbol: "INST", name: "Instadapp", price: 6.7, logo: cgIcon("14688/small/instadapp.png") },
  { symbol: "RPL", name: "Rocket Pool", price: 18.5, logo: cgIcon("2090/small/rocket_pool_%28RPL%29.png") },
  { symbol: "SSV", name: "SSV Network", price: 22, logo: cgIcon("15767/small/ssv.png") },
  { symbol: "EIGEN", name: "EigenLayer", price: 3.2, logo: "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xec53bF9167f50cDEB3Ae105f56099aaaB9061F83/logo.png" },
  { symbol: "ETHFI", name: "Ether.fi", price: 2.1, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/29814.png" },

  // ── Meme Coins ──
  { symbol: "PEPE", name: "Pepe", price: 0.000012, logo: cgIcon("33264/small/pepe-logo.png") },
  { symbol: "DOGE", name: "Dogecoin", price: 0.32, logo: cgIcon("5/small/dogecoin.png") },
  { symbol: "SHIB", name: "Shiba Inu", price: 0.000022, logo: cgIcon("11939/small/shiba.png") },
  { symbol: "FLOKI", name: "FLOKI", price: 0.00016, logo: cgIcon("13672/small/floki.png") },
  { symbol: "BONK", name: "Bonk", price: 0.000025, logo: cgIcon("28600/small/bonk.jpg") },
  { symbol: "WIF", name: "dogwifhat", price: 1.85, logo: cgIcon("33566/small/dogwifhat.jpg") },
  { symbol: "MEME", name: "Memecoin", price: 0.0032, logo: cgIcon("33266/small/memecoin.png") },
  { symbol: "PORK", name: "PepeFork", price: 0.0000016, logo: cgIcon("34541/small/pepefork.png") },
  { symbol: "MOG", name: "Mog Coin", price: 0.0000018, logo: cgIcon("30335/small/mog.png") },
  { symbol: "BRETT", name: "Brett", price: 0.12, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/30096.png" },
  { symbol: "NEIRO", name: "First Neiro", price: 0.00068, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/32994.png" },
  { symbol: "SPX", name: "SPX6900", price: 0.85, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/27538.png" },
  { symbol: "POPCAT", name: "Popcat", price: 0.62, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/28782.png" },
  { symbol: "TURBO", name: "Turbo", price: 0.0065, logo: cgIcon("30535/small/turbo.png") },
  { symbol: "MYRO", name: "Myro", price: 0.08, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/28736.png" },

  // ── Layer 2 & Infrastructure ──
  { symbol: "STRK", name: "Starknet", price: 0.45, logo: cgIcon("26997/small/starknet.png") },
  { symbol: "ZK", name: "zkSync", price: 0.15, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/24091.png" },
  { symbol: "MANTA", name: "Manta Network", price: 1.2, logo: cgIcon("30208/small/manta.png") },
  { symbol: "METIS", name: "Metis", price: 42, logo: cgIcon("15342/small/metis.png") },
  { symbol: "IMX", name: "Immutable", price: 1.55, logo: cgIcon("17233/small/immutableX-symbol-BLK-RGB.png") },
  { symbol: "BLUR", name: "Blur", price: 0.28, logo: cgIcon("28453/small/blur.png") },
  { symbol: "RNDR", name: "Render", price: 7.2, logo: cgIcon("11636/small/rndr.png") },
  { symbol: "FET", name: "Fetch.ai", price: 2.1, logo: cgIcon("5681/small/Fetch.jpg") },
  { symbol: "OCEAN", name: "Ocean Protocol", price: 0.85, logo: cgIcon("3132/small/ocean-protocol-logo.jpg") },
  { symbol: "GRT", name: "The Graph", price: 0.22, logo: cgIcon("13397/small/Graph_Token.png") },

  // ── Gaming & Metaverse ──
  { symbol: "AXS", name: "Axie Infinity", price: 6.5, logo: cgIcon("13029/small/axie_infinity_logo.png") },
  { symbol: "SAND", name: "The Sandbox", price: 0.42, logo: cgIcon("12129/small/sandbox_logo.jpg") },
  { symbol: "MANA", name: "Decentraland", price: 0.38, logo: cgIcon("2090/small/Decentraland.png") },
  { symbol: "GALA", name: "Gala", price: 0.035, logo: cgIcon("12493/small/GALA-COINGECKO.png") },
  { symbol: "ILV", name: "Illuvium", price: 38, logo: cgIcon("14468/small/illuvium.png") },
  { symbol: "PIXEL", name: "Pixels", price: 0.18, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/29335.png" },
  { symbol: "PORTAL", name: "Portal", price: 0.35, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/29555.png" },

  // ── AI Tokens ──
  { symbol: "TAO", name: "Bittensor", price: 480, logo: cgIcon("28452/small/TAO.png") },
  { symbol: "OLAS", name: "Autonolas", price: 1.5, logo: cgIcon("29520/small/autonolas.png") },
  { symbol: "ARKM", name: "Arkham", price: 1.65, logo: cgIcon("31370/small/arkham.png") },
  { symbol: "WLD", name: "Worldcoin", price: 2.8, logo: cgIcon("31069/small/worldcoin.jpeg") },
  { symbol: "AI16Z", name: "ai16z", price: 0.95, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/34274.png" },
  { symbol: "VIRTUAL", name: "Virtuals Protocol", price: 1.85, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/33891.png" },

  // ── Stablecoins & LSDs ──
  { symbol: "USDT", name: "Tether", price: 1.0, logo: cgIcon("325/small/Tether.png") },
  { symbol: "USDC", name: "USD Coin", price: 1.0, logo: cgIcon("6319/small/usdc.png") },
  { symbol: "DAI", name: "Dai", price: 1.0, logo: cgIcon("9956/small/Badge_Dai.png") },
  { symbol: "stETH", name: "Lido Staked ETH", price: 3440, logo: cgIcon("13442/small/steth_logo.png") },
  { symbol: "rETH", name: "Rocket Pool ETH", price: 3600, logo: cgIcon("20764/small/reth.png") },
  { symbol: "cbETH", name: "Coinbase Wrapped ETH", price: 3480, logo: cgIcon("22572/small/cbeth.png") },
  { symbol: "weETH", name: "Wrapped eETH", price: 3500, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/29270.png" },
  { symbol: "USR", name: "USR Token", price: 1.0, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/33865.png" },

  // ── DEX / Perps Tokens ──
  { symbol: "JUP", name: "Jupiter", price: 0.85, logo: cgIcon("31035/small/jup.png") },
  { symbol: "RAY", name: "Raydium", price: 4.5, logo: cgIcon("13928/small/PSigc4ie_400x400.jpg") },
  { symbol: "ORCA", name: "Orca", price: 3.8, logo: cgIcon("17547/small/Orca_Logo.png") },
  { symbol: "JOE", name: "Trader Joe", price: 0.42, logo: cgIcon("17187/small/joe_200x200.png") },
  { symbol: "CAKE", name: "PancakeSwap", price: 2.5, logo: cgIcon("12632/small/pancakeswap-cake-logo_%281%29.png") },
  { symbol: "VELO", name: "Velodrome", price: 0.12, logo: cgIcon("25783/small/velo.png") },
  { symbol: "AERO", name: "Aerodrome", price: 1.35, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/29270.png" },

  // ── Cross-chain & Bridge ──
  { symbol: "W", name: "Wormhole", price: 0.32, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/29587.png" },
  { symbol: "AXL", name: "Axelar", price: 0.72, logo: cgIcon("27277/small/V-65_xQ1_400x400.jpeg") },
  { symbol: "STG", name: "Stargate Finance", price: 0.42, logo: cgIcon("20437/small/stargate.png") },
  { symbol: "ZRO", name: "LayerZero", price: 3.5, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/26997.png" },
  { symbol: "ACX", name: "Across Protocol", price: 0.35, logo: cgIcon("28161/small/across.png") },

  // ── RWA (Real World Assets) ──
  { symbol: "ONDO", name: "Ondo Finance", price: 1.2, logo: cgIcon("26580/small/ONDO.png") },
  { symbol: "CFG", name: "Centrifuge", price: 0.45, logo: cgIcon("13117/small/centrifuge.png") },
  { symbol: "MPL", name: "Maple", price: 18, logo: cgIcon("14097/small/photo_2021-09-02_03.54.56.jpeg") },
  { symbol: "CPOOL", name: "Clearpool", price: 0.18, logo: cgIcon("22229/small/cpool.png") },

  // ── Privacy & Misc ──
  { symbol: "ENS", name: "Ethereum Name Service", price: 28, logo: cgIcon("19785/small/acatxTm8_400x400.jpg") },
  { symbol: "SAFE", name: "Safe", price: 1.2, logo: cgIcon("28515/small/safe.png") },
  { symbol: "CVX", name: "Convex Finance", price: 3.2, logo: cgIcon("15585/small/convex.png") },
  { symbol: "FXS", name: "Frax Share", price: 3.8, logo: cgIcon("13423/small/Frax_Shares_icon.png") },
  { symbol: "CULT", name: "Cult DAO", price: 0.002603, logo: cgIcon("22507/small/cult.png") },
  { symbol: "DOPE", name: "DOPE Token", price: 0.00056, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/12319.png" },
  { symbol: "WHITE", name: "White Token", price: 0.00034, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/28488.png" },
  { symbol: "GME", name: "GameStop (Meme)", price: 0.00031, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/30590.png" },
  { symbol: "PNDC", name: "Panda Coin", price: 0.00032, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/23954.png" },
  { symbol: "SANJI", name: "Sanji Token", price: 0.00053, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/28919.png" },

  // ── More trending tokens ──
  { symbol: "ENA", name: "Ethena", price: 0.92, logo: cgIcon("33049/small/ethena.png") },
  { symbol: "PYTH", name: "Pyth Network", price: 0.35, logo: cgIcon("28641/small/pyth.png") },
  { symbol: "JTO", name: "Jito", price: 3.2, logo: cgIcon("33228/small/jto.png") },
  { symbol: "DYM", name: "Dymension", price: 1.8, logo: cgIcon("34182/small/dym.png") },
  { symbol: "ALT", name: "AltLayer", price: 0.15, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/29344.png" },
  { symbol: "MAVIA", name: "Heroes of Mavia", price: 2.8, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/29349.png" },
  { symbol: "XAI", name: "Xai", price: 0.55, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/29212.png" },
  { symbol: "PANDORA", name: "Pandora", price: 12500, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/29449.png" },
  { symbol: "MODE", name: "Mode", price: 0.035, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/30919.png" },
  { symbol: "ZRO", name: "LayerZero", price: 3.5, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/30904.png" },
  { symbol: "BOME", name: "BOOK OF MEME", price: 0.008, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/30288.png" },
  { symbol: "SLERF", name: "SLERF", price: 0.25, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/30340.png" },
  { symbol: "MEW", name: "cat in a dogs world", price: 0.0075, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/30126.png" },
  { symbol: "TNSR", name: "Tensor", price: 0.65, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/30755.png" },
  { symbol: "KMNO", name: "Kamino", price: 0.085, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/31397.png" },
  { symbol: "LISTA", name: "Lista DAO", price: 0.42, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/31282.png" },
  { symbol: "REZ", name: "Renzo", price: 0.055, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/30843.png" },
  { symbol: "IO", name: "io.net", price: 2.8, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/31438.png" },
  { symbol: "ZKJ", name: "Polyhedra", price: 1.1, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/29553.png" },
  { symbol: "PUMP", name: "PumpFun", price: 0.45, logo: "https://s2.coinmarketcap.com/static/img/coins/64x64/35286.png" },
];

function genAddress(): string {
  const chars = "0123456789abcdef";
  let addr = "0x";
  for (let i = 0; i < 40; i++) addr += chars[ri(0, 16)];
  return addr;
}

export function generateTokens(chain: ChainId, count = 100): Token[] {
  // Shuffle array deterministically per chain for variety
  const shuffled = [...TOKEN_DATA].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, Math.min(count, shuffled.length)).map((t) => {
    const buyVol = r(1000, 20000000);
    const sellVol = r(500, buyVol * 0.95);
    return {
      address: genAddress(),
      name: t.name,
      symbol: t.symbol,
      chain: t.chain || chain,
      icon: t.logo,
      price: t.price * r(0.85, 1.15),
      priceChange24h: r(-0.3, 0.5),
      marketCap: r(100000, 500000000),
      buyVolume: buyVol,
      sellVolume: sellVol,
      netVolume: buyVol - sellVol,
      cumulative: r(500000, 200000000),
      avgBuyPrice: t.price * r(0.7, 1.1),
      holders: ri(100, 50000),
      smartMoneyInflow: r(10000, 5000000),
      whaleActivity: r(0, 1),
    };
  });
}

const WALLET_LABELS = [
  "Heavy Dex Trader",
  "Elite Dex Trader",
  "Private Transactions Sender",
  "MEV Bot",
  "Smart LP Provider",
  "",
  "",
  "",
];

export function generateWallets(count = 30): Wallet[] {
  return Array.from({ length: count }, () => {
    const winRate = r(0.15, 0.85);
    const realizedPnl = r(-20000, 300000);
    const unrealizedPnl = r(-5000, 150000);
    const totalBalance = r(500, 500000);
    const tokensTraded = ri(1, 50);
    const tags: Wallet["tags"] = [];
    if (winRate > 0.4 && (realizedPnl > 50000 || unrealizedPnl > 50000) && tokensTraded >= 5) tags.push("smart_dex_trader");
    if (totalBalance > 100000) tags.push("whale");
    if (Math.random() < 0.05) tags.push("kol");

    return {
      address: genAddress(),
      tags,
      label: WALLET_LABELS[ri(0, WALLET_LABELS.length)] || undefined,
      totalBalance,
      realizedPnl,
      unrealizedPnl,
      realizedRoi: realizedPnl > 0 ? r(0.01, 15) : r(-0.99, 0),
      winRate,
      totalTrades: ri(2, 200),
      avgBuyPrice: r(0.0001, 500),
      minBuy: r(10, 500),
      maxBuy: r(1000, 50000),
      minSell: r(10, 500),
      maxSell: r(1000, 50000),
      tokensTraded,
      chains: ["ethereum"] as ChainId[],
    };
  });
}

export function generateWalletTokenTrades(count = 15): WalletTokenTrade[] {
  return TOKEN_DATA.slice(0, count).map((t) => {
    const buyCount = ri(1, 30);
    const sellCount = ri(0, buyCount);
    const totalBought = r(100, 50000);
    const totalSold = r(0, totalBought);
    const realizedPnl = r(-5000, 50000);
    return {
      tokenAddress: genAddress(),
      tokenSymbol: t.symbol,
      tokenName: t.name,
      chain: "ethereum" as ChainId,
      buyCount,
      sellCount,
      totalBought,
      totalSold,
      avgBuyPrice: t.price * r(0.6, 1.2),
      avgSellPrice: t.price * r(0.8, 1.5),
      realizedPnl,
      unrealizedPnl: r(-2000, 30000),
      realizedRoi: realizedPnl / Math.max(totalBought, 1),
      currentHolding: totalBought - totalSold,
      currentValue: (totalBought - totalSold) * t.price,
      firstTradeAt: new Date(Date.now() - ri(86400000, 86400000 * 90)).toISOString(),
      lastTradeAt: new Date(Date.now() - ri(0, 86400000 * 7)).toISOString(),
    };
  });
}

export function generateChainSummaries(): ChainPnlSummary[] {
  const chains: ChainId[] = ["ethereum", "base", "solana", "bnb", "arbitrum"];
  return chains.map((chain) => ({
    chain,
    realizedPnl: r(-10000, 100000),
    unrealizedPnl: r(-5000, 50000),
    totalTrades: ri(5, 300),
    winRate: r(0.2, 0.8),
    tokensTraded: ri(2, 40),
  }));
}

// ── Address-seeded wallet data (deterministic per address) ──
export function generateWalletForAddress(address: string): Wallet {
  const seed = hashString(address.toLowerCase());
  const rng = createSeededRng(seed);

  const winRate = seededR(rng, 0.15, 0.85);
  const realizedPnl = seededR(rng, -20000, 300000);
  const unrealizedPnl = seededR(rng, -5000, 150000);
  const totalBalance = seededR(rng, 500, 500000);
  const tokensTraded = seededRi(rng, 1, 50);
  const tags: Wallet["tags"] = [];
  if (winRate > 0.4 && (realizedPnl > 50000 || unrealizedPnl > 50000) && tokensTraded >= 5) tags.push("smart_dex_trader");
  if (totalBalance > 100000) tags.push("whale");
  if (rng() < 0.05) tags.push("kol");

  const labels = ["Heavy Dex Trader", "Elite Dex Trader", "Private Tx Sender", "MEV Bot", "Smart LP Provider", "", "", ""];

  return {
    address,
    tags,
    label: labels[seededRi(rng, 0, labels.length)] || undefined,
    totalBalance,
    realizedPnl,
    unrealizedPnl,
    realizedRoi: realizedPnl > 0 ? seededR(rng, 0.01, 15) : seededR(rng, -0.99, 0),
    winRate,
    totalTrades: seededRi(rng, 2, 200),
    avgBuyPrice: seededR(rng, 0.0001, 500),
    minBuy: seededR(rng, 10, 500),
    maxBuy: seededR(rng, 1000, 50000),
    minSell: seededR(rng, 10, 500),
    maxSell: seededR(rng, 1000, 50000),
    tokensTraded,
    chains: ["ethereum"] as ChainId[],
  };
}

export function generateTradesForAddress(address: string, count = 15): WalletTokenTrade[] {
  const seed = hashString(address.toLowerCase() + ":trades");
  const rng = createSeededRng(seed);

  // Pick a unique subset of tokens based on seed
  const shuffled = [...TOKEN_DATA].sort((a, b) => {
    return hashString(a.symbol + address) - hashString(b.symbol + address);
  });
  const selected = shuffled.slice(0, Math.min(count, shuffled.length));

  return selected.map((t) => {
    const buyCount = seededRi(rng, 1, 30);
    const sellCount = seededRi(rng, 0, buyCount);
    const totalBought = seededR(rng, 100, 50000);
    const totalSold = seededR(rng, 0, totalBought);
    const realizedPnl = seededR(rng, -5000, 50000);
    const currentHolding = totalBought - totalSold;
    return {
      tokenAddress: "0x" + hashString(t.symbol + address).toString(16).padStart(40, "0").slice(0, 40),
      tokenSymbol: t.symbol,
      tokenName: t.name,
      chain: "ethereum" as ChainId,
      buyCount,
      sellCount,
      totalBought,
      totalSold,
      avgBuyPrice: t.price * seededR(rng, 0.6, 1.2),
      avgSellPrice: t.price * seededR(rng, 0.8, 1.5),
      realizedPnl,
      unrealizedPnl: seededR(rng, -2000, 30000),
      realizedRoi: realizedPnl / Math.max(totalBought, 1),
      currentHolding,
      currentValue: currentHolding * t.price,
      firstTradeAt: new Date(Date.now() - seededRi(rng, 86400000, 86400000 * 90)).toISOString(),
      lastTradeAt: new Date(Date.now() - seededRi(rng, 0, 86400000 * 7)).toISOString(),
    };
  });
}

export function generateChainSummariesForAddress(address: string): ChainPnlSummary[] {
  const seed = hashString(address.toLowerCase() + ":chains");
  const rng = createSeededRng(seed);
  const chains: ChainId[] = ["ethereum", "base", "solana", "bnb", "arbitrum"];
  return chains.map((chain) => ({
    chain,
    realizedPnl: seededR(rng, -10000, 100000),
    unrealizedPnl: seededR(rng, -5000, 50000),
    totalTrades: seededRi(rng, 5, 300),
    winRate: seededR(rng, 0.2, 0.8),
    tokensTraded: seededRi(rng, 2, 40),
  }));
}

export function generateInsiderActivities(count = 20): InsiderActivity[] {
  return Array.from({ length: count }, () => {
    const t = TOKEN_DATA[ri(0, TOKEN_DATA.length)];
    return {
      wallet: genAddress(),
      walletTag: (["smart_dex_trader", "whale", "kol"] as const)[ri(0, 3)],
      token: genAddress(),
      tokenSymbol: t.symbol,
      chain: "ethereum" as ChainId,
      action: Math.random() > 0.4 ? "buy" : "sell",
      amount: r(100, 500000),
      valueUsd: r(100, 200000),
      timestamp: new Date(Date.now() - ri(0, 86400000 * 3)).toISOString(),
      txHash: "0x" + Array.from({ length: 64 }, () => "0123456789abcdef"[ri(0, 16)]).join(""),
    };
  });
}
