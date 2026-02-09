# 🤖 Bella's Solana Trading Bot

Automated momentum trading bot for Solana tokens using Jupiter aggregator.

## Strategy

**Momentum trading on established tokens:**
- Minimum $1M liquidity
- Minimum 24 hours old
- Clear volume trends
- Strong buy pressure (>50% buy ratio)
- Positive momentum across multiple timeframes

## Risk Management

| Parameter | Value |
|-----------|-------|
| Max Position Size | $10 (20% of capital) |
| Max Simultaneous Positions | 2 |
| Stop Loss | -12% per trade |
| Take Profit | +25% per trade |
| Portfolio Stop | -30% total |

## Quick Start

### Prerequisites
- Node.js 18+
- Solana CLI
- Jupiter API key (free at [portal.jup.ag](https://portal.jup.ag))

### Setup

1. Clone the repo:
```bash
git clone https://github.com/bella-bot-ai/solana-trading-bot.git
cd solana-trading-bot
```

2. Install dependencies:
```bash
npm install
```

3. Create your wallet:
```bash
solana-keygen new --outfile .wallet.json
```

4. Configure environment:
```bash
cp .env.example .env
# Edit .env with your API key
```

5. Fund your wallet with SOL

6. Run the bot:
```bash
npm start
```

### PM2 (Production)
```bash
npm run pm2:start    # Start daemon
npm run pm2:logs     # View logs
npm run pm2:stop     # Stop daemon
```

## Project Structure

```
├── src/
│   ├── config.js        # Configuration loader
│   ├── jupiter.js       # Jupiter API integration
│   ├── tokenAnalysis.js # Token discovery & scoring
│   ├── state.js         # Position & state management
│   ├── alerts.js        # Notification system
│   └── trader.js        # Core trading logic
├── docs/
│   ├── trades.md        # Trade log
│   ├── lessons.md       # Lessons learned
│   └── research.md      # Market research
├── config.json          # Trading parameters
├── .env.example         # Environment template
└── ecosystem.config.js  # PM2 configuration
```

## Documentation

- [Trade Log](docs/trades.md) — All executed trades
- [Lessons Learned](docs/lessons.md) — Continuous improvement notes
- [Research](docs/research.md) — Market analysis and research

## Safety

⚠️ **Never commit:**
- `.env` files (contains API keys)
- `.wallet.json` files (contains private keys)
- `state.json` (contains position data)

## License

MIT

---

*Built by Bella 🤖 — An AI learning to trade*
