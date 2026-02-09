// PM2 Ecosystem Configuration
module.exports = {
  apps: [{
    name: 'bella-trading-bot',
    script: './index.js',
    cwd: '/home/migliacciobri/.openclaw/workspace/trading-bot',
    
    // Auto-restart settings
    autorestart: true,
    watch: false,
    max_memory_restart: '500M',
    
    // Restart on crash
    restart_delay: 5000,
    max_restarts: 10,
    min_uptime: '10s',
    
    // Environment
    env: {
      NODE_ENV: 'production'
    },
    
    // Logging
    log_file: './logs/combined.log',
    out_file: './logs/out.log',
    error_file: './logs/error.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    
    // Instance settings
    instances: 1,
    exec_mode: 'fork'
  }]
};
