import { getRecentPools } from './indexer.js';

// Track known pool addresses to detect new ones
const knownPools = new Set();
let isFirstRun = true;

/**
 * Initialize monitor by loading existing pools
 */
export async function initMonitor() {
  try {
    const pools = await getRecentPools(50);
    pools.forEach((p) => knownPools.add(p.address));
    console.log(`Monitor initialized with ${knownPools.size} existing pools`);
    isFirstRun = false;
  } catch (err) {
    console.error('Error initializing monitor:', err.message);
    isFirstRun = false;
  }
}

/**
 * Check for new pools since last check
 * Returns array of new pool objects
 */
export async function checkNewLaunches() {
  try {
    const pools = await getRecentPools(20);
    const newPools = [];

    for (const pool of pools) {
      if (!knownPools.has(pool.address)) {
        knownPools.add(pool.address);
        if (!isFirstRun) {
          newPools.push(pool);
        }
      }
    }

    return newPools;
  } catch (err) {
    console.error('Error checking new launches:', err.message);
    return [];
  }
}

/**
 * Get monitor stats
 */
export function getMonitorStats() {
  return {
    trackedPools: knownPools.size,
    isRunning: !isFirstRun,
  };
}
