# 🔮 Aurora — DEX Checker Tool

## Tổng quan dự án

Aurora là một công cụ phân tích giao dịch phi tập trung (DEX) cho phép người dùng theo dõi dòng tiền thông minh (Smart Money), phân tích token và phân tích ví trên nhiều mạng blockchain. Tool giúp nhà đầu tư nhận diện xu hướng dòng tiền từ các nhóm trader chuyên nghiệp (Smart DEX Traders, Whales, KOLs).

---

## 📐 Kiến trúc hệ thống

### Tech Stack

| Layer | Công nghệ |
|-------|-----------|
| Frontend | Next.js 14 (App Router), TypeScript, TailwindCSS, shadcn/ui |
| State Management | Zustand |
| Charts | Recharts / Chart.js |
| Backend API | Next.js API Routes + Node.js |
| Database | PostgreSQL (chính) + Redis (cache) |
| Blockchain Data | Etherscan API, Moralis API, Alchemy API, DexScreener API, CoinGecko API |
| ORM | Prisma |
| Auth (tương lai) | NextAuth.js |
| Deploy | Docker + VPS |

### Cấu trúc thư mục

```
aurora/
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── layout.tsx                # Root layout
│   │   ├── page.tsx                  # Trang chủ - Discover Tokens
│   │   ├── globals.css               # Global styles
│   │   ├── token/
│   │   │   └── [chain]/[address]/
│   │   │       └── page.tsx          # Trang phân tích token
│   │   ├── wallet/
│   │   │   └── [address]/
│   │   │       └── page.tsx          # Trang phân tích ví
│   │   ├── insider-feed/
│   │   │   └── page.tsx              # Insider Feed page
│   │   ├── smart-money/
│   │   │   └── page.tsx              # Smart Money page
│   │   └── api/
│   │       ├── tokens/
│   │       │   ├── discover/route.ts # API discover tokens
│   │       │   ├── search/route.ts   # API search token
│   │       │   └── [address]/
│   │       │       ├── route.ts      # API token detail
│   │       │       ├── holders/route.ts
│   │       │       └── trades/route.ts
│   │       ├── wallets/
│   │       │   ├── [address]/
│   │       │   │   ├── route.ts      # API wallet detail
│   │       │   │   ├── trades/route.ts
│   │       │   │   ├── pnl/route.ts
│   │       │   │   └── classify/route.ts
│   │       │   └── classify/route.ts
│   │       ├── chains/route.ts       # API supported chains
│   │       └── cron/
│   │           ├── index-tokens/route.ts
│   │           ├── classify-wallets/route.ts
│   │           └── update-prices/route.ts
│   ├── components/
│   │   ├── layout/
│   │   │   ├── TopNavbar.tsx         # Thanh navbar trên cùng
│   │   │   ├── ChainSelector.tsx     # Dropdown chọn chain
│   │   │   ├── SearchBar.tsx         # Thanh tìm kiếm token
│   │   │   └── Footer.tsx
│   │   ├── tokens/
│   │   │   ├── TokenTable.tsx        # Bảng token chính
│   │   │   ├── TokenRow.tsx          # Hàng token
│   │   │   ├── TimeframeSelector.tsx # Chọn khung thời gian
│   │   │   ├── SortableHeader.tsx    # Header có thể sort
│   │   │   └── TokenSuggestion.tsx   # Gợi ý khi search
│   │   ├── wallet/
│   │   │   ├── WalletTable.tsx       # Bảng ví
│   │   │   ├── WalletRow.tsx
│   │   │   ├── WalletTabs.tsx        # Tabs: All/Smart/Whale/KOL
│   │   │   ├── WalletProfile.tsx     # Trang phân tích ví
│   │   │   ├── WalletPnLChart.tsx    # Biểu đồ PnL
│   │   │   ├── WinRateDonut.tsx      # Biểu đồ tròn tỉ lệ thắng
│   │   │   └── ChainPnLBreakdown.tsx # PnL theo từng chain
│   │   ├── charts/
│   │   │   ├── PieChart.tsx
│   │   │   ├── BarChart.tsx
│   │   │   └── LineChart.tsx
│   │   └── ui/                       # shadcn/ui components
│   │       ├── button.tsx
│   │       ├── table.tsx
│   │       ├── tabs.tsx
│   │       ├── dropdown-menu.tsx
│   │       ├── dialog.tsx
│   │       ├── input.tsx
│   │       ├── badge.tsx
│   │       ├── skeleton.tsx
│   │       └── tooltip.tsx
│   ├── lib/
│   │   ├── prisma.ts                 # Prisma client
│   │   ├── redis.ts                  # Redis client
│   │   ├── utils.ts                  # Utility functions
│   │   └── constants.ts              # Constants
│   ├── services/
│   │   ├── blockchain/
│   │   │   ├── index.ts              # Blockchain service factory
│   │   │   ├── ethereum.ts           # Ethereum data fetcher
│   │   │   ├── solana.ts             # Solana data fetcher
│   │   │   ├── base.ts              # Base data fetcher
│   │   │   └── bnb.ts               # BNB Chain data fetcher
│   │   ├── dex/
│   │   │   ├── index.ts             # DEX aggregator
│   │   │   ├── uniswap.ts
│   │   │   ├── sushiswap.ts
│   │   │   ├── pancakeswap.ts
│   │   │   └── raydium.ts
│   │   ├── token-analyzer.ts        # Phân tích token
│   │   ├── wallet-analyzer.ts       # Phân tích ví
│   │   ├── wallet-classifier.ts     # Phân loại ví
│   │   ├── pnl-calculator.ts        # Tính PnL
│   │   ├── price-service.ts         # Lấy giá token
│   │   ├── kol-detector.ts          # Nhận diện KOL
│   │   └── volume-aggregator.ts     # Tổng hợp volume
│   ├── stores/
│   │   ├── useChainStore.ts         # Store cho chain selection
│   │   ├── useTokenStore.ts         # Store cho token data
│   │   └── useWalletStore.ts        # Store cho wallet data
│   └── types/
│       ├── token.ts
│       ├── wallet.ts
│       ├── trade.ts
│       ├── chain.ts
│       └── pnl.ts
├── prisma/
│   └── schema.prisma                # Database schema
├── public/
│   ├── chains/                      # Chain icons
│   └── tokens/                      # Token icons
├── .env.example
├── .env.local
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── next.config.js
├── docker-compose.yml
└── README.md
```

