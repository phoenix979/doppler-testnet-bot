import {
  createPublicClient,
  createWalletClient,
  http,
  parseEther,
  formatEther,
} from 'viem';
import { baseSepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import {
  DopplerSDK,
  getAirlockBeneficiary,
  DEFAULT_AIRLOCK_BENEFICIARY_SHARES,
} from '@whetstone-research/doppler-sdk';
import { config } from './config.js';

let publicClient = null;
let walletClient = null;
let sdk = null;
let account = null;

/**
 * Initialize blockchain clients and SDK
 */
export function initBlockchain() {
  publicClient = createPublicClient({
    chain: baseSepolia,
    transport: http(config.rpcUrl),
  });

  if (config.privateKey) {
    account = privateKeyToAccount(config.privateKey);
    walletClient = createWalletClient({
      chain: baseSepolia,
      transport: http(config.rpcUrl),
      account,
    });

    sdk = new DopplerSDK({
      publicClient,
      walletClient,
      chainId: baseSepolia.id,
    });

    console.log(`Wallet initialized: ${account.address}`);
  } else {
    console.log('No private key provided - read-only mode (no on-chain actions)');
  }

  return { publicClient, walletClient, sdk, account };
}

/**
 * Get wallet address
 */
export function getWalletAddress() {
  return account?.address || null;
}

/**
 * Get wallet ETH balance
 */
export async function getBalance() {
  if (!account || !publicClient) return null;
  try {
    const balance = await publicClient.getBalance({ address: account.address });
    return formatEther(balance);
  } catch (err) {
    console.error('Error getting balance:', err.message);
    return null;
  }
}

/**
 * Build the beneficiaries array (protocol owner + user), sorted by address
 */
async function buildBeneficiaries() {
  const protocolBeneficiary = await getAirlockBeneficiary(publicClient, baseSepolia.id);
  const protocolShares = DEFAULT_AIRLOCK_BENEFICIARY_SHARES; // 5%
  const userShares = parseEther('1') - protocolShares; // 95%

  const beneficiaries = [
    { beneficiary: protocolBeneficiary.beneficiary, shares: protocolShares },
    { beneficiary: account.address, shares: userShares },
  ];

  // Sort by address (contract requires ordered beneficiaries)
  beneficiaries.sort((a, b) =>
    a.beneficiary.toLowerCase() < b.beneficiary.toLowerCase() ? -1 : 1
  );

  return beneficiaries;
}

/**
 * Launch a new token using Doppler Multicurve auction
 */
export async function launchToken({ name, symbol, tokenURI, supply, tokensToSell }) {
  if (!sdk || !account) {
    throw new Error('Wallet not configured. Set PRIVATE_KEY in .env');
  }

  const WETH = '0x4200000000000000000000000000000000000006';

  const initialSupply = parseEther(supply || '1000000000');
  const numTokensToSell = parseEther(tokensToSell || '900000000');

  const beneficiaries = await buildBeneficiaries();

  const params = sdk
    .buildMulticurveAuction()
    .tokenConfig({
      name: name || 'TestToken',
      symbol: symbol || 'TEST',
      tokenURI: tokenURI || 'https://example.com/metadata.json',
    })
    .saleConfig({
      initialSupply,
      numTokensToSell,
      numeraire: WETH,
    })
    .withCurves({
      numerairePrice: 3000,
      curves: [
        {
          marketCap: { start: 500_000, end: 1_500_000 },
          numPositions: 10,
          shares: parseEther('0.4'),
        },
        {
          marketCap: { start: 1_000_000, end: 5_000_000 },
          numPositions: 10,
          shares: parseEther('0.5'),
        },
        {
          marketCap: { start: 5_000_000, end: 'max' },
          numPositions: 1,
          shares: parseEther('0.1'),
        },
      ],
      beneficiaries,
    })
    .withGovernance({ type: 'noOp' })
    .withMigration({ type: 'noOp' })
    .withUserAddress(account.address)
    .build();

  console.log(`Launching token ${name} (${symbol}) on Base Sepolia...`);
  const result = await sdk.factory.createMulticurve(params);

  return {
    poolId: result.poolId,
    tokenAddress: result.tokenAddress,
    txHash: result.hash || result.transactionHash,
  };
}

/**
 * Launch a token using Static Auction (V3)
 */
export async function launchStaticAuction({ name, symbol, tokenURI }) {
  if (!sdk || !account) {
    throw new Error('Wallet not configured. Set PRIVATE_KEY in .env');
  }

  const WETH = '0x4200000000000000000000000000000000000006';

  const params = sdk
    .buildStaticAuction()
    .tokenConfig({
      name: name || 'TestStaticToken',
      symbol: symbol || 'TSTAT',
      tokenURI: tokenURI || 'https://example.com/metadata.json',
    })
    .saleConfig({
      initialSupply: parseEther('1000000000'),
      numTokensToSell: parseEther('900000000'),
      numeraire: WETH,
    })
    .withMarketCapRange({
      marketCap: { start: 500_000, end: 5_000_000 },
      numerairePrice: 3000,
    })
    .withGovernance({ type: 'noOp' })
    .withMigration({ type: 'noOp' })
    .withUserAddress(account.address)
    .build();

  console.log(`Launching static auction ${name} (${symbol})...`);
  const result = await sdk.factory.createStaticAuction(params);

  return {
    poolId: result.poolId,
    tokenAddress: result.tokenAddress,
    txHash: result.hash || result.transactionHash,
  };
}

/**
 * Get SDK and clients for advanced operations
 */
export function getClients() {
  return { publicClient, walletClient, sdk, account };
}
