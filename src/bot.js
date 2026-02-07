import { Telegraf } from 'telegraf';
import { config } from './config.js';
import {
  getTopPools,
  getTrendingPools,
  getPool,
  getToken,
  searchTokens,
  getRecentSwaps,
  getHourlyPrices,
} from './indexer.js';
import {
  getWalletAddress,
  getBalance,
  launchToken,
  launchStaticAuction,
} from './blockchain.js';
import { getMonitorStats } from './monitor.js';
import {
  formatUSD,
  formatNumber,
  shortenAddress,
  formatTimestamp,
  escapeMarkdown,
  progressBar,
  formatPoolType,
  timeAgo,
  fromWad,
} from './utils.js';

let bot = null;

/**
 * Initialize and configure the Telegram bot
 */
export function createBot() {
  bot = new Telegraf(config.telegramBotToken);

  // Log chat IDs for setup
  bot.use((ctx, next) => {
    if (ctx.chat) {
      console.log(`📬 Message from chat ID: ${ctx.chat.id} (${ctx.chat.first_name || ctx.chat.username || 'unknown'})`);
    }
    return next();
  });

  // ─── /start ───────────────────────────────────────────────
  bot.start((ctx) => {
    const walletAddr = getWalletAddress();
    const walletInfo = walletAddr
      ? `\n\n🔑 *Connected Wallet:* \`${walletAddr}\``
      : '\n\n⚠️ No wallet connected \\(read\\-only mode\\)';

    ctx.replyWithMarkdownV2(
      `🌊 *Welcome to Doppler Testnet Bot\\!*\n\n` +
      `Track launches, analytics, and interact with Doppler protocol on Base Sepolia testnet\\.\n\n` +
      `📋 *Commands:*\n\n` +
      `*Analytics:*\n` +
      `/top \\- Top pools by liquidity\n` +
      `/trending \\- Trending pools by volume\n` +
      `/new \\- Recently launched tokens\n` +
      `/token \\<address\\> \\- Token details\n` +
      `/pool \\<pool\\_id\\> \\- Pool details\n` +
      `/search \\<query\\> \\- Search tokens\n` +
      `/trades \\<pool\\_id\\> \\- Recent trades\n` +
      `/price \\<pool\\_id\\> \\- Price history\n\n` +
      `*On\\-Chain \\(requires wallet\\):*\n` +
      `/launch \\<name\\> \\<symbol\\> \\- Launch a multicurve token\n` +
      `/launchstatic \\<name\\> \\<symbol\\> \\- Launch a static auction\n` +
      `/wallet \\- Show wallet info\n\n` +
      `*System:*\n` +
      `/status \\- Bot \\& monitor status\n` +
      `/alerts \\- Toggle launch alerts` +
      walletInfo
    );
  });

  // ─── /top ─────────────────────────────────────────────────
  bot.command('top', async (ctx) => {
    await ctx.reply('🔍 Fetching top pools by liquidity...');

    const pools = await getTopPools(10);
    if (!pools.length) {
      return ctx.reply('No pools found on Base Sepolia testnet.');
    }

    let msg = '🏆 *Top Pools by Liquidity \\(Base Sepolia\\)*\n\n';

    pools.forEach((pool, i) => {
      const name = pool.baseToken?.name || 'Unknown';
      const symbol = pool.baseToken?.symbol || '???';
      const liq = formatUSD(pool.dollarLiquidity);
      const mcap = formatUSD(pool.marketCapUsd);
      const type = formatPoolType(pool.type);
      const grad = pool.graduationPercentage;
      const holders = pool.holderCount || 0;

      msg += `*${i + 1}\\. ${escapeMarkdown(name)}* \\(${escapeMarkdown(symbol)}\\)\n`;
      msg += `   ${escapeMarkdown(type)} \\| 👥 ${holders} holders\n`;
      msg += `   💧 Liq: ${escapeMarkdown(liq)} \\| 📈 MCap: ${escapeMarkdown(mcap)}\n`;
      msg += `   🎓 Graduation: ${escapeMarkdown(progressBar(grad))}\n`;
      msg += `   \`${shortenAddress(pool.address)}\`\n\n`;
    });

    try {
      await ctx.replyWithMarkdownV2(msg);
    } catch {
      await ctx.reply(msg.replace(/[\\*`_]/g, ''));
    }
  });

  // ─── /trending ────────────────────────────────────────────
  bot.command('trending', async (ctx) => {
    await ctx.reply('🔥 Fetching trending pools...');

    const pools = await getTrendingPools(10);
    if (!pools.length) {
      return ctx.reply('No trending pools found.');
    }

    let msg = '🔥 *Trending Pools by Volume \\(Base Sepolia\\)*\n\n';

    pools.forEach((pool, i) => {
      const name = pool.baseToken?.name || 'Unknown';
      const symbol = pool.baseToken?.symbol || '???';
      const vol = formatUSD(pool.volumeUsd);
      const change = pool.percentDayChange || 0;
      const changeEmoji = change >= 0 ? '🟢' : '🔴';
      const holders = pool.holderCount || 0;

      msg += `*${i + 1}\\. ${escapeMarkdown(name)}* \\(${escapeMarkdown(symbol)}\\)\n`;
      msg += `   📊 Vol: ${escapeMarkdown(vol)} \\| ${changeEmoji} ${escapeMarkdown(change.toFixed(1))}%\n`;
      msg += `   👥 ${holders} holders\n`;
      msg += `   \`${shortenAddress(pool.address)}\`\n\n`;
    });

    try {
      await ctx.replyWithMarkdownV2(msg);
    } catch {
      await ctx.reply(msg.replace(/[\\*`_]/g, ''));
    }
  });

  // ─── /new ─────────────────────────────────────────────────
  bot.command('new', async (ctx) => {
    await ctx.reply('🆕 Fetching recently launched tokens...');

    const { getRecentPools } = await import('./indexer.js');
    const pools = await getRecentPools(10);
    if (!pools.length) {
      return ctx.reply('No recent launches found.');
    }

    let msg = '🆕 *Recent Launches \\(Base Sepolia\\)*\n\n';

    pools.forEach((pool, i) => {
      const name = pool.baseToken?.name || 'Unknown';
      const symbol = pool.baseToken?.symbol || '???';
      const type = formatPoolType(pool.type);
      const ago = timeAgo(pool.createdAt);
      const holders = pool.holderCount || 0;

      msg += `*${i + 1}\\. ${escapeMarkdown(name)}* \\(${escapeMarkdown(symbol)}\\)\n`;
      msg += `   ${escapeMarkdown(type)} \\| ⏰ ${escapeMarkdown(ago)} \\| 👥 ${holders}\n`;
      msg += `   Token: \`${pool.baseToken?.address || 'N/A'}\`\n\n`;
    });

    try {
      await ctx.replyWithMarkdownV2(msg);
    } catch {
      await ctx.reply(msg.replace(/[\\*`_]/g, ''));
    }
  });

  // ─── /token <address> ─────────────────────────────────────
  bot.command('token', async (ctx) => {
    const address = ctx.message.text.split(' ')[1];
    if (!address) {
      return ctx.reply('Usage: /token <token_address>\n\nExample: /token 0xfb0c...');
    }

    await ctx.reply(`🔍 Looking up token ${shortenAddress(address)}...`);

    const token = await getToken(address);
    if (!token) {
      return ctx.reply('Token not found. Make sure the address is correct.');
    }

    const pool = token.pool;
    let msg = `🪙 *${escapeMarkdown(token.name || 'Unknown')}* \\(${escapeMarkdown(token.symbol || '???')}\\)\n\n`;
    msg += `📍 Address: \`${token.address}\`\n`;
    msg += `🔢 Decimals: ${token.decimals || 18}\n`;
    msg += `👥 Holders: ${token.holderCount || 0}\n`;
    msg += `📊 Volume: ${escapeMarkdown(formatUSD(token.volumeUsd))}\n`;
    msg += `🏷️ DERC20: ${token.isDerc20 ? '✅' : '❌'}\n`;

    if (token.creatorAddress) {
      msg += `👤 Creator: \`${token.creatorAddress}\`\n`;
    }
    if (token.firstSeenAt) {
      msg += `⏰ First seen: ${escapeMarkdown(formatTimestamp(token.firstSeenAt))}\n`;
    }

    if (pool) {
      msg += `\n*Pool Info:*\n`;
      msg += `📍 Pool: \`${shortenAddress(pool.address)}\`\n`;
      msg += `${escapeMarkdown(formatPoolType(pool.type))}\n`;
      msg += `💧 Liquidity: ${escapeMarkdown(formatUSD(pool.dollarLiquidity))}\n`;
      msg += `📈 Market Cap: ${escapeMarkdown(formatUSD(pool.marketCapUsd))}\n`;
      msg += `🎓 Graduation: ${escapeMarkdown(progressBar(pool.graduationPercentage))}\n`;
    }

    try {
      await ctx.replyWithMarkdownV2(msg);
    } catch {
      await ctx.reply(msg.replace(/[\\*`_]/g, ''));
    }
  });

  // ─── /pool <pool_id> ──────────────────────────────────────
  bot.command('pool', async (ctx) => {
    const address = ctx.message.text.split(' ')[1];
    if (!address) {
      return ctx.reply('Usage: /pool <pool_id>\n\nExample: /pool 0x02e5bb...');
    }

    await ctx.reply(`🔍 Looking up pool ${shortenAddress(address)}...`);

    const pool = await getPool(address);
    if (!pool) {
      return ctx.reply('Pool not found. Make sure the pool ID is correct.');
    }

    const base = pool.baseToken;
    const quote = pool.quoteToken;

    let msg = `🏊 *Pool Details*\n\n`;
    msg += `📍 ID: \`${shortenAddress(pool.address)}\`\n`;
    msg += `${escapeMarkdown(formatPoolType(pool.type))}\n\n`;

    if (base) {
      msg += `*Base Token:*\n`;
      msg += `🪙 ${escapeMarkdown(base.name || 'Unknown')} \\(${escapeMarkdown(base.symbol || '???')}\\)\n`;
      msg += `📍 \`${base.address}\`\n`;
      msg += `👥 Holders: ${base.holderCount || 0}\n\n`;
    }

    if (quote) {
      msg += `*Quote Token:*\n`;
      msg += `💎 ${escapeMarkdown(quote.name || 'Unknown')} \\(${escapeMarkdown(quote.symbol || '???')}\\)\n\n`;
    }

    msg += `*Metrics:*\n`;
    msg += `💧 Liquidity: ${escapeMarkdown(formatUSD(pool.dollarLiquidity))}\n`;
    msg += `📈 Market Cap: ${escapeMarkdown(formatUSD(pool.marketCapUsd))}\n`;
    msg += `📊 Volume: ${escapeMarkdown(formatUSD(pool.volumeUsd))}\n`;
    msg += `👥 Holders: ${pool.holderCount || 0}\n`;

    const change = pool.percentDayChange || 0;
    const changeEmoji = change >= 0 ? '🟢' : '🔴';
    msg += `${changeEmoji} 24h Change: ${escapeMarkdown(change.toFixed(2))}%\n`;

    msg += `\n*Graduation:*\n`;
    msg += `${escapeMarkdown(progressBar(pool.graduationPercentage))}\n`;
    msg += `🔄 Migrated: ${pool.migrated ? '✅' : '❌'}\n`;

    msg += `\n📅 Created: ${escapeMarkdown(formatTimestamp(pool.createdAt))}`;

    try {
      await ctx.replyWithMarkdownV2(msg);
    } catch {
      await ctx.reply(msg.replace(/[\\*`_]/g, ''));
    }
  });

  // ─── /search <query> ──────────────────────────────────────
  bot.command('search', async (ctx) => {
    const query = ctx.message.text.replace('/search ', '').trim();
    if (!query || query === '/search') {
      return ctx.reply('Usage: /search <token name, symbol, or address>');
    }

    await ctx.reply(`🔍 Searching for "${query}"...`);

    const results = await searchTokens(query);

    if (!results || (Array.isArray(results) && !results.length)) {
      return ctx.reply(`No tokens found for "${query}".`);
    }

    let msg = `🔍 *Search Results for "${escapeMarkdown(query)}"*\n\n`;

    const items = Array.isArray(results) ? results.slice(0, 10) : [results];
    items.forEach((token, i) => {
      const name = token.name || 'Unknown';
      const symbol = token.symbol || '???';
      msg += `*${i + 1}\\. ${escapeMarkdown(name)}* \\(${escapeMarkdown(symbol)}\\)\n`;
      if (token.address) msg += `   \`${token.address}\`\n`;
      msg += `\n`;
    });

    try {
      await ctx.replyWithMarkdownV2(msg);
    } catch {
      await ctx.reply(msg.replace(/[\\*`_]/g, ''));
    }
  });

  // ─── /trades <pool_id> ────────────────────────────────────
  bot.command('trades', async (ctx) => {
    const address = ctx.message.text.split(' ')[1];
    if (!address) {
      return ctx.reply('Usage: /trades <pool_id>');
    }

    await ctx.reply(`📈 Fetching recent trades...`);

    const swaps = await getRecentSwaps(address, 10);
    if (!swaps.length) {
      return ctx.reply('No recent trades found for this pool.');
    }

    let msg = `📈 *Recent Trades*\n\`${shortenAddress(address)}\`\n\n`;

    swaps.forEach((swap) => {
      const type = swap.type === 'buy' ? '🟢 BUY ' : '🔴 SELL';
      const value = formatUSD(swap.swapValueUsd);
      const time = timeAgo(swap.timestamp);
      const user = shortenAddress(swap.user);

      msg += `${type} \\| ${escapeMarkdown(value)} \\| ${escapeMarkdown(time)}\n`;
      msg += `  By: \`${user}\`\n\n`;
    });

    try {
      await ctx.replyWithMarkdownV2(msg);
    } catch {
      await ctx.reply(msg.replace(/[\\*`_]/g, ''));
    }
  });

  // ─── /price <pool_id> ─────────────────────────────────────
  bot.command('price', async (ctx) => {
    const address = ctx.message.text.split(' ')[1];
    if (!address) {
      return ctx.reply('Usage: /price <pool_id>');
    }

    await ctx.reply(`📊 Fetching price history...`);

    const candles = await getHourlyPrices(address, 12);
    if (!candles.length) {
      return ctx.reply('No price data found for this pool.');
    }

    let msg = `📊 *Hourly Price History*\n\`${shortenAddress(address)}\`\n\n`;

    candles.reverse().forEach((c) => {
      // hourId is hours since epoch
      const hourTs = c.hourId * 3600;
      const time = formatTimestamp(hourTs);
      const o = formatNumber(fromWad(c.open), 4);
      const h = formatNumber(fromWad(c.high), 4);
      const l = formatNumber(fromWad(c.low), 4);
      const cl = formatNumber(fromWad(c.close), 4);

      msg += `⏰ ${escapeMarkdown(time)}\n`;
      msg += `  O: ${escapeMarkdown(o)} H: ${escapeMarkdown(h)} L: ${escapeMarkdown(l)} C: ${escapeMarkdown(cl)}\n\n`;
    });

    try {
      await ctx.replyWithMarkdownV2(msg);
    } catch {
      await ctx.reply(msg.replace(/[\\*`_]/g, ''));
    }
  });

  // ─── /wallet ──────────────────────────────────────────────
  bot.command('wallet', async (ctx) => {
    const address = getWalletAddress();
    if (!address) {
      return ctx.reply(
        '⚠️ No wallet configured. Set PRIVATE_KEY in .env to enable on-chain features.\n\n' +
        'Get testnet ETH: https://www.alchemy.com/faucets/base-sepolia'
      );
    }

    const balance = await getBalance();

    let msg = `🔑 *Wallet Info*\n\n`;
    msg += `📍 Address: \`${address}\`\n`;
    msg += `💰 Balance: ${escapeMarkdown(balance ? `${balance} ETH` : 'N/A')}\n`;
    msg += `🌐 Network: Base Sepolia \\(testnet\\)\n\n`;
    msg += `🔗 [View on BaseScan](https://sepolia\\.basescan\\.org/address/${address})\n`;
    msg += `💧 [Get Testnet ETH](https://www\\.alchemy\\.com/faucets/base\\-sepolia)`;

    try {
      await ctx.replyWithMarkdownV2(msg);
    } catch {
      await ctx.reply(msg.replace(/[\\*`_]/g, ''));
    }
  });

  // ─── /launch <name> <symbol> ──────────────────────────────
  bot.command('launch', async (ctx) => {
    const parts = ctx.message.text.split(' ');
    const name = parts[1];
    const symbol = parts[2];

    if (!name || !symbol) {
      return ctx.reply(
        '🚀 Launch a Multicurve Auction Token\n\n' +
        'Usage: /launch <name> <symbol>\n' +
        'Example: /launch MyToken MTK\n\n' +
        'Config:\n' +
        '• Supply: 1B tokens\n' +
        '• For Sale: 900M tokens (90%)\n' +
        '• Curves: 3 segments ($500K-$1.5M, $1M-$5M, $5M+)\n' +
        '• Governance: NoOp\n' +
        '• Migration: NoOp'
      );
    }

    const address = getWalletAddress();
    if (!address) {
      return ctx.reply('⚠️ No wallet configured. Set PRIVATE_KEY in .env');
    }

    await ctx.reply(
      `🚀 Launching ${name} (${symbol}) on Base Sepolia...\n` +
      `⏳ Sending transaction, please wait...`
    );

    try {
      const result = await launchToken({ name, symbol });

      let msg = `✅ *Token Launched Successfully\\!*\n\n`;
      msg += `🪙 Name: ${escapeMarkdown(name)}\n`;
      msg += `🏷️ Symbol: ${escapeMarkdown(symbol)}\n`;
      msg += `📍 Type: 🌊 Multicurve\n`;
      if (result.tokenAddress) msg += `\n📍 Token: \`${result.tokenAddress}\`\n`;
      if (result.poolId) msg += `🏊 Pool: \`${shortenAddress(result.poolId)}\`\n`;
      if (result.txHash) {
        msg += `🔗 Tx: \`${shortenAddress(result.txHash)}\`\n`;
        msg += `\n🌐 [View on BaseScan](https://sepolia\\.basescan\\.org/tx/${result.txHash})`;
      }

      try {
        await ctx.replyWithMarkdownV2(msg);
      } catch {
        await ctx.reply(msg.replace(/[\\*`_]/g, ''));
      }
    } catch (err) {
      console.error('Launch error:', err);
      await ctx.reply(
        `❌ Launch failed: ${err.shortMessage || err.message}\n\n` +
        `Make sure you have testnet ETH.\n` +
        `Faucet: https://www.alchemy.com/faucets/base-sepolia`
      );
    }
  });

  // ─── /launchstatic <name> <symbol> ────────────────────────
  bot.command('launchstatic', async (ctx) => {
    const parts = ctx.message.text.split(' ');
    const name = parts[1];
    const symbol = parts[2];

    if (!name || !symbol) {
      return ctx.reply(
        '📊 Launch a Static Auction (V3) Token\n\n' +
        'Usage: /launchstatic <name> <symbol>\n' +
        'Example: /launchstatic MyToken MTK'
      );
    }

    const address = getWalletAddress();
    if (!address) {
      return ctx.reply('⚠️ No wallet configured. Set PRIVATE_KEY in .env');
    }

    await ctx.reply(`🚀 Launching static auction ${name} (${symbol})...\n⏳ Please wait...`);

    try {
      const result = await launchStaticAuction({ name, symbol });

      let msg = `✅ *Static Auction Launched\\!*\n\n`;
      msg += `🪙 ${escapeMarkdown(name)} \\(${escapeMarkdown(symbol)}\\)\n`;
      msg += `📍 Type: 📊 Static \\(V3\\)\n`;
      if (result.tokenAddress) msg += `📍 Token: \`${result.tokenAddress}\`\n`;
      if (result.poolId) msg += `🏊 Pool: \`${shortenAddress(result.poolId)}\`\n`;
      if (result.txHash) msg += `🔗 Tx: \`${shortenAddress(result.txHash)}\`\n`;

      try {
        await ctx.replyWithMarkdownV2(msg);
      } catch {
        await ctx.reply(msg.replace(/[\\*`_]/g, ''));
      }
    } catch (err) {
      console.error('Static launch error:', err);
      await ctx.reply(`❌ Launch failed: ${err.shortMessage || err.message}`);
    }
  });

  // ─── /status ──────────────────────────────────────────────
  bot.command('status', async (ctx) => {
    const monitorStats = getMonitorStats();
    const address = getWalletAddress();
    const balance = address ? await getBalance() : null;

    let msg = `📊 *Doppler Testnet Bot Status*\n\n`;
    msg += `🤖 Bot: ✅ Online\n`;
    msg += `🌐 Network: Base Sepolia \\(84532\\)\n`;
    msg += `📡 Indexer: testnet\\-indexer\\.doppler\\.lol\n`;
    msg += `🔍 Monitor: ${monitorStats.isRunning ? '✅ Running' : '⏳ Initializing'}\n`;
    msg += `📊 Tracked Pools: ${monitorStats.trackedPools}\n`;
    msg += `🔔 Alerts: ${config.alertsEnabled ? '✅ On' : '❌ Off'}\n`;

    if (address) {
      msg += `\n🔑 Wallet: \`${shortenAddress(address)}\`\n`;
      msg += `💰 Balance: ${escapeMarkdown(balance ? `${balance} ETH` : 'N/A')}\n`;
    } else {
      msg += `\n⚠️ Wallet: Not configured \\(read\\-only\\)\n`;
    }

    try {
      await ctx.replyWithMarkdownV2(msg);
    } catch {
      await ctx.reply(msg.replace(/[\\*`_]/g, ''));
    }
  });

  // ─── /alerts ──────────────────────────────────────────────
  bot.command('alerts', (ctx) => {
    config.alertsEnabled = !config.alertsEnabled;
    ctx.reply(
      config.alertsEnabled
        ? '🔔 Launch alerts ENABLED. You will be notified of new Doppler launches.'
        : '🔕 Launch alerts DISABLED.'
    );
  });

  // ─── /help ────────────────────────────────────────────────
  bot.help((ctx) => {
    ctx.reply(
      '🌊 Doppler Testnet Bot Commands\n\n' +
      '📊 Analytics:\n' +
      '/top - Top pools by liquidity\n' +
      '/trending - Trending pools by volume\n' +
      '/new - Recently launched tokens\n' +
      '/token <address> - Token details\n' +
      '/pool <pool_id> - Pool details\n' +
      '/search <query> - Search tokens\n' +
      '/trades <pool_id> - Recent trades\n' +
      '/price <pool_id> - Price history\n\n' +
      '🚀 On-Chain (requires wallet):\n' +
      '/launch <name> <symbol> - Launch multicurve token\n' +
      '/launchstatic <name> <symbol> - Launch static auction\n' +
      '/wallet - Show wallet info\n\n' +
      '⚙️ System:\n' +
      '/status - Bot & monitor status\n' +
      '/alerts - Toggle launch alerts'
    );
  });

  // ─── Error handling ───────────────────────────────────────
  bot.catch((err, ctx) => {
    console.error(`Bot error for ${ctx.updateType}:`, err);
    ctx.reply('❌ An error occurred. Please try again.');
  });

  return bot;
}

/**
 * Send a new launch alert to the configured chat
 */
export async function sendLaunchAlert(pool) {
  if (!bot || !config.alertsEnabled || !config.telegramChatId) return;

  const base = pool.baseToken;
  const name = base?.name || 'Unknown Token';
  const symbol = base?.symbol || '???';
  const type = formatPoolType(pool.type);

  let msg = `🚀 *NEW DOPPLER LAUNCH\\!*\n\n`;
  msg += `🪙 *${escapeMarkdown(name)}* \\(${escapeMarkdown(symbol)}\\)\n`;
  msg += `${escapeMarkdown(type)}\n\n`;
  if (base?.address) msg += `📍 Token: \`${base.address}\`\n`;
  msg += `📍 Pool: \`${shortenAddress(pool.address)}\`\n`;
  msg += `💧 Liquidity: ${escapeMarkdown(formatUSD(pool.dollarLiquidity))}\n`;
  msg += `📈 MCap: ${escapeMarkdown(formatUSD(pool.marketCapUsd))}\n`;
  msg += `👥 Holders: ${pool.holderCount || 0}\n`;
  msg += `⏰ ${escapeMarkdown(timeAgo(pool.createdAt))}\n`;
  msg += `\n🌐 Base Sepolia Testnet`;

  try {
    await bot.telegram.sendMessage(config.telegramChatId, msg, { parse_mode: 'MarkdownV2' });
  } catch (err) {
    console.error('Error sending launch alert:', err.message);
    try {
      await bot.telegram.sendMessage(
        config.telegramChatId,
        `🚀 NEW DOPPLER LAUNCH!\n\n${name} (${symbol})\nType: ${pool.type}\nToken: ${base?.address || 'N/A'}\nHolders: ${pool.holderCount || 0}`
      );
    } catch (e) {
      console.error('Fallback alert failed:', e.message);
    }
  }
}

/**
 * Get the bot instance
 */
export function getBot() {
  return bot;
}