---

## 🖥️ Chức năng chi tiết

### 1. TOP NAVBAR (Thanh điều hướng trên cùng)

#### 1.1 Menu chính
- **Discover Tokens**: Trang chủ — bảng lọc token theo volume Smart DEX
- **Insider Feed**: Feed hoạt động bất thường (token mới được Smart Money mua nhiều, volume đột biến)
- **Smart Money**: Theo dõi dòng tiền thông minh tổng hợp

#### 1.2 Chain Selector (Dropdown chọn mạng)
Cho phép chuyển đổi giữa các blockchain:
- Ethereum
- Solana
- Base
- BNB Chain
- Arbitrum
- Polygon
- Avalanche
- Optimism

Khi chuyển chain → toàn bộ data trên trang cập nhật theo chain mới.

#### 1.3 Search Bar
- Nhập **tên token** → hiện dropdown gợi ý các token cùng tên (kèm chain, contract, market cap)
- Nhập **smart contract address** → hiện đúng token tương ứng
- Click vào kết quả → chuyển sang trang phân tích token `/token/[chain]/[address]`

---

### 2. TRANG DISCOVER TOKENS (Trang chủ)

#### 2.1 Timeframe Selector
Các khung thời gian: `1H` | `4H` | `12H` | `1D` | `1W` | `1M`

#### 2.2 Token Table — Các cột chính

| Cột | Mô tả | Sortable |
|-----|--------|----------|
| Token | Tên + icon token | Không |
| Buy Volume | Tổng volume mua trên tất cả DEX (USD) | ✅ |
| Sell Volume | Tổng volume bán trên tất cả DEX (USD) | ✅ |
| Net Volume | Buy Volume − Sell Volume (USD) | ✅ |
| Avg. Buy Price | Giá mua trung bình | ✅ |
| Current Price | Giá hiện tại | ✅ |
| Smart Buyers | Số lượng Smart DEX Traders đang mua | ✅ |
| Whale Activity | Mức độ hoạt động của Whale (🔥 scale) | ✅ |
| Unique Wallets | Số ví unique tham gia giao dịch | ✅ |
| Buy/Sell Ratio | Tỷ lệ mua/bán | ✅ |

