// Core trading logic
const { Connection, Keypair, VersionedTransaction } = require('@solana/web3.js');
const fs = require('fs');
const path = require('path');

const { getQuote, getSwapTransaction, getTokenPrice, USDC_MINT } = require('./jupiter');
const { scanMarket, getTokenPairs } = require('./tokenAnalysis');
const StateManager = require('./state');
const { sendAlert, formatTradeAlert, formatStatusUpdate } = require('./alerts');

class Trader {
  constructor(config) {
    this.config = config;
    this.connection = new Connection(config.rpcEndpoint, 'confirmed');
    this.wallet = this.loadWallet(config.wallet.path);
    this.state = new StateManager(config.stateFile);
    this.running = false;
  }

  loadWallet(walletPath) {
    const absolutePath = path.resolve(__dirname, '..', walletPath);
    const keyData = JSON.parse(fs.readFileSync(absolutePath, 'utf8'));
    return Keypair.fromSecretKey(Uint8Array.from(keyData));
  }

  async start() {
    console.log('🚀 Starting Bella Trading Bot...');
    console.log(`Wallet: ${this.wallet.publicKey.toString()}`);
    console.log(`RPC: ${this.config.rpcEndpoint}`);
    
    this.running = true;
    
    await sendAlert('🚀 Trading bot started! Ready to hunt for opportunities.', 'info');

    // Start the main loops
    this.marketScanLoop();
    this.positionMonitorLoop();
    this.heartbeatLoop();
  }

  async stop() {
    console.log('Stopping trading bot...');
    this.running = false;
    await sendAlert('⏹️ Trading bot stopped.', 'info');
  }

  // Market scanning loop
  async marketScanLoop() {
    while (this.running) {
      try {
        if (this.state.isTradingEnabled()) {
          await this.scanAndTrade();
        }
        this.state.updateMarketScan();
      } catch (error) {
        console.error('Market scan error:', error.message);
        await sendAlert(`⚠️ Market scan error: ${error.message}`, 'warning');
      }
      
      // Wait 10-30 seconds (randomized to avoid rate limits)
      const waitTime = Math.floor(Math.random() * 20000) + 10000;
      await this.sleep(waitTime);
    }
  }

  // Position monitoring loop
  async positionMonitorLoop() {
    while (this.running) {
      try {
        await this.checkPositions();
      } catch (error) {
        console.error('Position monitor error:', error.message);
      }
      
      await this.sleep(this.config.intervals.positionCheckSeconds * 1000);
    }
  }

  // Heartbeat loop
  async heartbeatLoop() {
    while (this.running) {
      try {
        const stats = this.state.getStats();
        console.log(`💓 Heartbeat - Capital: $${stats.currentCapital}, Open: ${stats.openPositions}, P/L: $${stats.totalPnL}`);
        this.state.updateHeartbeat();
        
        // Log to file
        const heartbeatLog = path.resolve(__dirname, '..', 'heartbeat.log');
        const entry = `[${new Date().toISOString()}] ${JSON.stringify(stats)}\n`;
        fs.appendFileSync(heartbeatLog, entry);
        
      } catch (error) {
        console.error('Heartbeat error:', error.message);
      }
      
      await this.sleep(this.config.intervals.heartbeatMinutes * 60 * 1000);
    }
  }

  async scanAndTrade() {
    // Check portfolio stop
    if (this.state.isPortfolioStopped(this.config.riskManagement.portfolioStopLossPercent)) {
      console.log('Portfolio stop triggered - trading disabled');
      this.state.setTradingEnabled(false);
      await sendAlert(formatTradeAlert('PORTFOLIO_STOP', {
        totalLoss: this.state.getTotalPnL(),
        lossPercent: Math.abs(this.state.getTotalPnL()) / this.config.riskManagement.initialCapital
      }), 'critical');
      return;
    }

    // Check if we can open more positions
    const openPositions = this.state.getOpenPositionsCount();
    if (openPositions >= this.config.riskManagement.maxSimultaneousPositions) {
      console.log(`Max positions reached (${openPositions}/${this.config.riskManagement.maxSimultaneousPositions})`);
      return;
    }

    // Check available capital
    const availableCapital = this.state.getAvailableCapital();
    if (availableCapital < this.config.riskManagement.maxPositionSize) {
      console.log(`Insufficient capital: $${availableCapital.toFixed(2)}`);
      return;
    }

    // Scan for opportunities
    console.log('Scanning market for opportunities...');
    const opportunities = await scanMarket(this.config);
    
    if (opportunities.length === 0) {
      console.log('No opportunities found');
      return;
    }

    console.log(`Found ${opportunities.length} potential opportunities`);

    // Try to enter a position on the best opportunity
    for (const opp of opportunities.slice(0, 3)) {
      // Skip if we already have a position in this token
      if (this.state.getPositionByToken(opp.address)) {
        console.log(`Already have position in ${opp.symbol}`);
        continue;
      }

      console.log(`Evaluating ${opp.symbol}: Score ${opp.score}, Liquidity $${opp.liquidity.toLocaleString()}`);
      
      if (opp.recommendation === 'STRONG_BUY') {
        const success = await this.executeBuy(opp);
        if (success) break; // Only enter one position per scan
      }
    }
  }

