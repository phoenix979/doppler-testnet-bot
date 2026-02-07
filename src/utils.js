/**
 * Convert a BigInt string (WAD-scaled, 1e18) to a readable number
 */
export function fromWad(value) {
  if (!value) return 0;
  const str = String(value);
  if (str.length <= 18) {
    return Number(str) / 1e18;
  }
  // For very large numbers, use the integer part
  const intPart = str.slice(0, str.length - 18) || '0';
  const decPart = str.slice(str.length - 18, str.length - 16) || '00';
  return parseFloat(`${intPart}.${decPart}`);
}

/**
 * Format a number with commas and decimal places
 */
export function formatNumber(num, decimals = 2) {
  if (!num && num !== 0) return 'N/A';
  const n = typeof num === 'string' ? parseFloat(num) : num;
  if (isNaN(n)) return 'N/A';

  if (Math.abs(n) >= 1e12) {
    return `${(n / 1e12).toFixed(decimals)}T`;
  }
  if (Math.abs(n) >= 1e9) {
    return `${(n / 1e9).toFixed(decimals)}B`;
  }
  if (Math.abs(n) >= 1e6) {
    return `${(n / 1e6).toFixed(decimals)}M`;
  }
  if (Math.abs(n) >= 1e3) {
    return `${(n / 1e3).toFixed(decimals)}K`;
  }
  if (Math.abs(n) < 0.0001 && n !== 0) {
    return n.toExponential(2);
  }
  return n.toFixed(decimals);
}

/**
 * Format USD amount from WAD BigInt string
 */
export function formatUSD(wadValue) {
  const num = fromWad(wadValue);
  return `$${formatNumber(num)}`;
}

/**
 * Format a raw USD number
 */
export function formatUSDRaw(num) {
  return `$${formatNumber(num)}`;
}

/**
 * Shorten an Ethereum address or pool ID
 */
export function shortenAddress(address) {
  if (!address) return 'N/A';
  if (address.length > 42) {
    // Pool ID (bytes32)
    return `${address.slice(0, 10)}...${address.slice(-6)}`;
  }
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/**
 * Format a timestamp to readable date
 */
export function formatTimestamp(ts) {
  if (!ts) return 'N/A';
  const num = typeof ts === 'string' ? parseInt(ts, 10) : ts;
  const date = new Date(num * 1000);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });
}

/**
 * Escape markdown special characters for Telegram MarkdownV2
 */
export function escapeMarkdown(text) {
  if (!text) return '';
  return String(text).replace(/[_*[\]()~`>#+\-=|{}.!]/g, '\\$&');
}

/**
 * Build a progress bar for bonding curve graduation
 */
export function progressBar(percentage, length = 10) {
  if (percentage === null || percentage === undefined) return '[ - - - - - ]';
  const pct = Math.min(Math.max(percentage, 0), 100);
  const filled = Math.round((pct / 100) * length);
  const empty = length - filled;
  return `[${'█'.repeat(filled)}${'░'.repeat(empty)}] ${pct.toFixed(1)}%`;
}

/**
 * Format pool type for display
 */
export function formatPoolType(type) {
  const types = {
    'multicurve': '🌊 Multicurve',
    'static': '📊 Static (V3)',
    'dynamic': '⚡ Dynamic (V4)',
    'v2': '🔄 V2',
  };
  return types[type] || type || 'Unknown';
}

/**
 * Time ago string from timestamp
 */
export function timeAgo(ts) {
  if (!ts) return 'N/A';
  const num = typeof ts === 'string' ? parseInt(ts, 10) : ts;
  const now = Math.floor(Date.now() / 1000);
  const diff = now - num;

  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
