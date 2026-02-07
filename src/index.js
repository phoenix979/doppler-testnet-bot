import { config, validateConfig } from './config.js';
import { createBot, sendLaunchAlert } from './bot.js';
import { initBlockchain } from './blockchain.js';
import { initMonitor, checkNewLaunches } from './monitor.js';

console.log(`
╔══════════════════════════════════════════════╗
║     🌊 Doppler Testnet Telegram Bot 🌊       ║
║     Base Sepolia · Tracker & Launcher         ║
╚══════════════════════════════════════════════╝
`);

// Validate configuration
validateConfig();

// Initialize blockchain clients
console.log('🔗 Initializing blockchain connection...');
initBlockchain();

// Create and launch the bot
console.log('🤖 Starting Telegram bot...');
const bot = createBot();

// Launch bot
bot.launch()
  .then(() => {
    console.log('✅ Telegram bot is running!');
    console.log(`📡 Indexer: ${config.indexerUrl}`);
    console.log(`🌐 Chain: Base Sepolia (${config.chainId})`);
  })
  .catch((err) => {
    console.error('❌ Failed to start bot:', err.message);
    process.exit(1);
  });

// Initialize launch monitor
console.log('🔍 Initializing launch monitor...');
initMonitor().then(() => {
  console.log('✅ Launch monitor active');

  // Start polling for new launches
  if (config.alertsEnabled) {
    const intervalMs = config.pollIntervalSeconds * 1000;
    console.log(`🔔 Alert polling every ${config.pollIntervalSeconds}s`);

    setInterval(async () => {
      try {
        const newLaunches = await checkNewLaunches();
        for (const pool of newLaunches) {
          console.log(`🚀 New launch detected: ${pool.token?.name || pool.address}`);
          await sendLaunchAlert(pool);
        }
      } catch (err) {
        console.error('Monitor poll error:', err.message);
      }
    }, intervalMs);
  }
});

// Graceful shutdown
const shutdown = (signal) => {
  console.log(`\n${signal} received. Shutting down...`);
  bot.stop(signal);
  process.exit(0);
};

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