  async executeBuy(opportunity) {
    const positionSize = this.config.riskManagement.maxPositionSize;
    const amountInLamports = Math.floor(positionSize * 1e6); // USDC has 6 decimals

    console.log(`Attempting to buy ${opportunity.symbol} for $${positionSize}...`);

    try {
      // Get quote from Jupiter
      const quote = await getQuote(USDC_MINT, opportunity.address, amountInLamports);
      
      if (!quote) {
        console.log('Failed to get quote');
        return false;
      }

      // Get swap transaction
      const swapData = await getSwapTransaction(quote, this.wallet.publicKey);
      
      if (!swapData || !swapData.swapTransaction) {
        console.log('Failed to get swap transaction');
        return false;
      }

      // Deserialize and sign transaction
      const swapTxBuf = Buffer.from(swapData.swapTransaction, 'base64');
      const transaction = VersionedTransaction.deserialize(swapTxBuf);
      transaction.sign([this.wallet]);

      // Send transaction
      const txid = await this.connection.sendTransaction(transaction, {
        skipPreflight: false,
        maxRetries: 3
      });

      console.log(`Transaction sent: ${txid}`);

      // Wait for confirmation
      const confirmation = await this.connection.confirmTransaction(txid, 'confirmed');
      
      if (confirmation.value.err) {
        console.log('Transaction failed:', confirmation.value.err);
        return false;
      }

      // Record the position
      const position = this.state.addPosition({
        tokenAddress: opportunity.address,
        symbol: opportunity.symbol,
        entryPrice: opportunity.priceUsd,
        entryAmountUsd: positionSize,
        tokensReceived: parseInt(quote.outAmount),
        txid,
        stopLossPrice: opportunity.priceUsd * (1 - this.config.riskManagement.stopLossPercent),
        takeProfitPrice: opportunity.priceUsd * (1 + this.config.riskManagement.takeProfitPercent),
        reason: `Score: ${opportunity.score}, Momentum: ${opportunity.hasMomentum}, BuyPressure: ${(opportunity.buyPressure * 100).toFixed(1)}%`
      });

      // Send alert
      await sendAlert(formatTradeAlert('BUY', {
        symbol: opportunity.symbol,
        tokenAddress: opportunity.address,
        amountUsd: positionSize,
        entryPrice: opportunity.priceUsd,
        stopLoss: this.config.riskManagement.stopLossPercent,
        takeProfit: this.config.riskManagement.takeProfitPercent,
        reason: position.reason
      }), 'trade');

      console.log(`✅ Bought ${opportunity.symbol} - Position ID: ${position.id}`);
      return true;

    } catch (error) {
      console.error(`Buy execution error: ${error.message}`);
      await sendAlert(`❌ Buy failed for ${opportunity.symbol}: ${error.message}`, 'error');
      return false;
    }
  }

  async checkPositions() {
    const positions = this.state.getAllPositions();
    
    for (const position of positions) {
      try {
        const currentPrice = await getTokenPrice(position.tokenAddress);
        
        if (!currentPrice) {
          console.log(`Could not get price for ${position.symbol}`);
          continue;
        }

        const pnlPercent = ((currentPrice - position.entryPrice) / position.entryPrice) * 100;
        console.log(`${position.symbol}: $${currentPrice.toFixed(6)} (${pnlPercent >= 0 ? '+' : ''}${pnlPercent.toFixed(2)}%)`);

        // Check stop loss
        if (currentPrice <= position.stopLossPrice) {
          console.log(`🛑 Stop loss triggered for ${position.symbol}`);
          await this.executeSell(position, currentPrice, 'STOP_LOSS');
          continue;
        }

        // Check take profit
        if (currentPrice >= position.takeProfitPrice) {
          console.log(`💰 Take profit hit for ${position.symbol}`);
          await this.executeSell(position, currentPrice, 'TAKE_PROFIT');
          continue;
        }

        // Update trailing stop (optional - move stop loss up if price increases significantly)
        if (pnlPercent > 15) {
          const newStopLoss = currentPrice * 0.9; // Trail at 10% below current
          if (newStopLoss > position.stopLossPrice) {
            this.state.updatePosition(position.id, { stopLossPrice: newStopLoss });
            console.log(`Trailing stop updated to $${newStopLoss.toFixed(6)}`);
          }
        }

      } catch (error) {
        console.error(`Error checking position ${position.symbol}:`, error.message);
      }
    }
  }

