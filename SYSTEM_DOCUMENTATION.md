# 🌌 Aurora — Tài Liệu Hệ Thống

> Tài liệu toàn diện về tất cả logic, kiến trúc và chi tiết triển khai của hệ thống phân tích Token & Ví DEX Aurora.

---

## Mục Lục

1. [Tổng Quan Hệ Thống](#1-tổng-quan-hệ-thống)
2. [Công Nghệ Sử Dụng](#2-công-nghệ-sử-dụng)
3. [Cấu Trúc Dự Án](#3-cấu-trúc-dự-án)
4. [Nguồn Dữ Liệu & API](#4-nguồn-dữ-liệu--api)
5. [Các Dịch Vụ Cốt Lõi](#5-các-dịch-vụ-cốt-lõi)
   - 5.1 [onchainService.ts — Động Cơ Dữ Liệu On-Chain](#51-onchainservicets--động-cơ-dữ-liệu-on-chain)
   - 5.2 [dexService.ts — Khám Phá Token Trang Chủ](#52-dexservicets--khám-phá-token-trang-chủ)
6. [Tính Toán Lãi/Lỗ Theo Phương Pháp FIFO](#6-tính-toán-lãilỗ-theo-phương-pháp-fifo)
7. [Hệ Thống Phân Loại Ví](#7-hệ-thống-phân-loại-ví)
8. [Chiến Lược Bộ Nhớ Đệm (Cache)](#8-chiến-lược-bộ-nhớ-đệm-cache)
9. [Chuẩn Hóa Địa Chỉ (Solana vs EVM)](#9-chuẩn-hóa-địa-chỉ-solana-vs-evm)
10. [Bộ Lọc Khoảng Thời Gian](#10-bộ-lọc-khoảng-thời-gian)
11. [Các Trang & Tính Năng](#11-các-trang--tính-năng)
    - 11.1 [Trang Chủ — Khám Phá Token](#111-trang-chủ--khám-phá-token)
    - 11.2 [Trang Phân Tích Token](#112-trang-phân-tích-token)
    - 11.3 [Trang Phân Tích Ví](#113-trang-phân-tích-ví)
    - 11.4 [Trang Tin Nội Bộ (Insider Feed)](#114-trang-tin-nội-bộ-insider-feed)
    - 11.5 [Trang Smart Money](#115-trang-smart-money)
12. [Các API Route](#12-các-api-route)
13. [Quản Lý Trạng Thái (Zustand)](#13-quản-lý-trạng-thái-zustand)
14. [Các Component Tái Sử Dụng](#14-các-component-tái-sử-dụng)
15. [Hệ Thống Kiểu Dữ Liệu (TypeScript)](#15-hệ-thống-kiểu-dữ-liệu-typescript)
16. [Giao Diện & Chủ Đề](#16-giao-diện--chủ-đề)
17. [Giới Hạn Tốc Độ & Xử Lý Lỗi](#17-giới-hạn-tốc-độ--xử-lý-lỗi)
18. [Hạn Chế Đã Biết](#18-hạn-chế-đã-biết)

---

## 1. Tổng Quan Hệ Thống

**Aurora** là nền tảng phân tích token và ví DEX (Sàn giao dịch phi tập trung) theo thời gian thực. Hệ thống lấy **100% dữ liệu thực** từ các API công khai miễn phí (GeckoTerminal + DexScreener) — không cần API key.

### Các Khả Năng Chính

| Tính Năng | Mô Tả |
|-----------|--------|
| 💎 Khám Phá Token | Duyệt các token xu hướng, mới, khối lượng cao và được quảng bá trên 8 chuỗi |
| 🔍 Phân Tích Token | Xem chi tiết bất kỳ token nào: tất cả trader, PnL, ROI, khối lượng mua/bán |
| 👛 Phân Tích Ví | Phân tích bất kỳ ví nào: biểu đồ tỷ lệ thắng, PnL theo token, phân tích theo chuỗi, giao dịch thô |
| 📡 Tin Nội Bộ | Nguồn cấp dữ liệu thời gian thực các giao dịch lớn (từ $1K) từ các pool xu hướng |
| 💰 Smart Money | Theo dõi hoạt động tích lũy của tiền thông minh, gems, cặp nóng |
| 🏷️ Gắn Nhãn Ví | Tự động phân loại ví thành Cá Voi 🐋, Trader DEX Thông Minh 🎯, hoặc KOL 👑 |
| ⏱️ Lọc Thời Gian | Lọc dữ liệu theo 1H, 4H, 12H, 24H, 7D, 1M, 3M |

### Các Chuỗi Được Hỗ Trợ

| Chuỗi | ID | Biểu Tượng | Mạng GeckoTerminal | Chuỗi DexScreener |
|-------|----|------------|--------------------|--------------------|
| Ethereum | `ethereum` | ⟠ | `eth` | `ethereum` |
| Solana | `solana` | ◎ | `solana` | `solana` |
| Base | `base` | 🔵 | `base` | `base` |
| BNB Chain | `bnb` | ⬡ | `bsc` | `bsc` |
| Arbitrum | `arbitrum` | 🔷 | `arbitrum` | `arbitrum` |
| Polygon | `polygon` | ⬟ | `polygon_pos` | `polygon` |
| Avalanche | `avalanche` | 🔺 | `avax` | `avalanche` |
| Optimism | `optimism` | 🔴 | `optimism` | `optimism` |

---

## 2. Công Nghệ Sử Dụng

| Công Nghệ | Phiên Bản | Mục Đích |
|-----------|-----------|----------|
| **Next.js** | 14.2.5 | App Router, SSR, API Routes |
| **React** | 18 | Framework giao diện |
| **TypeScript** | 5.4.5 | Kiểm tra kiểu tĩnh |
| **TailwindCSS** | 3.4.4 | Tạo kiểu (giao diện tối, màu tùy chỉnh) |
| **Zustand** | 4.5.4 | Quản lý trạng thái toàn cục |
| **GeckoTerminal API** | Miễn phí | Giao dịch pool, pool xu hướng, thông tin token |
| **DexScreener API** | Miễn phí (300 req/phút) | Token quảng bá, tìm kiếm, chi tiết token |

### Phát Triển

- **Cổng máy chủ dev**: 3004
- **Alias đường dẫn**: `@/* → ./src/*`
- **Domain ảnh**: `coin-images.coingecko.com` (trong `next.config.js`)

---

## 3. Cấu Trúc Dự Án

```
src/
├── app/                          # Các trang Next.js App Router
│   ├── page.tsx                  # Trang Chủ — Khám Phá Token
│   ├── layout.tsx                # Layout gốc (Header, globals)
│   ├── globals.css               # TailwindCSS + kiểu tùy chỉnh
│   ├── token/
│   │   └── [chain]/[address]/
│   │       └── page.tsx          # Trang Phân Tích Token
│   ├── wallet/
│   │   └── [address]/
│   │       └── page.tsx          # Trang Phân Tích Ví
│   ├── insider-feed/
│   │   └── page.tsx              # Trang Tin Nội Bộ
│   ├── smart-money/
│   │   └── page.tsx              # Trang Smart Money
│   └── api/                      # Các API Route (phía server)
│       ├── tokens/
│       │   ├── route.ts          # GET /api/tokens — danh sách trang chủ
│       │   └── [chain]/[address]/
│       │       └── route.ts      # GET /api/tokens/:chain/:address — chi tiết token
│       ├── wallets/
│       │   ├── route.ts          # GET /api/wallets — tìm kiếm ví
│       │   └── [address]/
│       │       └── route.ts      # GET /api/wallets/:address — chi tiết ví
│       ├── insider-feed/
│       │   └── route.ts          # GET /api/insider-feed
│       └── smart-money/
│           └── route.ts          # GET /api/smart-money
├── components/                   # Các component UI tái sử dụng
│   ├── Header.tsx                # Thanh điều hướng, chọn chuỗi, tìm kiếm
│   ├── SortableHeader.tsx        # Tiêu đề cột bảng với mũi tên sắp xếp
│   ├── TimeRangeSelector.tsx     # Các nút chọn khoảng thời gian
│   ├── WalletTagTabs.tsx         # Các tab lọc nhãn ví với số lượng
│   └── WinRateChart.tsx          # Biểu đồ donut SVG cho tỷ lệ thắng
├── lib/                          # Logic nghiệp vụ cốt lõi
│   ├── onchainService.ts         # 🔑 Động cơ dữ liệu chính (919 dòng)
│   ├── dexService.ts             # Lấy token trang chủ (392 dòng)
│   ├── utils.ts                  # Định dạng, sắp xếp, tính PnL FIFO
│   ├── constants.ts              # Chuỗi, khoảng thời gian, nhãn ví
│   └── mockData.ts               # Bộ tạo dữ liệu mẫu dự phòng
├── store/
│   └── useAppStore.ts            # Trạng thái toàn cục Zustand
└── types/
    └── index.ts                  # Tất cả định nghĩa kiểu TypeScript
```

---

## 4. Nguồn Dữ Liệu & API

### API GeckoTerminal (MIỄN PHÍ, không cần key)

URL cơ sở: `https://api.geckoterminal.com/api/v2`

| Endpoint | Sử Dụng Cho | Được Gọi Bởi |
|----------|-------------|---------------|
| `/networks/{net}/pools/{pool}/trades` | Dữ liệu giao dịch thô (bao gồm `tx_from_address` = địa chỉ ví) | `fetchPoolTrades()` |
| `/networks/{net}/trending_pools?page={p}` | Các pool xu hướng trên một chuỗi | `fetchWalletActivity()`, `fetchInsiderFeed()`, `fetchSmartMoneyTokens()`, `dexService` |
| `/networks/{net}/new_pools?page={p}` | Các pool mới tạo | `fetchWalletActivity()`, `dexService` |
| `/networks/{net}/tokens/{addr}?include=top_pools` | Thông tin token + pool hàng đầu | `fetchTokenInfo()` |
| `/networks/{net}/tokens/{addr}/pools?page={p}` | Tất cả pool của một token | `fetchTokenPools()` |
| `/networks/{net}/pools?page={p}&sort=h24_volume_usd_liquidity_desc` | Các pool khối lượng cao nhất | `dexService` |

### API DexScreener (MIỄN PHÍ, 300 yêu cầu/phút)

| Endpoint | Sử Dụng Cho | Được Gọi Bởi |
|----------|-------------|---------------|
| `https://api.dexscreener.com/token-boosts/top/v1` | Token được quảng bá/đẩy mạnh | `fetchDexScreenerBoosted()` |
| `https://api.dexscreener.com/latest/dex/search?q={query}` | Tìm kiếm token | `searchTokens()` |
| `https://api.dexscreener.com/tokens/v1/{chain}/{addr}` | Chi tiết token (bổ sung) | `fetchDexScreenerToken()`, `fetchTokenDetail()` |

### Sơ Đồ Luồng Dữ Liệu

```
┌─────────────┐     ┌──────────────────────┐     ┌─────────────────────┐
│   Giao diện  │────▶│   API Routes Next.js  │────▶│   Dịch vụ dữ liệu  │
│   (React)    │◀────│   /api/tokens/...     │◀────│   onchainService.ts │
│              │     │   /api/wallets/...    │     │   dexService.ts     │
└─────────────┘     └──────────────────────┘     └────────┬────────────┘
                                                          │
                                                          ▼
                                                ┌─────────────────────┐
                                                │   API Bên Ngoài     │
                                                │   • GeckoTerminal   │
                                                │   • DexScreener     │
                                                └─────────────────────┘
```

---

## 5. Các Dịch Vụ Cốt Lõi

### 5.1 `onchainService.ts` — Động Cơ Dữ Liệu On-Chain

**File**: `src/lib/onchainService.ts` (919 dòng)
**Mục đích**: Động cơ cốt lõi lấy tất cả dữ liệu on-chain thực.

#### Các Kiểu Dữ Liệu Nội Bộ

```typescript
RealTrade {
  txHash, walletAddress, kind ("buy"|"sell"),
  fromTokenAmount, toTokenAmount,
  fromTokenAddress, toTokenAddress,
  priceUsd, volumeUsd, timestamp, blockNumber
}

RealTokenInfo {
  address, name, symbol, chain, imageUrl?,
  priceUsd, fdvUsd, marketCapUsd, totalSupply,
  volume24hUsd, priceChange { m5, m15, h1, h6, h24 },
  topPoolAddress, topPoolName, liquidity,
  txns24h { buys, sells, buyers, sellers }
}

RealPoolInfo {
  address, name, chain,
  baseTokenAddress, baseTokenSymbol, baseTokenName,
  quoteTokenAddress, quoteTokenSymbol,
  priceUsd, volume24hUsd, liquidity, fdvUsd, marketCapUsd,
  priceChange { m5, m15, h1, h6, h24 },
  txns24h, createdAt?
}

WalletTradeSummary {
  tokenAddress, tokenSymbol, tokenName, chain,
  buyCount, sellCount, totalBoughtUsd, totalSoldUsd,
  avgBuyPrice, currentPrice,
  realizedPnl, unrealizedPnl, realizedRoi,
  holdingTokens, holdingValueUsd, isProfitable,
  trades: RealTrade[], firstTradeAt, lastTradeAt
}

WalletProfile {
  address, chain, tags: string[],
  totalRealizedPnl, totalUnrealizedPnl, winRate,
  totalTrades, totalBuyVolume, totalSellVolume,
  uniqueTokens,
  chainPnl: { chain, realizedPnl, unrealizedPnl, totalPnl, winRate, tokensTraded }[]
}

TokenTraderInfo {
  walletAddress, buyCount, sellCount,
  totalBoughtUsd, totalSoldUsd, netUsd,
  avgBuyPrice, minBuyUsd, maxBuyUsd, minSellUsd, maxSellUsd,
  realizedPnl, unrealizedPnl, realizedRoi,
  totalTrades, tags: string[],
  firstTradeAt, lastTradeAt
}
```

#### Các Hàm Chính

| Hàm | Mục Đích | Logic |
|-----|----------|-------|
| `fetchPoolTrades(chain, poolAddress)` | Lấy giao dịch thô từ một pool | Gọi endpoint giao dịch pool GeckoTerminal, chuyển đổi sang `RealTrade[]` |
| `fetchTokenInfo(chain, tokenAddress)` | Lấy thông tin token | Gọi endpoint token GeckoTerminal với `?include=top_pools` |
| `fetchTokenPools(chain, tokenAddress, page)` | Lấy tất cả pool của token | Gọi endpoint pool token GeckoTerminal |
| `fetchTokenTopTraders(chain, tokenAddress)` | **Hàm cốt lõi** — Lấy tất cả trader của token với PnL FIFO | Lấy giao dịch từ top 5 pool, tổng hợp theo ví, tính PnL FIFO |
| `fetchWalletActivity(wallet, chain, refToken?)` | **Hàm cốt lõi** — Phân tích ví đầy đủ | Quét pool xu hướng + mới, tính PnL FIFO theo token, xây dựng hồ sơ |
| `fetchInsiderFeed(chain, minVolumeUsd)` | Nguồn cấp giao dịch lớn | Lấy giao dịch từ top 6 pool xu hướng, lọc theo ngưỡng khối lượng |
| `fetchSmartMoneyTokens(chain)` | Token xu hướng với số liệu | Lấy 2 trang pool xu hướng, loại bỏ trùng lặp theo base token |
| `fetchDexScreenerToken(chain, tokenAddress)` | Dữ liệu bổ sung | Gọi DexScreener để lấy thêm thông tin token (logo, dexUrl, v.v.) |

#### `fetchTokenTopTraders()` — Logic Chi Tiết

```
1. Lấy danh sách pool hàng đầu của token (qua fetchTokenPools)
2. Với mỗi pool trong top 5 (chờ 900ms giữa các lần gọi):
   a. Lấy tất cả giao dịch gần đây (qua fetchPoolTrades)
   b. Thêm vào mảng allTrades[]
3. Xây dựng walletMap: tổng hợp danh sách buys[] và sells[] cho mỗi địa chỉ ví
4. Với mỗi ví, tính PnL FIFO:
   a. Tạo buyQueue từ tất cả lệnh mua (theo thứ tự thời gian)
   b. Với mỗi lệnh bán, khớp với lệnh mua sớm nhất (FIFO):
      - Tính lợi nhuận = số_lượng_khớp × (giáBán - giáMua)
      - Theo dõi costBasisSold để tính ROI
   c. Các lệnh mua chưa khớp còn lại = nắm giữ hiện tại → tính unrealizedPnl
5. Phân loại mỗi ví (xem Mục 7)
6. Sắp xếp trader theo tổng khối lượng (giảm dần)
7. Lưu kết quả vào cache 45 giây
```

#### `fetchWalletActivity()` — Logic Chi Tiết

```
1. Chuẩn hóa địa chỉ ví (phân biệt hoa thường cho Solana, viết thường cho EVM)
2. Lấy trending_pools và new_pools ĐỒNG THỜI (Promise.all)
   - Lấy top 8 pool xu hướng + top 5 pool mới
3. Nếu có refTokenAddress (từ trang referrer), thêm top 3 pool của token đó
4. Với mỗi pool (chờ 600ms giữa các lần gọi):
   a. Lấy tất cả giao dịch
   b. Lọc giao dịch có walletAddress khớp (dùng so sánh đã chuẩn hóa)
5. Loại bỏ giao dịch trùng lặp bằng khóa tổng hợp: txHash + kind + volumeUsd
6. Xây dựng tokenMap: nhóm giao dịch theo địa chỉ token
7. Với mỗi token, tính PnL FIFO:
   a. Cùng thuật toán FIFO như fetchTokenTopTraders
   b. Theo dõi holdingTokens, holdingValueUsd, isProfitable
8. Xây dựng hồ sơ ví:
   - totalRealizedPnl, totalUnrealizedPnl (tổng của tất cả token)
   - winRate = sốTokenCóLời / tổngSốToken
   - Phân loại nhãn ví
   - Xây dựng bảng phân tích PnL theo chuỗi
9. Lưu kết quả vào cache 45 giây
```

### 5.2 `dexService.ts` — Khám Phá Token Trang Chủ

**File**: `src/lib/dexService.ts` (392 dòng)
**Mục đích**: Lấy dữ liệu token cho trang chủ từ nhiều nguồn.

#### Các Hàm Chính

| Hàm | Mục Đích | Nguồn Dữ Liệu |
|-----|----------|----------------|
| `fetchTrendingPools(chain, page)` | Pool xu hướng | GeckoTerminal trending_pools |
| `fetchNewPools(chain, page)` | Pool mới | GeckoTerminal new_pools |
| `fetchTopPools(chain, page)` | Pool khối lượng cao nhất | GeckoTerminal pools (sắp xếp theo khối lượng) |
| `fetchDexScreenerBoosted()` | Token được quảng bá | DexScreener token-boosts/top |
| `searchTokens(query)` | Tìm kiếm theo tên/hợp đồng | DexScreener search |
| `fetchTokenDetail(chain, address)` | Bổ sung chi tiết token | DexScreener tokens endpoint |
| `fetchAllTokensForChain(chain, { category })` | **Hàm tổng hợp** | Kết hợp tất cả nguồn |

#### `fetchAllTokensForChain()` — Logic Phân Loại

| Danh Mục | Nguồn Được Lấy |
|----------|----------------|
| `"all"` | 3 trang new_pools + 2 trang trending + 2 trang top + boosted |
| `"trending"` | 2 trang trending_pools |
| `"new"` | 3 trang new_pools |
| `"top"` | 2 trang top_pools (theo khối lượng) |
| `"boosted"` | Token được quảng bá trên DexScreener |

Tất cả kết quả được **loại bỏ trùng lặp** theo `{chain}:{address.toLowerCase()}`, giữ lại token có khối lượng cao nhất.

#### Phân Tích Token

- **Pool GeckoTerminal** → `parseGeckoPool()`: Trích xuất địa chỉ base token từ `relationships.base_token.data.id`, tách tên pool để lấy ký hiệu, tính khối lượng mua/bán theo tỷ lệ từ tổng khối lượng.
- **Cặp DexScreener** → `parseDexScreenerPair()`: Ánh xạ ID chuỗi DexScreener ngược lại `ChainId` của hệ thống, trích xuất tất cả biến động giá, thanh khoản và metadata.

---

## 6. Tính Toán Lãi/Lỗ Theo Phương Pháp FIFO

Hệ thống sử dụng phương pháp kế toán **FIFO (Nhập Trước, Xuất Trước)** để tính Lãi/Lỗ (PnL). Được triển khai tại hai nơi trong hệ thống.

### Thuật Toán (dùng trong cả `fetchTokenTopTraders` và `fetchWalletActivity`)

```
Đầu vào:
  buys[]  = [{ amount, pricePerToken, volumeUsd }]  (theo thứ tự thời gian)
  sells[] = [{ amount, pricePerToken, volumeUsd }]
  currentPrice = giá thị trường hiện tại

Quy trình:
  1. Tạo buyQueue (bản sao của mảng lệnh mua)
  2. Với mỗi lệnh bán:
     a. remainingToSell = sell.amount (số lượng còn cần bán)
     b. Trong khi remainingToSell > 0 VÀ buyQueue chưa rỗng:
        - matched = min(remainingToSell, sốLượngLệnhMuaĐầuTiên)
        - realizedPnl += matched × (giáBán - giáMua)
        - costBasisSold += matched × giáMua
        - Giảm số lượng lệnh mua đầu tiên đi matched
        - Nếu lệnh mua đã hết (≤ 0.000001), loại khỏi hàng đợi
     c. Tích lũy realizedPnl và costBasisSold

  3. Token còn nắm giữ:
     - remainingTokens = tổng số lượng còn lại trong buyQueue
     - remainingCost = tổng (sốCòn × giáMua) cho mỗi lệnh trong hàng đợi
     - unrealizedPnl = remainingTokens × currentPrice - remainingCost

  4. ROI = realizedPnl / costBasisSold  (nếu costBasisSold > 0)
  5. isProfitable = (realizedPnl + unrealizedPnl) > 0

Đầu ra:
  realizedPnl, unrealizedPnl, realizedRoi, holdingTokens, holdingValueUsd
```

### Ví Dụ Minh Họa

```
Mua:  [100 token @ $1, 50 token @ $2]
Bán:  [80 token @ $3]
Giá hiện tại: $4

Khớp lệnh FIFO:
  Bán 80: khớp 80 từ lệnh mua đầu tiên (100 @ $1)
    PnL = 80 × ($3 - $1) = $160
    Còn lại: lệnh mua đầu tiên còn 20

Nắm giữ:
  20 token (giá vốn $1/token) + 50 token (giá vốn $2/token)
  Giá vốn còn lại = 20×$1 + 50×$2 = $120
  Giá trị hiện tại = 70 × $4 = $280
  Lãi chưa thực hiện = $280 - $120 = $160

Tổng kết: realizedPnl=$160, unrealizedPnl=$160, ROI=200%
```

### Hàm Tiện Ích (`utils.ts`)

Có thêm hàm `calculateFifoPnl()` độc lập cho tính PnL FIFO đa năng:

```typescript
calculateFifoPnl(
  buys: { amount: number; price: number }[],
  sells: { amount: number; price: number }[]
): { realizedPnl: number; avgCostBasis: number }
```

---

## 7. Hệ Thống Phân Loại Ví

Các ví được tự động phân loại dựa trên hoạt động on-chain quan sát được từ giao dịch pool.

### Ngưỡng Phân Loại

Các ngưỡng này được **hiệu chỉnh cho dữ liệu giao dịch pool**, nơi khối lượng điển hình dao động $19-$21K và giá trị PnL tương đối nhỏ.

#### 🐋 Cá Voi (Whale)

```typescript
if (totalVolume >= 5000) → gắn nhãn "whale"
```
- **Tiêu chí**: Tổng khối lượng mua + bán ≥ $5,000 trong giao dịch pool gần đây
- **Lý do**: Trong bối cảnh dữ liệu giao dịch pool, $5K cho thấy nguồn vốn đáng kể

#### 🎯 Trader DEX Thông Minh (Smart DEX Trader - SDT)

```typescript
// Đường 1: Có lời với nhiều giao dịch
if (realizedPnl > 0 && sellCount >= 1 && (buyCount + sellCount) >= 3)
  → gắn nhãn "smart_dex_trader"

// Đường 2: ROI cao với lệnh bán
else if (realizedRoi > 0.02 && sellCount >= 1)
  → gắn nhãn "smart_dex_trader"

// Đường 3: Trader tích cực với khối lượng và không lỗ
else if (totalVolume >= 2000 && sellCount >= 2 && realizedPnl >= 0)
  → gắn nhãn "smart_dex_trader"
```
- **Lý do**: Nhiều đường để nắm bắt các kiểu giao dịch thông minh khác nhau

#### 👑 KOL (Người Dẫn Dắt Dư Luận)

```typescript
if ((buyCount + sellCount) >= 5 && totalVolume >= 1000) → gắn nhãn "kol"
```
- **Tiêu chí**: 5+ giao dịch VÀ tổng khối lượng $1,000+
- **Lý do**: Hoạt động cao cho thấy tầm ảnh hưởng/độ nổi bật

### Phân Loại Cấp Ví (trong `fetchWalletActivity`)

Trang ví sử dụng ngưỡng hơi khác vì nhìn thấy dữ liệu tổng hợp:

```typescript
// Cá Voi: tổng khối lượng $5K+
if (totalVolume >= 5000) → "whale"

// SDT: Đường 1: tỷ lệ thắng + có lời + đa dạng
if (winRate >= 0.35 && totalRealizedPnl > 0 && tokenSummaries.length >= 2)
  → "smart_dex_trader"
// SDT: Đường 2: khối lượng + có token lời
else if (totalVolume >= 2000 && profitableTokens >= 1)
  → "smart_dex_trader"

// KOL: Số giao dịch cao + khối lượng
if (uniqueTrades.length >= 8 && totalVolume >= 1000) → "kol"
```

### Hiển Thị Nhãn

| Nhãn | Huy Hiệu | Màu Sắc |
|------|----------|---------|
| `whale` | 🐋 Whale | `text-neon-blue` / `bg-neon-blue/10` |
| `smart_dex_trader` | 🎯 SDT (hoặc 🎯 Smart DEX Trader) | `text-neon-green` / `bg-neon-green/10` |
| `kol` | 👑 KOL | `text-neon-purple` / `bg-neon-purple/10` |

Một ví có thể có **nhiều nhãn đồng thời** (ví dụ: vừa là Cá Voi vừa là SDT).

---

## 8. Chiến Lược Bộ Nhớ Đệm (Cache)

### Cache Trong Bộ Nhớ

Cả hai dịch vụ đều sử dụng cache `Map<string, CacheEntry>` đơn giản trong bộ nhớ:

| Dịch Vụ | Thời Gian Sống (TTL) | Mục Đích |
|---------|----------------------|----------|
| `onchainService.ts` | **45 giây** | Giao dịch pool, thông tin token, dữ liệu trader, hoạt động ví |
| `dexService.ts` | **60 giây** | Pool xu hướng, pool mới, kết quả tìm kiếm |

### Mẫu Khóa Cache

```
onchainService:
  "pool-trades:{chain}:{poolAddress}"
  "token-info:{chain}:{tokenAddress}"
  "token-pools:{chain}:{tokenAddress}:{page}"
  "top-traders:{chain}:{tokenAddress}"
  "wallet-activity:{chain}:{walletAddress}:{refTokenAddress}"
  "insider-feed:{chain}:{minVolumeUsd}"
  "smart-money:{chain}"

dexService:
  "trending:{chain}:{page}"
  "new:{chain}:{page}"
  "top:{chain}:{page}"
  "dexscreener:boosted"
  "search:{query}"
  "all:{chain}:{category}"
```

### Hành Vi Cache

- **Trúng (Hit)**: Trả về dữ liệu cache ngay lập tức (không gọi API)
- **Trượt (Miss)**: Lấy từ API, lưu kết quả, trả về
- **TTL hết hạn**: Xử lý như trượt, lấy lại dữ liệu
- **Không có chính sách loại bỏ**: Các mục cũ vẫn nằm trong Map nhưng không bao giờ được trả về sau khi hết TTL

### Lưu Ý Quan Trọng

Token rất mới với 0 giao dịch ban đầu có thể bị cache dưới dạng mảng rỗng. Điều này tự giải quyết sau 45 giây khi cache hết hạn và có thể đã xuất hiện giao dịch mới.

---

## 9. Chuẩn Hóa Địa Chỉ (Solana vs EVM)

### Vấn Đề

Solana sử dụng mã hóa **base58** cho địa chỉ (phân biệt chữ hoa/thường), trong khi các chuỗi EVM sử dụng địa chỉ **thập lục phân** (không phân biệt hoa thường). Việc viết thường tất cả địa chỉ một cách thiếu cẩn thận sẽ làm hỏng việc khớp địa chỉ Solana.

### Giải Pháp

Trong `fetchWalletActivity()`:

```typescript
const isCaseSensitive = chain === "solana";
const normalizeAddr = (a: string) => isCaseSensitive ? a : a.toLowerCase();
const walletNorm = normalizeAddr(walletAddress);

// Lọc giao dịch với so sánh đã chuẩn hóa
const walletTrades = trades.filter(
  (t) => normalizeAddr(t.walletAddress) === walletNorm
);
```

**Chuỗi EVM**: Cả địa chỉ ví và `tx_from_address` đều được viết thường trước khi so sánh.
**Solana**: Địa chỉ được so sánh nguyên bản (giữ nguyên hoa thường base58).

---

## 10. Bộ Lọc Khoảng Thời Gian

### Các Khoảng Thời Gian Có Sẵn

```typescript
type TimeRange = "1H" | "4H" | "12H" | "24H" | "7D" | "1M" | "3M";
```

### Hàm Chuyển Đổi (`utils.ts`)

```typescript
function timeRangeToMs(range: TimeRange): number {
  "1H"  → 3.600.000 ms        (1 giờ)
  "4H"  → 14.400.000 ms       (4 giờ)
  "12H" → 43.200.000 ms       (12 giờ)
  "24H" → 86.400.000 ms       (24 giờ)    ← mặc định
  "7D"  → 604.800.000 ms      (7 ngày)
  "1M"  → 2.592.000.000 ms    (30 ngày)
  "3M"  → 7.776.000.000 ms    (90 ngày)
}
```

### Triển Khai Trên Trang Token

Trang Phân Tích Token áp dụng bộ lọc thời gian **phía client** trên danh sách trader:

```typescript
const timeFilteredTraders = useMemo(() => {
  const cutoff = Date.now() - timeRangeToMs(timeRange);
  return traders.filter((t) => {
    const lastTrade = new Date(t.lastTradeAt).getTime();
    return lastTrade >= cutoff;
  });
}, [traders, timeRange]);
```

- Bộ lọc kiểm tra mốc thời gian `lastTradeAt` của mỗi trader
- Chỉ hiển thị trader có giao dịch cuối nằm trong cửa sổ thời gian đã chọn
- Số lượng nhãn và tổng khối lượng được tính lại dựa trên dữ liệu đã lọc
- Giá trị `timeRange` đến từ store Zustand toàn cục

---

## 11. Các Trang & Tính Năng

### 11.1 Trang Chủ — Khám Phá Token

**Route**: `/` → `src/app/page.tsx` (336 dòng)

**Tính năng**:
- Tab danh mục: 🔥 Tất Cả | 📈 Xu Hướng | 🆕 Pool Mới | 🏆 Khối Lượng Cao | 🚀 Được Quảng Bá
- Thanh tìm kiếm với tìm kiếm có trì hoãn (debounce 600ms)
- Huy hiệu nguồn dữ liệu (● LIVE / ● DEX / ● MOCK)
- Cột bảng có thể sắp xếp: Giá, Biến Động 5p/1h/6h/24h, Vốn Hóa, FDV, Khối Lượng, Thanh Khoản, Mua, Bán, Tuổi
- Phân trang (25 mục/trang)
- Bộ chọn chuỗi (toàn cục, trong header)
- Logo token với chữ cái khởi tạo màu sắc dự phòng
- Hiển thị tuổi pool (ví dụ: "5p", "2h", "3ng")
- Mỗi token liên kết đến `/token/{chain}/{address}`

**Luồng dữ liệu**:
```
Trang Chủ → GET /api/tokens?chain=X&category=Y&q=Z
           → dexService.fetchAllTokensForChain() hoặc searchTokens()
           → API GeckoTerminal + DexScreener
```

### 11.2 Trang Phân Tích Token

**Route**: `/token/[chain]/[address]` → `src/app/token/[chain]/[address]/page.tsx` (416 dòng)

**Tính năng**:
- **Header Token**: Logo, ký hiệu, tên, địa chỉ hợp đồng, liên kết DexScreener, huy hiệu LIVE
- **Thống Kê Giá**: Giá, Biến Động 24h, Vốn Hóa, Khối Lượng 24h
- **Hàng Thống Kê Mở Rộng**: Thanh Khoản, FDV, biến động 5p/1h, Mua/Bán 24h
- **Thanh Tổng Hợp Khối Lượng**: Tổng KL Mua, Tổng KL Bán, Dòng Tiền Ròng, Số Ví Tìm Thấy
- **Phần Pool Hàng Đầu**: Tối đa 6 thẻ pool với khối lượng, thanh khoản, mua/bán, biến động giá
- **WalletTagTabs**: Lọc trader theo Tất Cả | Trader DEX Thông Minh | Cá Voi | KOL (có số lượng)
- **TimeRangeSelector**: Lọc trader theo cửa sổ thời gian
- **Cột Bảng Trader**: Ví (có huy hiệu nhãn), PnL Đã Thực Hiện, PnL Chưa Thực Hiện, ROI, Giá Mua TB, Mua Tối Thiểu, Mua Tối Đa, Số Lệnh Mua, Số Lệnh Bán, Tổng Mua, Tổng Bán, Giao Dịch, Giao Dịch Cuối
- Tất cả cột đều có thể sắp xếp
- Mỗi ví liên kết đến `/wallet/{address}?chain={chain}&token={tokenAddress}`

**Luồng dữ liệu**:
```
Trang Token → GET /api/tokens/{chain}/{address}
             → Promise.all([
                 fetchTokenInfo(),        ← Token GeckoTerminal
                 fetchDexScreenerToken(), ← Bổ sung DexScreener
                 fetchTokenTopTraders(),  ← Giao dịch pool → PnL FIFO
                 fetchTokenPools(),       ← Pool GeckoTerminal
               ])
             → Trả về { token, traders[], pools[] }
```

### 11.3 Trang Phân Tích Ví

**Route**: `/wallet/[address]` → `src/app/wallet/[address]/page.tsx` (528 dòng)

**Tham số URL**:
- `?chain=ethereum` — Chuỗi nào để quét (mặc định: từ store)
- `?token=0x...` — Địa chỉ token tham chiếu để quét pool có mục tiêu

**Tính năng**:
- **Header Ví**: Địa chỉ (có nút sao chép), Huy hiệu nhãn, Huy hiệu LIVE, Liên kết explorer
- **Biểu Đồ Tỷ Lệ Thắng (WinRateChart)**: Biểu đồ donut SVG hiển thị tỷ lệ thắng/thua
  - Xanh lá (≥50%), Vàng (≥30%), Đỏ (<30%)
  - Hiển thị: W (thắng) / L (thua) / H (đang nắm giữ)
- **Thẻ Tổng Hợp PnL** (6 thẻ): PnL Đã Thực Hiện, PnL Chưa Thực Hiện, KL Mua, KL Bán, Tổng GD, Token Đã Giao Dịch
- **Bảng Phân Tích PnL Theo Chuỗi**: PnL đã thực hiện, chưa thực hiện, tổng PnL, tỷ lệ thắng, số token theo từng chuỗi
- **Bộ Chọn Chuỗi**: Chuyển đổi giữa 8 chuỗi (kích hoạt lấy dữ liệu lại)
- **Nút Chuyển Đổi Phần**:
  - 📊 Lịch Sử Token: Bảng PnL theo token (sắp xếp được) với: Token (biểu tượng lời/lỗ), PnL Đã/Chưa Thực Hiện, ROI, Mua, Bán, Tổng Mua, Tổng Bán, Giá Mua TB, Giá Trị Nắm Giữ, GD Đầu, GD Cuối
  - 📝 Giao Dịch Thô: Danh sách từng giao dịch với: Loại (huy hiệu MUA/BÁN), Khối Lượng, Số Lượng Từ/Đến + địa chỉ, Giá USD, Thời Gian, Hash giao dịch (liên kết explorer)
- **Liên Kết Explorer** theo chuỗi (Etherscan, Solscan, BaseScan, v.v.)

**Luồng dữ liệu**:
```
Trang Ví → GET /api/wallets/{address}?chain=X&token=Y
          → fetchWalletActivity(address, chain, refToken)
          → Quét pool xu hướng + mới + pool token tham chiếu
          → Lọc giao dịch của ví
          → PnL FIFO theo token
          → Xây dựng hồ sơ ví
          → Trả về { trades[], tokenSummaries[], profile }
```

**Ngữ Cảnh Token Tham Chiếu**: Khi điều hướng từ trang token, tham số `?token=` đảm bảo trang ví quét các pool cụ thể của token đó, tăng đáng kể khả năng tìm thấy giao dịch của ví cho token đó.

### 11.4 Trang Tin Nội Bộ (Insider Feed)

**Route**: `/insider-feed` → `src/app/insider-feed/page.tsx` (200 dòng)

**Tính năng**:
- Nguồn cấp thời gian thực các giao dịch lớn (khối lượng $1,000+)
- Bộ chọn chuỗi
- Tự động làm mới mỗi 60 giây
- Thẻ giao dịch cho mỗi hoạt động hiển thị:
  - Địa chỉ ví (liên kết đến trang ví)
  - Huy hiệu nhãn (🐋 CÁ VOI / 🎯 SDT)
  - Hành động (Đã Mua/Đã Bán) + ký hiệu token + giá trị
  - Số tiền giao dịch và thời gian
  - Hash giao dịch (liên kết explorer)
- Chú thích: Cá Voi (giao dịch >$5K), Trader Thông Minh (giao dịch >$1K)

**Luồng dữ liệu**:
```
Tin Nội Bộ → GET /api/insider-feed?chain=X&minVolume=1000
            → fetchInsiderFeed(chain, 1000)
            → Lấy top 6 pool xu hướng
            → Lấy giao dịch từ mỗi pool (chờ 1000ms giữa các lần)
            → Lọc giao dịch theo minVolume
            → Phân loại theo kích thước GD: >$5K=cá voi, >$1K=SDT, >$500=KOL
            → Sắp xếp theo thời gian (mới nhất trước)
            → Trả về top 50 hoạt động
```

### 11.5 Trang Smart Money

**Route**: `/smart-money` → `src/app/smart-money/page.tsx` (227 dòng)

**Tính năng**:
- Tab phụ: 💰 Tích Lũy Smart Money | 💎 Gems | 🔥 Cặp Nóng | 🏆 KL Cao Nhất
- Bộ chọn chuỗi
- Bảng sắp xếp được: Token, Giá, Biến Động 24h, KL 24h, Thanh Khoản, Vốn Hóa, Mua 24h, Bán 24h, Người Mua

**Logic Lọc Theo Tab**:

| Tab | Bộ Lọc |
|-----|--------|
| Tích Lũy | `buys24h > sells24h` (áp lực mua ròng) |
| Gems | `marketCap > 0 && marketCap < 10 triệu && volume24h > $5K` |
| Cặp Nóng | Sắp xếp theo tổng giao dịch (mua + bán) |
| KL Cao Nhất | Sắp xếp theo khối lượng 24h |

**Luồng dữ liệu**:
```
Smart Money → GET /api/smart-money?chain=X
             → fetchSmartMoneyTokens(chain)
             → Lấy 2 trang pool xu hướng
             → Loại bỏ trùng lặp theo base token
             → Sắp xếp theo khối lượng
             → Trả về token với số liệu pool
```

---

## 12. Các API Route

Tất cả API route sử dụng `export const dynamic = "force-dynamic"` để tắt cache Next.js.

### `GET /api/tokens`

**File**: `src/app/api/tokens/route.ts`

| Tham Số | Kiểu | Mặc Định | Mô Tả |
|---------|------|----------|--------|
| `chain` | ChainId | `ethereum` | Chuỗi để lấy token |
| `category` | string | `all` | Danh mục lọc |
| `q` | string | — | Truy vấn tìm kiếm (dùng tìm kiếm DexScreener) |

**Phản hồi**: `{ tokens: Token[], source: "live"|"dexscreener"|"mock" }`

**Dự phòng**: Nếu API thực bị lỗi, chuyển sang dữ liệu mẫu (mock).

### `GET /api/tokens/:chain/:address`

**File**: `src/app/api/tokens/[chain]/[address]/route.ts`

**Phản hồi**: `{ token: TokenDetail, traders: Trader[], pools: PoolInfo[], source: "live" }`

Lấy song song: Thông tin token GeckoTerminal + bổ sung DexScreener + trader hàng đầu (với PnL FIFO) + danh sách pool.

### `GET /api/wallets/:address`

**File**: `src/app/api/wallets/[address]/route.ts`

| Tham Số | Kiểu | Mặc Định | Mô Tả |
|---------|------|----------|--------|
| `chain` | ChainId | `ethereum` | Chuỗi để quét |
| `token` | string | — | Token tham chiếu để quét pool có mục tiêu |

**Phản hồi**: `{ address, chain, trades: RealTrade[], tokenSummaries: WalletTradeSummary[], profile: WalletProfile, totalTrades, source: "live" }`

### `GET /api/insider-feed`

**File**: `src/app/api/insider-feed/route.ts`

| Tham Số | Kiểu | Mặc Định | Mô Tả |
|---------|------|----------|--------|
| `chain` | ChainId | `ethereum` | Chuỗi để giám sát |
| `minVolume` | number | `1000` | Khối lượng giao dịch tối thiểu (USD) |

**Phản hồi**: `{ activities: InsiderActivity[], count, chain, source: "live" }`

### `GET /api/smart-money`

**File**: `src/app/api/smart-money/route.ts`

| Tham Số | Kiểu | Mặc Định | Mô Tả |
|---------|------|----------|--------|
| `chain` | ChainId | `ethereum` | Chuỗi để phân tích |

**Phản hồi**: `{ tokens: SmartMoneyToken[], count, chain, source: "live" }`

---

## 13. Quản Lý Trạng Thái (Zustand)

**File**: `src/store/useAppStore.ts`

Trạng thái toàn cục được quản lý bởi Zustand (nhẹ, không cần boilerplate):

```typescript
interface AppState {
  chain: ChainId;              // Blockchain đã chọn (mặc định: "ethereum")
  setChain: (c: ChainId) => void;

  timeRange: TimeRange;        // Khoảng thời gian đã chọn (mặc định: "24H")
  setTimeRange: (t: TimeRange) => void;

  searchQuery: string;         // Truy vấn tìm kiếm trong header
  setSearchQuery: (q: string) => void;

  sortConfig: SortConfig;      // { key: string, direction: SortDirection }
  setSortConfig: (s: SortConfig) => void;

  walletTagFilter: WalletTag;  // Bộ lọc nhãn ví đang hoạt động
  setWalletTagFilter: (t: WalletTag) => void;
}
```

**Được sử dụng bởi**: Header (chain, search), TimeRangeSelector (timeRange), Trang Token (timeRange), Trang Chủ (chain), Trang Ví (chain).

---

## 14. Các Component Tái Sử Dụng

### `Header.tsx`
- Thanh điều hướng cố định trên cùng (`z-50`, `bg-dark-900/95`, `backdrop-blur`)
- Logo + tên thương hiệu
- Liên kết điều hướng: Khám Phá Token, Tin Nội Bộ, Smart Money
- Ô tìm kiếm toàn cục với gợi ý phím tắt `⌘K`
- Dropdown chọn chuỗi (nhấp bên ngoài để đóng)
- Tìm kiếm khi nhấn Enter điều hướng đến `/token/{chain}/{query}`

### `WinRateChart.tsx`
- Component biểu đồ donut SVG
- Props: `winRate: number` (0-1), `size?: number` (mặc định 80)
- Logic màu sắc: ≥50% xanh lá, ≥30% vàng, <30% đỏ
- Sử dụng `stroke-dasharray` / `stroke-dashoffset` để vẽ cung tròn
- Hoạt ảnh mượt qua CSS `transition-all duration-700`

### `SortableHeader.tsx`
- Component `<th>` cho bảng với mũi tên sắp xếp
- Props: `label`, `sortKey`, `currentSortKey`, `currentDirection`, `onSort`
- Hiển thị hướng sắp xếp đang hoạt động bằng màu neon-green
- Nhấp luân chuyển: không hoạt động → giảm dần → tăng dần → giảm dần

### `TimeRangeSelector.tsx`
- Thanh tab ngang cho việc chọn khoảng thời gian
- Đọc/ghi `timeRange` từ store Zustand
- Tab đang hoạt động: nền/viền neon-green
- Tùy chọn: 1H, 4H, 12H, 24H, 7D, 1M, 3M

### `WalletTagTabs.tsx`
- Thanh tab ngang cho lọc nhãn ví
- Props: `current: WalletTag`, `onChange`, `counts?: Record<WalletTag, number>`
- Hiển thị huy hiệu số lượng cho mỗi nhãn
- Đọc cấu hình nhãn từ hằng số `WALLET_TAGS`

---

## 15. Hệ Thống Kiểu Dữ Liệu (TypeScript)

**File**: `src/types/index.ts` (165 dòng)

### Các Kiểu Cốt Lõi

| Kiểu | Mô Tả |
|------|--------|
| `ChainId` | Union của 8 định danh chuỗi |
| `TimeRange` | Union của 7 chuỗi khoảng thời gian |
| `SortDirection` | `"asc" \| "desc" \| null` |
| `WalletTag` | `"smart_dex_trader" \| "whale" \| "kol" \| "all"` |
| `SmartMoneyTab` | `"accumulation" \| "gems" \| "cex_flows" \| "social_trending" \| "top_traders" \| "hot_pairs"` |

### Các Kiểu Dữ Liệu

| Kiểu | Sử Dụng Bởi | Trường Chính |
|------|-------------|--------------|
| `Token` | Trang Chủ, dexService | address, symbol, price, priceChange*, volumes, marketCap, fdv, liquidity, pairAddress |
| `Wallet` | Định nghĩa kiểu | address, tags, realizedPnl, unrealizedPnl, winRate, totalTrades |
| `WalletTokenTrade` | Định nghĩa kiểu | tokenAddress, buyCount, sellCount, realizedPnl, unrealizedPnl, currentHolding |
| `ChainPnlSummary` | Trang Ví | chain, realizedPnl, unrealizedPnl, winRate, tokensTraded |
| `InsiderActivity` | Tin Nội Bộ | wallet, walletTag, token, action, valueUsd, txHash |
| `SmartMoneyAccumulation` | Smart Money | token, smartMoneyBuyVolume, uniqueSmartBuyers |

---

## 16. Giao Diện & Chủ Đề

### Màu Sắc Tùy Chỉnh TailwindCSS

Được định nghĩa trong `tailwind.config.js`:

```javascript
colors: {
  dark: {
    900: "#0a0a0f",    // Nền tối nhất
    800: "#12121a",    // Nền thẻ/phần
    700: "#1a1a25",    // Nền hover/phụ
    600: "#252530",    // Viền
    500: "#35354a",    // Viền nhạt hơn
  },
  neon: {
    green: "#00ff88",  // Tích cực, đang hoạt động, thành công
    red: "#ff3366",    // Tiêu cực, bán, lỗi
    blue: "#3b82f6",   // Liên kết, nhãn cá voi
    yellow: "#fbbf24", // Cảnh báo, nắm giữ
    purple: "#a855f7", // Nhãn KOL
  },
}
```

### Các Mẫu Thiết Kế

- **Chỉ giao diện tối** (không có chế độ sáng)
- **Header hiệu ứng kính mờ**: `bg-dark-900/95 backdrop-blur`
- **Kiểu thẻ**: `bg-dark-800 rounded-xl border border-dark-600`
- **Hiệu ứng hover**: `hover:bg-dark-700/30 transition-colors`
- **Kiểu huy hiệu**: `px-1.5 py-0.5 rounded text-[9px] font-semibold border bg-{màu}/10 text-{màu} border-{màu}/20`
- **Vòng xoay tải**: `border-2 border-neon-green/30 border-t-neon-green rounded-full animate-spin`
- **Điểm nhấn gradient**: `bg-gradient-to-br from-neon-green to-neon-blue`

---

## 17. Giới Hạn Tốc Độ & Xử Lý Lỗi

### Giới Hạn Tốc Độ (Rate Limiting)

Cả hai dịch vụ đều triển khai giới hạn tốc độ để tránh quá tải API miễn phí:

| Dịch Vụ | Độ Trễ | Ngữ Cảnh |
|---------|--------|----------|
| `onchainService` — giao dịch pool | **900ms** giữa các lần gọi | Trong `fetchTokenTopTraders()` (5 pool) |
| `onchainService` — quét ví | **600ms** giữa các lần gọi | Trong `fetchWalletActivity()` (~13 pool) |
| `onchainService` — tin nội bộ | **1000ms** giữa các lần gọi | Trong `fetchInsiderFeed()` (6 pool) |
| `dexService` | Không có độ trễ rõ ràng | Sử dụng `Promise.all` song song + cache |

### Thời Gian Chờ (Timeout)

| Dịch Vụ | Thời Gian Chờ | Triển Khai |
|---------|---------------|------------|
| `onchainService` | **12 giây** | `AbortController` trong `safeFetch()` |
| `dexService` | **10 giây** | `AbortController` trong `safeFetch()` |

### Chiến Lược Xử Lý Lỗi

```
1. safeFetch() bắt tất cả lỗi mạng → trả về null
2. Mỗi hàm kiểm tra phản hồi null/rỗng → trả về mảng rỗng
3. API route bọc trong try/catch → trả về { error: "thông báo" } với mã 500
4. Giao diện kiểm tra lỗi trong phản hồi → hiển thị thông báo lỗi + nút thử lại
5. Trang Chủ có dữ liệu mock dự phòng nếu tất cả API bị lỗi
```

---

## 18. Hạn Chế Đã Biết

| Hạn Chế | Giải Thích |
|---------|------------|
| **Chỉ có dữ liệu giao dịch pool** | Chỉ nhìn thấy giao dịch trên pool DEX, không có sàn tập trung hay chuyển khoản trực tiếp |
| **Lịch sử giao dịch giới hạn** | GeckoTerminal chỉ trả về ~100 giao dịch gần nhất mỗi pool |
| **Quét ví dựa trên pool** | Phân tích ví chỉ tìm giao dịch trong pool xu hướng/mới (không phải tất cả pool từng tồn tại) |
| **Không có dữ liệu lịch sử lưu trữ** | Không có cơ sở dữ liệu — tất cả dữ liệu là ảnh chụp thời gian thực |
| **Cache có thể phục vụ dữ liệu cũ** | TTL 45-60 giây nghĩa là có khoảng thời gian ngắn dữ liệu không cập nhật |
| **Nhạy cảm giới hạn tốc độ** | Nhiều người dùng đồng thời có thể chạm giới hạn tốc độ GeckoTerminal/DexScreener |
| **Phân loại là ước tính** | Nhãn ví là xấp xỉ dựa trên hành vi giao dịch pool quan sát được |
| **Không có xác thực** | Tất cả endpoint đều công khai, không có hệ thống tài khoản người dùng |
| **Ký hiệu token Solana** | Dữ liệu giao dịch pool không phải lúc nào cũng có ký hiệu token (hiển thị dưới dạng địa chỉ) |
| **Khởi đầu lạnh token mới** | Token rất mới có thể có 0 giao dịch được cache ban đầu (tự giải quyết sau ~45 giây) |

---

*Tài liệu được tạo cho Nền tảng Phân tích DEX Aurora. Tất cả dữ liệu được lấy theo thời gian thực từ các API công khai.*