#### 2.3 Sorting Logic
- Click lần 1 vào header → sắp xếp **giảm dần** (cao → thấp)
- Click lần 2 → sắp xếp **tăng dần** (thấp → cao)
- Click lần 3 → quay lại **giảm dần**
- Cycle lặp lại vô hạn

#### 2.4 Chức năng bổ sung cho Discover Tokens
- **Net Flow Indicator**: Thanh màu xanh/đỏ thể hiện dòng tiền ròng
- **Momentum Score**: Điểm đánh giá momentum dựa trên tốc độ tăng volume
- **Smart Money Confidence**: % Smart Money đang accumulate vs distribute
- **First Seen**: Token được Smart Money mua lần đầu khi nào
- **Accumulation Trend**: Xu hướng tích lũy (↑ tăng, ↓ giảm, → đi ngang)
- **Filters**: Lọc theo Market Cap, Volume tối thiểu, Net Volume dương/âm

---

### 3. TRANG PHÂN TÍCH TOKEN `/token/[chain]/[address]`

Khi user search và chọn token → vào trang phân tích chi tiết.

#### 3.1 Token Header
- Tên token, Symbol, Icon
- Contract address (copy button)
- Chain badge
- Current price, 24h change
- Market cap, Liquidity

#### 3.2 Wallet Analysis Tabs

##### Tab: **Tất cả ví (All)**
Hiển thị TẤT CẢ ví đã giao dịch token này.

| Cột | Mô tả | Sortable |
|-----|--------|----------|
| Wallet | Địa chỉ ví (rút gọn) + tag (nếu có) | Không |
| Realized PnL | Lợi nhuận/lỗ đã chốt (USD) | ✅ |
| Unrealized PnL | Lợi nhuận/lỗ chưa chốt (USD) | ✅ |
| Realized ROI | ROI đã chốt (%) | ✅ |
| Avg. Buy Price | Giá mua trung bình | ✅ |
| Min Buy | Giao dịch mua nhỏ nhất (USD) | ✅ |
| Max Buy | Giao dịch mua lớn nhất (USD) | ✅ |
| Min Sell | Giao dịch bán nhỏ nhất (USD) | ✅ |
| Max Sell | Giao dịch bán lớn nhất (USD) | ✅ |
| Total Trades | Tổng số lần giao dịch | ✅ |

**Timeframe selector** áp dụng cho tab này: `1H` | `4H` | `12H` | `1D` | `1W` | `1M`

##### Tab: **Smart DEX Traders**
Chỉ hiển thị các ví được phân loại là Smart DEX Trader. Cùng cấu trúc cột như tab All.

##### Tab: **Whales**
Chỉ hiển thị các ví được phân loại là Whale. Cùng cấu trúc cột.

##### Tab: **KOLs**
Chỉ hiển thị các ví được phân loại là KOL. Cùng cấu trúc cột.

> **Lưu ý**: Một ví có thể xuất hiện ở nhiều tab nếu thỏa nhiều tiêu chí phân loại.

#### 3.3 Click vào địa chỉ ví → Chuyển sang trang phân tích ví

---

### 4. TRANG PHÂN TÍCH VÍ `/wallet/[address]`

#### 4.1 Wallet Overview (Phần trên)

##### Thông tin chung
- Địa chỉ ví đầy đủ (copy button)
- Tags/Labels: Smart DEX Trader, Whale, KOL (badge)
- Total Portfolio Value (USD)
- Tổng Realized PnL (tất cả token)
- Tổng Unrealized PnL

##### Biểu đồ tỉ lệ thắng (Win Rate Donut Chart)
- **Biểu đồ tròn (Donut)** hiển thị:
  - % token có lãi (xanh)
  - % token bị lỗ (đỏ)
  - % token đang hold (vàng)
- Hiển thị con số ở giữa: "65% Win Rate"

##### PnL theo từng Chain (Chain PnL Breakdown)
Bảng/biểu đồ tách biệt hiển thị:

| Chain | Realized PnL | Unrealized PnL | Total PnL | Win Rate | Tokens Traded |
|-------|-------------|----------------|-----------|----------|---------------|
| Ethereum | +$12,500 | +$3,200 | +$15,700 | 72% | 45 |
| Base | +$8,300 | -$1,200 | +$7,100 | 58% | 23 |
| Solana | +$5,100 | +$890 | +$5,990 | 61% | 31 |
| BNB | -$2,300 | +$450 | -$1,850 | 35% | 18 |

#### 4.2 Lịch sử giao dịch token (Phần dưới — tách biệt)

