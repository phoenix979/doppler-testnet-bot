import { GraphQLClient, gql } from 'graphql-request';
import { config } from './config.js';

const client = new GraphQLClient(config.graphqlUrl);

// ─── Pool Queries ───────────────────────────────────────────

/**
 * Fetch top pools sorted by liquidity
 */
export async function getTopPools(limit = 10) {
  const query = gql`
    query TopPools($chainId: Int!, $limit: Int!) {
      pools(
        where: { chainId: $chainId }
        orderBy: "dollarLiquidity"
        orderDirection: "desc"
        limit: $limit
      ) {
        items {
          address
          dollarLiquidity
          volumeUsd
          price
          marketCapUsd
          percentDayChange
          holderCount
          graduationPercentage
          type
          createdAt
          baseToken {
            address
            name
            symbol
            holderCount
            image
          }
        }
      }
    }
  `;

  try {
    const data = await client.request(query, { chainId: config.chainId, limit });
    return data.pools?.items || [];
  } catch (err) {
    console.error('Error fetching top pools:', err.message);
    return [];
  }
}

/**
 * Fetch pools sorted by volume (trending)
 */
export async function getTrendingPools(limit = 10) {
  const query = gql`
    query TrendingPools($chainId: Int!, $limit: Int!) {
      pools(
        where: { chainId: $chainId }
        orderBy: "volumeUsd"
        orderDirection: "desc"
        limit: $limit
      ) {
        items {
          address
          dollarLiquidity
          volumeUsd
          price
          marketCapUsd
          percentDayChange
          holderCount
          graduationPercentage
          type
          createdAt
          baseToken {
            address
            name
            symbol
            holderCount
          }
        }
      }
    }
  `;

  try {
    const data = await client.request(query, { chainId: config.chainId, limit });
    return data.pools?.items || [];
  } catch (err) {
    console.error('Error fetching trending pools:', err.message);
    return [];
  }
}

/**
 * Fetch recently created pools
 */
export async function getRecentPools(limit = 20) {
  const query = gql`
    query RecentPools($chainId: Int!, $limit: Int!) {
      pools(
        where: { chainId: $chainId }
        orderBy: "createdAt"
        orderDirection: "desc"
        limit: $limit
      ) {
        items {
          address
          dollarLiquidity
          volumeUsd
          price
          marketCapUsd
          holderCount
          graduationPercentage
          type
          createdAt
          baseToken {
            address
            name
            symbol
            image
          }
        }
      }
    }
  `;

  try {
    const data = await client.request(query, { chainId: config.chainId, limit });
    return data.pools?.items || [];
  } catch (err) {
    console.error('Error fetching recent pools:', err.message);
    return [];
  }
}

/**
 * Fetch a specific pool by address/id
 */
export async function getPool(poolAddress) {
  const query = gql`
    query PoolDetail($address: String!) {
      pool(address: $address) {
        address
        dollarLiquidity
        volumeUsd
        price
        marketCapUsd
        percentDayChange
        holderCount
        graduationPercentage
        graduationBalance
        totalProceeds
        totalTokensSold
        type
        createdAt
        migrated
        baseToken {
          address
          name
          symbol
          decimals
          image
          holderCount
          totalSupply
          volumeUsd
        }
        quoteToken {
          address
          name
          symbol
        }
      }
    }
  `;

  try {
    const data = await client.request(query, { address: poolAddress.toLowerCase() });
    return data.pool;
  } catch (err) {
    console.error('Error fetching pool:', err.message);
    return null;
  }
}

// ─── Token Queries ──────────────────────────────────────────

/**
 * Fetch token details by address
 */
export async function getToken(tokenAddress) {
  const query = gql`
    query TokenDetail($address: String!, $chainId: Float!) {
      token(address: $address, chainId: $chainId) {
        address
        name
        symbol
        decimals
        image
        totalSupply
        volumeUsd
        holderCount
        isDerc20
        creatorAddress
        firstSeenAt
        pool {
          address
          price
          dollarLiquidity
          volumeUsd
          marketCapUsd
          graduationPercentage
          type
        }
      }
    }
  `;

  try {
    const data = await client.request(query, {
      address: tokenAddress.toLowerCase(),
      chainId: config.chainId,
    });
    return data.token;
  } catch (err) {
    console.error('Error fetching token:', err.message);
    return null;
  }
}

/**
 * Search tokens by name, symbol, or address
 * Tries REST search first, falls back to GraphQL tokens query
 */
export async function searchTokens(searchQuery) {
  // Try REST search first
  try {
    const url = `${config.indexerUrl}/search/${encodeURIComponent(searchQuery)}?chain_ids=${config.chainId}`;
    const resp = await fetch(url);
    if (resp.ok) {
      const data = await resp.json();
      if (Array.isArray(data) && data.length > 0) return data;
    }
  } catch {
    // REST search failed, try GraphQL fallback
  }

  // GraphQL fallback: search by listing tokens and filtering
  const query = gql`
    query SearchTokens($chainId: Int!) {
      tokens(
        where: { chainId: $chainId }
        orderBy: "firstSeenAt"
        orderDirection: "desc"
        limit: 50
      ) {
        items {
          address
          name
          symbol
          holderCount
          isDerc20
          volumeUsd
          firstSeenAt
        }
      }
    }
  `;

  try {
    const data = await client.request(query, { chainId: config.chainId });
    const tokens = data.tokens?.items || [];
    const lowerQuery = searchQuery.toLowerCase();

    // Filter by name, symbol, or address
    const filtered = tokens.filter((t) =>
      t.name?.toLowerCase().includes(lowerQuery) ||
      t.symbol?.toLowerCase().includes(lowerQuery) ||
      t.address?.toLowerCase().includes(lowerQuery)
    );

    return filtered.length > 0 ? filtered : tokens.slice(0, 10);
  } catch (err) {
    console.error('Error searching tokens:', err.message);
    return [];
  }
}

// ─── Swap / Trade Queries ───────────────────────────────────

/**
 * Fetch recent swaps for a pool
 */
export async function getRecentSwaps(poolAddress, limit = 10) {
  const query = gql`
    query RecentSwaps($pool: String!, $limit: Int!) {
      swaps(
        where: { pool: $pool }
        orderBy: "timestamp"
        orderDirection: "desc"
        limit: $limit
      ) {
        items {
          txHash
          timestamp
          type
          amountIn
          amountOut
          user
          swapValueUsd
        }
      }
    }
  `;

  try {
    const data = await client.request(query, { pool: poolAddress.toLowerCase(), limit });
    return data.swaps?.items || [];
  } catch (err) {
    console.error('Error fetching swaps:', err.message);
    return [];
  }
}

// ─── Price / OHLC Queries ───────────────────────────────────

/**
 * Fetch hourly OHLC price data for a pool
 */
export async function getHourlyPrices(poolAddress, limit = 24) {
  const query = gql`
    query HourlyPrices($pool: String!, $limit: Int!) {
      hourBucketUsds(
        where: { pool: $pool }
        orderBy: "hourId"
        orderDirection: "desc"
        limit: $limit
      ) {
        items {
          hourId
          open
          high
          low
          close
          average
          count
        }
      }
    }
  `;

  try {
    const data = await client.request(query, { pool: poolAddress.toLowerCase(), limit });
    return data.hourBucketUsds?.items || [];
  } catch (err) {
    console.error('Error fetching hourly prices:', err.message);
    return [];
  }
}
