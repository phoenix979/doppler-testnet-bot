# 🌊 Doppler Testnet Telegram Bot

A Telegram bot for tracking launches, analytics, and deploying tokens on the [Doppler protocol](https://doppler.lol) (Base Sepolia testnet).

Built with the official [Doppler SDK](https://github.com/whetstoneresearch/doppler-sdk) + [Indexer GraphQL API](https://docs.doppler.lol/indexer/overview).

## Features

### 📊 Analytics (Real-time from Doppler Indexer)
- `/top` — Top pools by liquidity
- `/trending` — Trending pools by volume  
- `/new` — Recently launched tokens
- `/token <address>` — Detailed token info (holders, volume, market cap, graduation %)
- `/pool <pool_id>` — Pool details with bonding curve progress
- `/search <query>` — Search tokens by name/symbol/address
- `/trades <pool_id>` — Recent swap history
- `/price <pool_id>` — Hourly OHLC price data

### 🚀 On-Chain Token Launching (via Doppler SDK)
- `/launch <name> <symbol>` — Deploy a Multicurve Auction token
- `/launchstatic <name> <symbol>` — Deploy a Static Auction (V3) token
- `/wallet` — View connected wallet balance

### 🔔 Monitoring & Alerts
- Auto-detects new Doppler launches on Base Sepolia
- Sends Telegram alerts when new tokens are created
- `/alerts` — Toggle launch notifications
- `/status` — Bot & monitor status

## Tech Stack

- **[Doppler SDK](https://www.npmjs.com/package/@whetstone-research/doppler-sdk)** — Token launching (Multicurve & Static auctions)
- **[Doppler Indexer](https://testnet-indexer.doppler.lol/graphql)** — GraphQL API for pool/token/swap data
- **[Telegraf](https://telegraf.js.org/)** — Telegram Bot framework
- **[viem](https://viem.sh/)** — Ethereum interactions
- **Base Sepolia** — Testnet (Chain ID: 84532)

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp env.example .env
```

Edit `.env` with your values:
- `TELEGRAM_BOT_TOKEN` — From [@BotFather](https://t.me/BotFather)
- `TELEGRAM_CHAT_ID` — Your Telegram chat ID (for alerts)
- `PRIVATE_KEY` — Base Sepolia testnet wallet key (optional, for launching tokens)

### 3. Get testnet ETH
Get free Base Sepolia ETH from [Coinbase Faucet](https://portal.cdp.coinbase.com/products/faucet) or [Chainlink Faucet](https://faucets.chain.link/base-sepolia).

### 4. Run
```bash
npm start
```

## Architecture

```
src/
├── index.js        # Entry point, orchestrates all modules
├── bot.js          # Telegram bot commands & handlers
├── blockchain.js   # Doppler SDK integration, token launching
├── indexer.js      # GraphQL client for Doppler Indexer
├── monitor.js      # New launch detection & polling
├── config.js       # Environment configuration
└── utils.js        # Formatting helpers
```

## How It Works

1. **Indexer Service** queries the Doppler testnet indexer (`testnet-indexer.doppler.lol/graphql`) for real-time pool, token, and swap data
2. **Blockchain Service** uses the Doppler SDK to build and execute token launch transactions (Multicurve & Static auctions) on Base Sepolia
3. **Monitor Service** polls for new pool creations and sends Telegram alerts
4. **Bot Service** exposes all functionality through Telegram commands

## Links

- [Doppler Protocol](https://doppler.lol)
- [Doppler Docs](https://docs.doppler.lol)
- [Doppler SDK](https://github.com/whetstoneresearch/doppler-sdk)
- [Doppler Indexer API](https://docs.doppler.lol/indexer/api-usage)

## License

MIT
