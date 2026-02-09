// Jupiter API integration for Solana swaps
const axios = require('axios');

const JUPITER_API = 'https://quote-api.jup.ag/v6';
const JUPITER_PRICE_API = 'https://price.jup.ag/v6';

// Token addresses
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SOL_MINT = 'So11111111111111111111111111111111111111112';

/**
 * Get a quote for swapping tokens
 */
async function getQuote(inputMint, outputMint, amount, slippageBps = 50) {
  try {
    const response = await axios.get(`${JUPITER_API}/quote`, {
      params: {
        inputMint,
        outputMint,
        amount: amount.toString(),
        slippageBps,
        onlyDirectRoutes: false,
        asLegacyTransaction: false
      }
    });
    return response.data;
  } catch (error) {
    console.error('Error getting quote:', error.message);
    return null;
  }
}

/**
 * Get swap transaction from Jupiter
 */
async function getSwapTransaction(quoteResponse, userPublicKey) {
  try {
    const response = await axios.post(`${JUPITER_API}/swap`, {
      quoteResponse,
      userPublicKey: userPublicKey.toString(),
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: 'auto'
    });
    return response.data;
  } catch (error) {
    console.error('Error getting swap transaction:', error.message);
    return null;
  }
}

/**
 * Get current price for a token in USD
 */
async function getTokenPrice(tokenMint) {
  try {
    const response = await axios.get(`${JUPITER_PRICE_API}/price`, {
      params: { ids: tokenMint }
    });
    return response.data.data[tokenMint]?.price || null;
  } catch (error) {
    console.error('Error getting token price:', error.message);
    return null;
  }
}

/**
 * Get prices for multiple tokens
 */
async function getTokenPrices(tokenMints) {
  try {
    const response = await axios.get(`${JUPITER_PRICE_API}/price`, {
      params: { ids: tokenMints.join(',') }
    });
    return response.data.data;
  } catch (error) {
    console.error('Error getting token prices:', error.message);
    return {};
  }
}

module.exports = {
  getQuote,
  getSwapTransaction,
  getTokenPrice,
  getTokenPrices,
  USDC_MINT,
  SOL_MINT
};