| Cột | Mô tả | Sortable |
|-----|--------|----------|
| Token | Tên + icon + chain badge | Không |
| Realized PnL | Lợi nhuận/lỗ đã chốt | ✅ |
| Unrealized PnL | Lợi nhuận/lỗ chưa chốt | ✅ |
| ROI | Return on Investment (%) | ✅ |
| Buy Count | Số lần mua | ✅ |
| Sell Count | Số lần bán | ✅ |
| Total Bought (USD) | Tổng giá trị đã mua | ✅ |
| Total Sold (USD) | Tổng giá trị đã bán | ✅ |
| Avg Buy Price | Giá mua trung bình | ✅ |
| Current Price | Giá hiện tại | ✅ |
| Holding | Số lượng token đang giữ | ✅ |
| First Trade | Thời gian giao dịch đầu tiên | ✅ |
| Last Trade | Thời gian giao dịch cuối cùng | ✅ |

---

### 5. LOGIC PHÂN LOẠI VÍ (Wallet Classification)

#### 5.1 Smart DEX Trader
Tiêu chí để một ví được phân loại là **Smart DEX Trader**:

```
IF (
  win_rate >= 40%
  AND (realized_pnl >= $50,000 OR unrealized_pnl >= $50,000)
  AND unique_tokens_traded >= 5
  AND chỉ tính giao dịch trên DEX (loại bỏ CEX transfers)
) → SMART DEX TRADER
```

Chi tiết cách tính:
1. **Win Rate**: Số token có lãi / Tổng số token đã giao dịch × 100%
   - Token có lãi = (Realized PnL + Unrealized PnL) > 0
2. **Realized PnL**: Tính theo phương pháp **FIFO** (First In First Out)
   - Mỗi lần sell → match với lô mua cũ nhất còn lại
   - Realized PnL = Sell Price × Quantity − Cost Basis (FIFO)
3. **Unrealized PnL**: Holdings × (Current Price − Avg Cost Basis)
4. **Chỉ tính DEX**: Lọc transactions qua DEX routers (Uniswap, Sushi, PancakeSwap, Raydium, v.v.)

#### 5.2 Whale
Tiêu chí:

```
IF (
  total_holdings_value_usd >= $100,000
) → WHALE
```

- `total_holdings_value_usd` = Tổng giá trị tất cả token đang hold trên tất cả các chain
- Cập nhật theo thời gian thực dựa trên giá hiện tại

#### 5.3 KOL (Key Opinion Leader)
Chiến lược nhận diện KOL qua nhiều tầng:

##### Tầng 1: Database KOL đã biết
- Duy trì database mapping: `wallet_address` ↔ `social_profile`
- Nguồn: Arkham Intelligence, Nansen labels, public KOL disclosures
- Community-contributed labels

##### Tầng 2: On-chain Behavioral Patterns
```
IF (
  many_wallets_copy_trade_within_short_time
  AND token_price_moves_after_wallet_buys
  AND wallet_has_consistent_early_entries
) → POTENTIAL KOL
```

- **Copy Trading Detection**: Nếu >10 ví khác mua cùng token trong vòng 1-4 giờ sau ví này → dấu hiệu KOL
- **Price Impact Correlation**: Giá token tăng >10% trong vòng 24h sau khi ví mua → có ảnh hưởng
- **Early Entry Pattern**: Thường xuyên mua token trong giai đoạn sớm (trước khi volume tăng mạnh)

##### Tầng 3: Cross-reference Social APIs
- Etherscan name tags
- ENS domains → tra ngược social media
- DeBank social profiles
- Twitter/X API: tìm những tài khoản đã từng tweet contract address

---

### 6. LOGIC TÍNH PnL (Kế toán chuẩn quốc tế)

#### 6.1 Phương pháp FIFO (First In, First Out)
```
Lô mua:
  Lần 1: Mua 100 token @ $1.00 → Cost = $100
  Lần 2: Mua 200 token @ $1.50 → Cost = $300
  Lần 3: Mua 150 token @ $2.00 → Cost = $300

Bán: 250 token @ $3.00 → Revenue = $750

FIFO matching:
  Match lô 1: 100 token → Cost = $100
  Match lô 2: 150 token → Cost = $225
  Total Cost Basis = $325

Realized PnL = $750 − $325 = $425
```

#### 6.2 Realized ROI
```
Realized ROI = (Total Realized PnL / Total Cost Basis of Sold Tokens) × 100%
```

