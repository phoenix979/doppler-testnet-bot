import 'dotenv/config';

export const config = {
  // Telegram
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramChatId: process.env.TELEGRAM_CHAT_ID || '',

  // Blockchain
  privateKey: process.env.PRIVATE_KEY || '',
  rpcUrl: process.env.RPC_URL || 'https://sepolia.base.org',

  // Doppler
  chainId: 84532, // Base Sepolia
  indexerUrl: process.env.INDEXER_URL || 'https://testnet-indexer.doppler.lol',
  graphqlUrl: process.env.GRAPHQL_URL || 'https://testnet-indexer.doppler.lol/graphql',

  // Monitoring
  pollIntervalSeconds: parseInt(process.env.POLL_INTERVAL_SECONDS || '60', 10),
  alertsEnabled: process.env.ALERTS_ENABLED !== 'false',
};

export function validateConfig() {
  const required = [
    ['TELEGRAM_BOT_TOKEN', config.telegramBotToken],
  ];

  const missing = required.filter(([, value]) => !value);
  if (missing.length > 0) {
    console.error(`Missing required env vars: ${missing.map(([name]) => name).join(', ')}`);
    process.exit(1);
  }

  if (config.privateKey && !config.privateKey.startsWith('0x')) {
    config.privateKey = `0x${config.privateKey}`;
  }
}
