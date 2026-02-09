// Token analysis and discovery
const axios = require('axios');

const BIRDEYE_API = 'https://public-api.birdeye.so';
const DEXSCREENER_API = 'https://api.dexscreener.com/latest';

/**
 * Get trending tokens from DexScreener
 */
async function getTrendingTokens() {
  try {
    const response = await axios.get(`${DEXSCREENER_API}/dex/tokens/solana`, {
      timeout: 10000
    });
    return response.data.pairs || [];
  } catch (error) {
    console.error('Error fetching trending tokens:', error.message);
    return [];
  }
}

/**
 * Get token pairs from DexScreener
 */
async function getTokenPairs(tokenAddress) {
  try {
    const response = await axios.get(`${DEXSCREENER_API}/dex/tokens/${tokenAddress}`, {
      timeout: 10000
    });
    return response.data.pairs || [];
  } catch (error) {
    console.error('Error fetching token pairs:', error.message);
    return [];
  }
}

/**
 * Search for tokens on Solana via DexScreener
 */
async function searchSolanaTokens(query = '') {
  try {
    const response = await axios.get(`${DEXSCREENER_API}/dex/search`, {
      params: { q: query || 'solana' },
      timeout: 10000
    });
    // Filter for Solana pairs only
    const pairs = response.data.pairs || [];
    return pairs.filter(p => p.chainId === 'solana');
  } catch (error) {
    console.error('Error searching tokens:', error.message);
    return [];
  }
}

/**
 * Analyze if a token meets our criteria
 */
function analyzeToken(pair, config) {
  const analysis = {
    symbol: pair.baseToken?.symbol || 'UNKNOWN',
    address: pair.baseToken?.address,
    name: pair.baseToken?.name || 'Unknown',
    priceUsd: parseFloat(pair.priceUsd) || 0,
    liquidity: pair.liquidity?.usd || 0,
    volume24h: pair.volume?.h24 || 0,
    volume6h: pair.volume?.h6 || 0,
    volume1h: pair.volume?.h1 || 0,
    priceChange24h: pair.priceChange?.h24 || 0,
    priceChange6h: pair.priceChange?.h6 || 0,
    priceChange1h: pair.priceChange?.h1 || 0,
    txns24h: (pair.txns?.h24?.buys || 0) + (pair.txns?.h24?.sells || 0),
    buys24h: pair.txns?.h24?.buys || 0,
    sells24h: pair.txns?.h24?.sells || 0,
    pairCreatedAt: pair.pairCreatedAt,
    dexId: pair.dexId,
    pairAddress: pair.pairAddress,
    meetsLiquidity: false,
    meetsAge: false,
    hasMomentum: false,
    buyPressure: 0,
    score: 0,
    recommendation: 'SKIP'
  };

  // Check liquidity requirement
  analysis.meetsLiquidity = analysis.liquidity >= config.tokenCriteria.minLiquidityUsd;

  // Check age requirement (24 hours = 86400000 ms)
  const minAgeMs = config.tokenCriteria.minAgeHours * 60 * 60 * 1000;
  const tokenAge = Date.now() - (analysis.pairCreatedAt || 0);
  analysis.meetsAge = tokenAge >= minAgeMs;

  // Calculate buy pressure (ratio of buys to total transactions)
  if (analysis.txns24h > 0) {
    analysis.buyPressure = analysis.buys24h / analysis.txns24h;
  }

  // Check for momentum signals
  analysis.hasMomentum = (
    analysis.priceChange6h > 0 &&  // Positive 6h trend
    analysis.priceChange1h > 0 &&  // Positive 1h trend
    analysis.buyPressure > 0.55 && // More buys than sells
    analysis.volume6h > analysis.volume24h * 0.15 // Recent volume is significant
  );

  // Calculate overall score
  let score = 0;
  if (analysis.meetsLiquidity) score += 25;
  if (analysis.meetsAge) score += 25;
  if (analysis.hasMomentum) score += 30;
  if (analysis.buyPressure > 0.6) score += 10;
  if (analysis.priceChange1h > 2) score += 10; // Strong recent movement
  analysis.score = score;

  // Set recommendation
  if (score >= 80 && analysis.meetsLiquidity && analysis.meetsAge) {
    analysis.recommendation = 'STRONG_BUY';
  } else if (score >= 60 && analysis.meetsLiquidity && analysis.meetsAge) {
    analysis.recommendation = 'BUY';
  } else if (score >= 40) {
    analysis.recommendation = 'WATCH';
  }

  return analysis;
}

/**
 * Scan market for trading opportunities
 */
async function scanMarket(config) {
  const opportunities = [];
  
  try {
    // Get top Solana pairs from DexScreener
    const response = await axios.get('https://api.dexscreener.com/latest/dex/pairs/solana', {
      timeout: 15000
    });
    
    const pairs = response.data.pairs || [];
    
    for (const pair of pairs.slice(0, 100)) { // Analyze top 100 pairs
      const analysis = analyzeToken(pair, config);
      
      if (analysis.recommendation === 'BUY' || analysis.recommendation === 'STRONG_BUY') {
        opportunities.push(analysis);
      }
    }
    
    // Sort by score
    opportunities.sort((a, b) => b.score - a.score);
    
  } catch (error) {
    console.error('Error scanning market:', error.message);
  }
  
  return opportunities;
}

module.exports = {
  getTrendingTokens,
  getTokenPairs,
  searchSolanaTokens,
  analyzeToken,
  scanMarket
};
