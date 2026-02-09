// State management for positions and persistence
const fs = require('fs');
const path = require('path');

class StateManager {
  constructor(stateFilePath) {
    this.stateFilePath = stateFilePath;
    this.state = this.loadState();
  }

  loadState() {
    try {
      if (fs.existsSync(this.stateFilePath)) {
        const data = fs.readFileSync(this.stateFilePath, 'utf8');
        return JSON.parse(data);
      }
    } catch (error) {
      console.error('Error loading state:', error.message);
    }
    
    return {
      positions: [],
      closedTrades: [],
      totalPnL: 0,
      startingCapital: 500,
      currentCapital: 500,
      tradingEnabled: true,
      lastHeartbeat: null,
      lastMarketScan: null,
      portfolioHighWaterMark: 500
    };
  }

  saveState() {
    try {
      fs.writeFileSync(this.stateFilePath, JSON.stringify(this.state, null, 2));
    } catch (error) {
      console.error('Error saving state:', error.message);
    }
  }

  // Position management
  addPosition(position) {
    this.state.positions.push({
      id: Date.now().toString(),
      ...position,
      openedAt: new Date().toISOString()
    });
    this.saveState();
    return this.state.positions[this.state.positions.length - 1];
  }

  getPosition(positionId) {
    return this.state.positions.find(p => p.id === positionId);
  }

  getPositionByToken(tokenAddress) {
    return this.state.positions.find(p => p.tokenAddress === tokenAddress);
  }

  getAllPositions() {
    return this.state.positions;
  }

  getOpenPositionsCount() {
    return this.state.positions.length;
  }

  closePosition(positionId, exitPrice, exitAmount, reason) {
    const positionIndex = this.state.positions.findIndex(p => p.id === positionId);
    if (positionIndex === -1) return null;

    const position = this.state.positions[positionIndex];
    const pnl = exitAmount - position.entryAmountUsd;
    const pnlPercent = (pnl / position.entryAmountUsd) * 100;

    const closedTrade = {
      ...position,
      exitPrice,
      exitAmountUsd: exitAmount,
      pnl,
      pnlPercent,
      reason,
      closedAt: new Date().toISOString()
    };

    this.state.closedTrades.push(closedTrade);
    this.state.positions.splice(positionIndex, 1);
    this.state.totalPnL += pnl;
    this.state.currentCapital += pnl;
    
    if (this.state.currentCapital > this.state.portfolioHighWaterMark) {
      this.state.portfolioHighWaterMark = this.state.currentCapital;
    }
    
    this.saveState();
    return closedTrade;
  }

  updatePosition(positionId, updates) {
    const position = this.getPosition(positionId);
    if (position) {
      Object.assign(position, updates);
      this.saveState();
    }
    return position;
  }

  // Capital management
  getAvailableCapital() {
    const positionsValue = this.state.positions.reduce((sum, p) => sum + p.entryAmountUsd, 0);
    return this.state.currentCapital - positionsValue;
  }

  getTotalPnL() {
    return this.state.totalPnL;
  }

  getCurrentCapital() {
    return this.state.currentCapital;
  }

  // Portfolio stop check
  isPortfolioStopped(maxLossPercent) {
    const loss = this.state.startingCapital - this.state.currentCapital;
    const lossPercent = loss / this.state.startingCapital;
    return lossPercent >= maxLossPercent;
  }

  // Heartbeat
  updateHeartbeat() {
    this.state.lastHeartbeat = new Date().toISOString();
    this.saveState();
  }

  updateMarketScan() {
    this.state.lastMarketScan = new Date().toISOString();
    this.saveState();
  }

  // Trading enable/disable
  setTradingEnabled(enabled) {
    this.state.tradingEnabled = enabled;
    this.saveState();
  }

  isTradingEnabled() {
    return this.state.tradingEnabled;
  }

  // Stats
  getStats() {
    const wins = this.state.closedTrades.filter(t => t.pnl > 0).length;
    const losses = this.state.closedTrades.filter(t => t.pnl <= 0).length;
    const totalTrades = this.state.closedTrades.length;
    
    return {
      totalTrades,
      wins,
      losses,
      winRate: totalTrades > 0 ? (wins / totalTrades * 100).toFixed(1) : 0,
      totalPnL: this.state.totalPnL.toFixed(2),
      currentCapital: this.state.currentCapital.toFixed(2),
      openPositions: this.state.positions.length
    };
  }
}

module.exports = StateManager;