  async executeSell(position, currentPrice, reason) {
    console.log(`Selling ${position.symbol} - Reason: ${reason}`);

    try {
      // Get quote for selling tokens back to USDC
      const quote = await getQuote(position.tokenAddress, USDC_MINT, position.tokensReceived);
      
      if (!quote) {
        console.log('Failed to get sell quote');
        return false;
      }

      // Get swap transaction
      const swapData = await getSwapTransaction(quote, this.wallet.publicKey);
      
      if (!swapData || !swapData.swapTransaction) {
        console.log('Failed to get sell swap transaction');
        return false;
      }

      // Execute transaction
      const swapTxBuf = Buffer.from(swapData.swapTransaction, 'base64');
      const transaction = VersionedTransaction.deserialize(swapTxBuf);
      transaction.sign([this.wallet]);

      const txid = await this.connection.sendTransaction(transaction, {
        skipPreflight: false,
        maxRetries: 3
      });

      const confirmation = await this.connection.confirmTransaction(txid, 'confirmed');
      
      if (confirmation.value.err) {
        console.log('Sell transaction failed:', confirmation.value.err);
        return false;
      }

      // Calculate actual exit amount
      const exitAmountUsd = parseInt(quote.outAmount) / 1e6;
      
      // Close position
      const closedTrade = this.state.closePosition(position.id, currentPrice, exitAmountUsd, reason);

      // Calculate duration
      const duration = this.formatDuration(new Date(position.openedAt), new Date());

      // Send appropriate alert
      const alertType = reason === 'STOP_LOSS' ? 'STOP_LOSS' : 
                       reason === 'TAKE_PROFIT' ? 'TAKE_PROFIT' : 'SELL';
      
      await sendAlert(formatTradeAlert(alertType, {
        symbol: position.symbol,
        exitPrice: currentPrice,
        pnl: closedTrade.pnl,
        pnlPercent: closedTrade.pnlPercent,
        reason,
        duration
      }), 'trade');

      // Log to trading.md
      await this.logTrade(closedTrade, duration);

      console.log(`✅ Sold ${position.symbol} - P/L: ${closedTrade.pnl >= 0 ? '+' : ''}$${closedTrade.pnl.toFixed(2)}`);
      return true;

    } catch (error) {
      console.error(`Sell execution error: ${error.message}`);
      await sendAlert(`❌ Sell failed for ${position.symbol}: ${error.message}`, 'error');
      return false;
    }
  }

  async logTrade(trade, duration) {
    const tradingLogPath = path.resolve(__dirname, '..', 'trading.md');
    
    try {
      let content = fs.readFileSync(tradingLogPath, 'utf8');
      
      const tradeEntry = `| ${new Date(trade.closedAt).toISOString().split('T')[0]} | ${trade.symbol} | $${trade.entryPrice.toFixed(6)} | $${trade.exitPrice.toFixed(6)} | ${trade.pnl >= 0 ? '+' : ''}$${trade.pnl.toFixed(2)} (${trade.pnlPercent.toFixed(1)}%) | ${trade.reason} - ${duration} |`;
      
      // Insert after the table header
      content = content.replace(
        '| *No trades yet* | | | | | |',
        tradeEntry
      );
      
      // Or append to existing trades
      if (!content.includes('*No trades yet*')) {
        const tableEnd = content.indexOf('\n---\n\n## Lessons Learned');
        if (tableEnd > 0) {
          content = content.slice(0, tableEnd) + '\n' + tradeEntry + content.slice(tableEnd);
        }
      }
      
      fs.writeFileSync(tradingLogPath, content);
    } catch (error) {
      console.error('Error logging trade:', error.message);
    }
  }

  formatDuration(start, end) {
    const ms = end - start;
    const hours = Math.floor(ms / 3600000);
    const minutes = Math.floor((ms % 3600000) / 60000);
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = Trader;