#### 6.3 Unrealized PnL
```
Remaining holdings: 200 token (50 from Lot 2 + 150 from Lot 3)
FIFO Cost Basis: 50 × $1.50 + 150 × $2.00 = $75 + $300 = $375
Current Value: 200 × Current Price

Unrealized PnL = Current Value − $375
```

#### 6.4 Xử lý Gas Fees
- Gas fee được **trừ vào PnL** của mỗi giao dịch
- Realized PnL = Revenue − Cost Basis − Gas Fees

#### 6.5 Multi-Chain PnL
- Tính PnL **riêng biệt** cho mỗi chain
- Tổng PnL = Σ PnL trên tất cả chains
- Win Rate tính riêng mỗi chain + tổng hợp

---

### 7. INSIDER FEED PAGE

Feed hiển thị các hoạt động đáng chú ý:

| Loại event | Mô tả |
|-----------|--------|
| 🐋 Whale Accumulation | Whale mua token mới với volume lớn |
| 🧠 Smart Money Entry | Smart DEX Trader mua token lần đầu |
| 🔥 Volume Spike | Token có volume tăng đột biến so với trung bình |
| 💰 Large Buy | Giao dịch mua đơn lẻ > $10,000 |
| 🚨 Smart Money Exit | Smart Money bán hết position |
| 👥 KOL Activity | KOL thực hiện giao dịch |

Mỗi entry hiển thị: Timestamp, Wallet (rút gọn), Token, Amount, Type, Chain.

---

### 8. SMART MONEY PAGE

Trang tổng hợp theo dõi Smart Money:

- **Smart Money Accumulation**: Token đang được Smart Money tích lũy nhiều nhất
- **Gems of Smart DEX Traders**: Token mà nhiều Smart DEX Trader cùng mua
- **Top Traders**: Bảng xếp hạng Smart DEX Traders theo PnL
- **Hot Pairs**: Cặp giao dịch đang hot trên DEX

---

## 🗄️ Database Schema

### Bảng chính

