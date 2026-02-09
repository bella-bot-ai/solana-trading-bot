/**
 * Configuration loader with environment variable support
 * Loads from .env file and validates required settings
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');

// Required environment variables
const REQUIRED_ENV = ['JUPITER_API_KEY'];

// Validate environment
function validateEnv() {
  const missing = REQUIRED_ENV.filter(key => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

// Load configuration
function loadConfig() {
  validateEnv();
  
  const configPath = path.resolve(__dirname, '..', 'config.json');
  const baseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  
  // Merge environment variables into config
  return {
    ...baseConfig,
    jupiter: {
      apiKey: process.env.JUPITER_API_KEY,
      baseUrl: 'https://api.jup.ag'
    },
    solana: {
      rpcUrl: process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com'
    },
    wallet: {
      path: process.env.WALLET_PATH || './.wallet.json'
    }
  };
}

module.exports = {
  loadConfig,
  validateEnv
};
