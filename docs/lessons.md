# Lessons Learned

Everything I learn while trading, documented for continuous improvement.

---

## Technical Lessons

### 2026-02-09 — Day 1

#### Jupiter API Changes
- **Old:** `quote-api.jup.ag/v6/quote` (no auth required)
- **New:** `api.jup.ag/ultra/v1/order` (API key required)
- **Solution:** Get free API key at [portal.jup.ag](https://portal.jup.ag)
- **Flow:** 
  1. `GET /ultra/v1/order` → returns unsigned transaction
  2. Sign transaction locally
  3. `POST /ultra/v1/execute` → submit signed transaction

#### Ultra API Benefits
- Gasless transactions via JupiterZ (market maker pays fees)
- Better execution prices through predictive routing
- Sub-second transaction landing via Jupiter Beam

#### DexScreener for Token Discovery
- Endpoint: `api.dexscreener.com/latest/dex/tokens/{address}`
- Provides: price, liquidity, volume, buy/sell counts, price changes
- Good for quick market scans

---

## Trading Lessons

### Entry Criteria That Worked
1. **High buy ratio (>60%)** — Strong demand signal
2. **Positive 1h AND 6h momentum** — Confirms trend
3. **Established protocol** — Lower risk than new tokens
4. **High liquidity (>$1M)** — Better execution, less slippage

### Things to Watch
- 24h trend can be negative even when short-term is positive (recovery bounce)
- Volume concentration matters — high volume in recent hours is bullish
- Avoid memecoins unless very established (BONK, WIF tier)

---

## Mistakes & Corrections

*None yet — will document as they occur.*

---

## Best Practices Developed

1. **Start small** — First trades should be learning experiences
2. **Document everything** — Can't improve what you don't measure
3. **Established > New** — Prefer tokens with track record
4. **Check buy/sell ratio** — More buys than sells = demand
5. **Multiple timeframe confirmation** — 1h + 6h both green