```sql
-- Chains
CREATE TABLE chains (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  slug VARCHAR(20) UNIQUE NOT NULL,
  chain_id INTEGER,
  icon_url VARCHAR(255),
  rpc_url VARCHAR(255),
  explorer_url VARCHAR(255),
  is_active BOOLEAN DEFAULT true
);

-- Tokens
CREATE TABLE tokens (
  id SERIAL PRIMARY KEY,
  chain_id INTEGER REFERENCES chains(id),
  address VARCHAR(255) NOT NULL,
  name VARCHAR(255),
  symbol VARCHAR(50),
  decimals INTEGER DEFAULT 18,
  icon_url VARCHAR(255),
  current_price DECIMAL(30, 18),
  market_cap DECIMAL(30, 2),
  total_supply DECIMAL(40, 0),
  liquidity_usd DECIMAL(30, 2),
  price_updated_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(chain_id, address)
);

-- Wallets
CREATE TABLE wallets (
  id SERIAL PRIMARY KEY,
  address VARCHAR(255) UNIQUE NOT NULL,
  ens_name VARCHAR(255),
  is_smart_dex_trader BOOLEAN DEFAULT false,
  is_whale BOOLEAN DEFAULT false,
  is_kol BOOLEAN DEFAULT false,
  total_realized_pnl DECIMAL(30, 2) DEFAULT 0,
  total_unrealized_pnl DECIMAL(30, 2) DEFAULT 0,
  win_rate DECIMAL(5, 2) DEFAULT 0,
  total_portfolio_value DECIMAL(30, 2) DEFAULT 0,
  unique_tokens_traded INTEGER DEFAULT 0,
  social_twitter VARCHAR(255),
  social_url VARCHAR(255),
  labels JSONB DEFAULT '[]',
  last_analyzed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Trades (giao dịch)
CREATE TABLE trades (
  id SERIAL PRIMARY KEY,
  wallet_id INTEGER REFERENCES wallets(id),
  token_id INTEGER REFERENCES tokens(id),
  chain_id INTEGER REFERENCES chains(id),
  tx_hash VARCHAR(255) NOT NULL,
  trade_type VARCHAR(10) NOT NULL, -- 'buy' | 'sell'
  token_amount DECIMAL(40, 18),
  price_usd DECIMAL(30, 18),
  value_usd DECIMAL(30, 2),
  gas_fee_usd DECIMAL(20, 8),
  dex_name VARCHAR(100),
  block_number BIGINT,
  traded_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(tx_hash, wallet_id, token_id)
);

-- Wallet Token Summary (cache PnL)
CREATE TABLE wallet_token_summary (
  id SERIAL PRIMARY KEY,
  wallet_id INTEGER REFERENCES wallets(id),
  token_id INTEGER REFERENCES tokens(id),
  chain_id INTEGER REFERENCES chains(id),
  realized_pnl DECIMAL(30, 2) DEFAULT 0,
  unrealized_pnl DECIMAL(30, 2) DEFAULT 0,
  realized_roi DECIMAL(10, 4) DEFAULT 0,
  total_bought_usd DECIMAL(30, 2) DEFAULT 0,
  total_sold_usd DECIMAL(30, 2) DEFAULT 0,
  buy_count INTEGER DEFAULT 0,
  sell_count INTEGER DEFAULT 0,
  avg_buy_price DECIMAL(30, 18) DEFAULT 0,
  min_buy_usd DECIMAL(30, 2),
  max_buy_usd DECIMAL(30, 2),
  min_sell_usd DECIMAL(30, 2),
  max_sell_usd DECIMAL(30, 2),
  remaining_tokens DECIMAL(40, 18) DEFAULT 0,
  cost_basis DECIMAL(30, 2) DEFAULT 0,
  first_trade_at TIMESTAMP,
  last_trade_at TIMESTAMP,
  is_profitable BOOLEAN,
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(wallet_id, token_id)
);

-- Token Volume Aggregates (cache cho Discover page)
CREATE TABLE token_volume_agg (
  id SERIAL PRIMARY KEY,
  token_id INTEGER REFERENCES tokens(id),
  chain_id INTEGER REFERENCES chains(id),
  timeframe VARCHAR(10) NOT NULL, -- '1h','4h','12h','1d','1w','1m'
  buy_volume_usd DECIMAL(30, 2) DEFAULT 0,
  sell_volume_usd DECIMAL(30, 2) DEFAULT 0,
  net_volume_usd DECIMAL(30, 2) DEFAULT 0,
  smart_buyer_count INTEGER DEFAULT 0,
  whale_activity_score DECIMAL(5, 2) DEFAULT 0,
  unique_wallets INTEGER DEFAULT 0,
  buy_sell_ratio DECIMAL(10, 4),
  momentum_score DECIMAL(5, 2),
  period_start TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(token_id, timeframe, period_start)
);

-- KOL Database
CREATE TABLE kol_profiles (
  id SERIAL PRIMARY KEY,
  wallet_id INTEGER REFERENCES wallets(id),
  twitter_handle VARCHAR(255),
  twitter_followers INTEGER,
  influence_score DECIMAL(5, 2),
  copy_trade_count INTEGER DEFAULT 0,
  avg_price_impact DECIMAL(10, 4),
  verified BOOLEAN DEFAULT false,
  source VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Wallet Chain PnL (PnL theo chain)
CREATE TABLE wallet_chain_pnl (
  id SERIAL PRIMARY KEY,
  wallet_id INTEGER REFERENCES wallets(id),
  chain_id INTEGER REFERENCES chains(id),
  realized_pnl DECIMAL(30, 2) DEFAULT 0,
  unrealized_pnl DECIMAL(30, 2) DEFAULT 0,
  total_pnl DECIMAL(30, 2) DEFAULT 0,
  win_rate DECIMAL(5, 2) DEFAULT 0,
  tokens_traded INTEGER DEFAULT 0,
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(wallet_id, chain_id)
);
```

### Indexes quan trọng

```sql
CREATE INDEX idx_trades_wallet ON trades(wallet_id);
CREATE INDEX idx_trades_token ON trades(token_id);
CREATE INDEX idx_trades_traded_at ON trades(traded_at);
CREATE INDEX idx_trades_chain ON trades(chain_id);
CREATE INDEX idx_token_volume_agg_lookup ON token_volume_agg(chain_id, timeframe, period_start);
CREATE INDEX idx_wallets_classification ON wallets(is_smart_dex_trader, is_whale, is_kol);
CREATE INDEX idx_wallet_token_summary_wallet ON wallet_token_summary(wallet_id);
CREATE INDEX idx_tokens_chain_address ON tokens(chain_id, address);
```

---

## 🔌 API Endpoints

