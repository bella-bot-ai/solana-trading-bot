#!/usr/bin/env node

/**
 * Bella's Solana Trading Bot
 * Momentum trading on established tokens via Jupiter
 * 
 * Created: 2026-02-04
 * Owner: Brianna Migliaccio
 */

const path = require('path');
const fs = require('fs');
const Trader = require('./src/trader');

// Load configuration
const configPath = path.resolve(__dirname, 'config.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

// Initialize trader
const trader = new Trader(config);

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nReceived SIGINT, shutting down gracefully...');
  await trader.stop();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\nReceived SIGTERM, shutting down gracefully...');
  await trader.stop();
  process.exit(0);
});

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  fs.appendFileSync(
    path.resolve(__dirname, 'error.log'),
    `[${new Date().toISOString()}] Uncaught: ${error.stack}\n`
  );
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled rejection:', reason);
  fs.appendFileSync(
    path.resolve(__dirname, 'error.log'),
    `[${new Date().toISOString()}] Unhandled rejection: ${reason}\n`
  );
});

// Start the bot
console.log(`
╔═══════════════════════════════════════════╗
║     🌟 Bella's Solana Trading Bot 🌟      ║
║                                           ║
║  Strategy: Momentum Trading               ║
║  DEX: Jupiter Aggregator                  ║
║  Risk: $50 max position, 3 max open       ║
╚═══════════════════════════════════════════╝
`);

trader.start().catch(error => {
  console.error('Failed to start trader:', error);
  process.exit(1);
});
