'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app } = require('electron');

function logFile() {
  return path.join(app.getPath('userData'), 'app.log');
}

function rotateIfNeeded(file) {
  try {
    const stat = fs.statSync(file);
    if (stat.size > 1024 * 1024) {
      fs.renameSync(file, path.join(path.dirname(file), 'app.old.log'));
    }
  } catch {
    // 文件尚不存在
  }
}

function write(level, ...args) {
  const message = args
    .map((item) => {
      if (item instanceof Error) return item.stack || item.message;
      if (typeof item === 'object') {
        try {
          return JSON.stringify(item);
        } catch {
          return String(item);
        }
      }
      return String(item);
    })
    .join(' ');
  const line = `[${new Date().toLocaleString('zh-CN')}] [${level}] ${message}\n`;
  try {
    rotateIfNeeded(logFile());
    fs.appendFileSync(logFile(), line, 'utf8');
  } catch {
    // 日志失败不应影响主流程
  }
  if (level === 'ERROR') process.stderr.write(line);
}

module.exports = {
  logFile,
  info: (...args) => write('INFO', ...args),
  warn: (...args) => write('WARN', ...args),
  error: (...args) => write('ERROR', ...args)
};