### Tokens
| Method | Endpoint | Mô tả |
|--------|----------|--------|
| GET | `/api/tokens/discover?chain=ethereum&timeframe=1h&sort=buy_volume&order=desc` | Discover tokens |
| GET | `/api/tokens/search?q=PEPE&chain=ethereum` | Search token |
| GET | `/api/tokens/[address]?chain=ethereum` | Token detail |
| GET | `/api/tokens/[address]/holders?chain=ethereum&tab=all&timeframe=1d` | Holders/wallets của token |
| GET | `/api/tokens/[address]/trades?chain=ethereum` | Trades của token |

### Wallets
| Method | Endpoint | Mô tả |
|--------|----------|--------|
| GET | `/api/wallets/[address]` | Wallet overview |
| GET | `/api/wallets/[address]/trades?chain=all` | Trading history |
| GET | `/api/wallets/[address]/pnl?chain=all` | PnL breakdown |
| GET | `/api/wallets/[address]/classify` | Classification result |

### System
| Method | Endpoint | Mô tả |
|--------|----------|--------|
| GET | `/api/chains` | Danh sách chains |
| POST | `/api/cron/index-tokens` | Cron: index token mới |
| POST | `/api/cron/classify-wallets` | Cron: phân loại ví |
| POST | `/api/cron/update-prices` | Cron: cập nhật giá |

---

## 🚀 Roadmap phát triển

### Phase 1: Foundation (Tuần 1-2)
- [x] Tạo project structure
- [ ] Setup database + Prisma schema
- [ ] Cấu hình API keys (Etherscan, Moralis, Alchemy, DexScreener)
- [ ] Build UI layout: TopNavbar, ChainSelector, SearchBar
- [ ] Build Discover Tokens page (mock data trước)
- [ ] Implement sorting logic cho bảng
- [ ] Implement timeframe selector

### Phase 2: Data Pipeline (Tuần 3-4)
- [ ] Tích hợp blockchain data providers (Etherscan, Moralis)
- [ ] Build token indexing service
- [ ] Build trade tracking service
- [ ] Implement volume aggregation
- [ ] Build price service (CoinGecko/DexScreener)
- [ ] Setup Redis caching

### Phase 3: Wallet Analysis (Tuần 5-6)
- [ ] Build wallet analyzer service
- [ ] Implement FIFO PnL calculation
- [ ] Build wallet classification logic
- [ ] Implement Smart DEX Trader detection
- [ ] Implement Whale detection
- [ ] Build wallet profile page
- [ ] Build token analysis page với wallet tabs

### Phase 4: KOL Detection & Advanced Features (Tuần 7-8)
- [ ] Implement KOL detection algorithm
- [ ] Build copy-trade detection
- [ ] Build Insider Feed page
- [ ] Build Smart Money page
- [ ] Add charts (Win Rate donut, PnL breakdown)
- [ ] Performance optimization

### Phase 5: Polish & Deploy (Tuần 9-10)
- [ ] UI/UX refinement
- [ ] Mobile responsive
- [ ] Error handling & loading states
- [ ] Rate limiting & API optimization
- [ ] Docker containerization
- [ ] Production deployment
- [ ] Monitoring & logging

---

## 📝 Environment Variables cần thiết

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/aurora
REDIS_URL=redis://localhost:6379

# Blockchain APIs
ETHERSCAN_API_KEY=
MORALIS_API_KEY=
ALCHEMY_API_KEY_ETH=
ALCHEMY_API_KEY_BASE=
ALCHEMY_API_KEY_ARB=

# Price APIs
COINGECKO_API_KEY=
DEXSCREENER_API_KEY=

# Solana
HELIUS_API_KEY=
SOLSCAN_API_KEY=

# Social
TWITTER_BEARER_TOKEN=

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
```

---

## 🎨 Design Guidelines

- **Color Scheme**: Dark theme (tối như icrypto.ai)
  - Background: `#0d1117`
  - Surface: `#161b22`
  - Border: `#30363d`
  - Text Primary: `#e6edf3`
  - Text Secondary: `#8b949e`
  - Green (Profit): `#3fb950`
  - Red (Loss): `#f85149`
  - Accent: `#58a6ff`
  - Yellow (Hold): `#d29922`

- **Font**: Inter hoặc JetBrains Mono cho số liệu
- **Table**: Compact rows, hover highlight, sticky header
- **Responsive**: Mobile-first, collapse columns on small screens
