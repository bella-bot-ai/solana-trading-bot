// Telegram alerting via OpenClaw
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

// Brianna's Telegram ID
const TELEGRAM_USER = '@brimigs';

/**
 * Send alert to Brianna via OpenClaw
 */
async function sendAlert(message, priority = 'normal') {
  const emoji = {
    trade: '📈',
    buy: '🟢',
    sell: '🔴',
    stopLoss: '🛑',
    takeProfit: '💰',
    warning: '⚠️',
    error: '❌',
    info: 'ℹ️',
    heartbeat: '💓'
  };

  try {
    // Write alert to a file that OpenClaw can read
    const alertFile = '/home/migliacciobri/.openclaw/workspace/trading-bot/alerts.log';
    const timestamp = new Date().toISOString();
    const alertLine = `[${timestamp}] [${priority.toUpperCase()}] ${message}\n`;
    
    const fs = require('fs');
    fs.appendFileSync(alertFile, alertLine);
    
    // For critical alerts, also write to a "pending" file that triggers immediate notification
    if (priority === 'critical' || priority === 'trade') {
      const pendingFile = '/home/migliacciobri/.openclaw/workspace/trading-bot/pending-alert.txt';
      fs.writeFileSync(pendingFile, message);
    }
    
    console.log(`[ALERT] ${message}`);
    return true;
  } catch (error) {
    console.error('Error sending alert:', error.message);
    return false;
  }
}

/**
 * Format trade alert
 */
function formatTradeAlert(type, data) {
  switch (type) {
    case 'BUY':
      return `🟢 **BUY EXECUTED**
Token: ${data.symbol} (${data.tokenAddress.slice(0, 8)}...)
Amount: $${data.amountUsd.toFixed(2)}
Entry Price: $${data.entryPrice.toFixed(6)}
Stop Loss: $${(data.entryPrice * (1 - data.stopLoss)).toFixed(6)} (-${(data.stopLoss * 100).toFixed(0)}%)
Take Profit: $${(data.entryPrice * (1 + data.takeProfit)).toFixed(6)} (+${(data.takeProfit * 100).toFixed(0)}%)
Reason: ${data.reason}`;

    case 'SELL':
      return `🔴 **SELL EXECUTED**
Token: ${data.symbol}
Exit Price: $${data.exitPrice.toFixed(6)}
P/L: ${data.pnl >= 0 ? '+' : ''}$${data.pnl.toFixed(2)} (${data.pnlPercent >= 0 ? '+' : ''}${data.pnlPercent.toFixed(1)}%)
Reason: ${data.reason}
Duration: ${data.duration}`;

    case 'STOP_LOSS':
      return `🛑 **STOP LOSS TRIGGERED**
Token: ${data.symbol}
Loss: -$${Math.abs(data.pnl).toFixed(2)} (${data.pnlPercent.toFixed(1)}%)
Reason: Price dropped below stop loss threshold`;

    case 'TAKE_PROFIT':
      return `💰 **TAKE PROFIT HIT**
Token: ${data.symbol}
Profit: +$${data.pnl.toFixed(2)} (+${data.pnlPercent.toFixed(1)}%)
Great trade! 🎉`;

    case 'PORTFOLIO_STOP':
      return `🚨 **PORTFOLIO STOP TRIGGERED**
Total Loss: -$${Math.abs(data.totalLoss).toFixed(2)} (-${(data.lossPercent * 100).toFixed(1)}%)
Trading has been PAUSED.
Please review and restart manually.`;

    default:
      return JSON.stringify(data);
  }
}

/**
 * Format status update
 */
function formatStatusUpdate(stats) {
  return `📊 **Trading Bot Status**
Capital: $${stats.currentCapital} (${stats.totalPnL >= 0 ? '+' : ''}$${stats.totalPnL})
Open Positions: ${stats.openPositions}
Total Trades: ${stats.totalTrades}
Win Rate: ${stats.winRate}%
Status: ${stats.tradingEnabled ? '✅ Active' : '⏸️ Paused'}`;
}

module.exports = {
  sendAlert,
  formatTradeAlert,
  formatStatusUpdate
};
