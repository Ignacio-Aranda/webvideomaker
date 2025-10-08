const chalk = require('chalk');

class Logger {
  constructor(options = {}) {
    this.level = options.level || 'info'; // debug, info, warn, error
    this.timestamp = options.timestamp !== false;
    this.colors = options.colors !== false;
  }

  log(level, message, ...args) {
    const levels = {
      debug: 0,
      info: 1,
      warn: 2,
      error: 3
    };

    const currentLevel = levels[this.level] || 1;
    const messageLevel = levels[level] || 1;

    if (messageLevel < currentLevel) {
      return; // No mostrar mensajes de nivel inferior
    }

    let output = '';

    // Agregar timestamp si está habilitado
    if (this.timestamp) {
      const now = new Date();
      const timeStr = now.toTimeString().split(' ')[0];
      output += this.colors ? chalk.gray(`[${timeStr}]`) : `[${timeStr}]`;
      output += ' ';
    }

    // Agregar nivel con color
    const levelStr = level.toUpperCase().padEnd(5);
    
    if (this.colors) {
      const colorMap = {
        debug: chalk.cyan,
        info: chalk.blue,
        warn: chalk.yellow,
        error: chalk.red
      };
      output += colorMap[level](levelStr);
    } else {
      output += levelStr;
    }

    output += ' ';

    // Agregar mensaje principal
    if (this.colors) {
      output += this.colorizeMessage(message, level);
    } else {
      output += message;
    }

    // Agregar argumentos adicionales
    if (args.length > 0) {
      const additionalArgs = args.map(arg => {
        if (typeof arg === 'object') {
          return JSON.stringify(arg, null, 2);
        }
        return String(arg);
      }).join(' ');
      
      output += ' ' + additionalArgs;
    }

    // Enviar a la salida apropiada
    if (level === 'error') {
      console.error(output);
    } else {
      console.log(output);
    }
  }

  colorizeMessage(message, level) {
    // Detectar emojis y elementos especiales para colorear
    switch (level) {
      case 'debug':
        return chalk.cyan(message);
      case 'info':
        // Colorear elementos especiales en mensajes informativos
        return message
          .replace(/🚀|✅|📄|🌐|📋|🤖|📍|🎬|🎯|👆|⌨️|🐭|📜|🔽|📸|🎥|📐|🎞️|🧹/g, chalk.green('$&'))
          .replace(/https?:\/\/[^\s]+/g, chalk.cyan('$&'))
          .replace(/`([^`]+)`/g, chalk.yellow('$1'));
      case 'warn':
        return chalk.yellow(message);
      case 'error':
        return chalk.red(message);
      default:
        return message;
    }
  }

  debug(message, ...args) {
    this.log('debug', message, ...args);
  }

  info(message, ...args) {
    this.log('info', message, ...args);
  }

  warn(message, ...args) {
    this.log('warn', message, ...args);
  }

  error(message, ...args) {
    this.log('error', message, ...args);
  }

  success(message, ...args) {
    if (this.colors) {
      const successMessage = chalk.green(message);
      this.log('info', successMessage, ...args);
    } else {
      this.log('info', message, ...args);
    }
  }

  // Métodos de utilidad para logging específico
  
  logStep(stepNumber, totalSteps, description) {
    const progress = `[${stepNumber}/${totalSteps}]`;
    const message = this.colors 
      ? `${chalk.blue(progress)} ${description}`
      : `${progress} ${description}`;
    this.info(message);
  }

  logProgress(current, total, operation = 'Procesando') {
    const percentage = Math.round((current / total) * 100);
    const progressBar = this.createProgressBar(current, total);
    const message = `${operation}: ${progressBar} ${percentage}% (${current}/${total})`;
    
    // Usar \r para sobrescribir la línea anterior
    if (this.colors) {
      process.stdout.write(`\r${chalk.blue('INFO ')} ${message}`);
    } else {
      process.stdout.write(`\rINFO  ${message}`);
    }
    
    // Nueva línea al completar
    if (current === total) {
      console.log('');
    }
  }

  createProgressBar(current, total, length = 20) {
    const filled = Math.round((current / total) * length);
    const empty = length - filled;
    
    if (this.colors) {
      return chalk.green('█'.repeat(filled)) + chalk.gray('░'.repeat(empty));
    } else {
      return '█'.repeat(filled) + '░'.repeat(empty);
    }
  }

  logTable(data, headers = null) {
    if (!Array.isArray(data) || data.length === 0) {
      this.info('No hay datos para mostrar');
      return;
    }

    // Obtener headers si no se proporcionan
    if (!headers) {
      headers = Object.keys(data[0]);
    }

    // Calcular anchos de columna
    const columnWidths = headers.map(header => {
      const maxContentWidth = Math.max(
        ...data.map(row => String(row[header] || '').length)
      );
      return Math.max(header.length, maxContentWidth);
    });

    // Crear separador
    const separator = '+' + columnWidths.map(w => '-'.repeat(w + 2)).join('+') + '+';
    
    // Función para crear fila
    const createRow = (rowData, isHeader = false) => {
      const cells = headers.map((header, i) => {
        const value = String(rowData[header] || '');
        const padding = columnWidths[i] - value.length;
        return ` ${value}${' '.repeat(padding)} `;
      });
      
      const row = '|' + cells.join('|') + '|';
      return isHeader && this.colors ? chalk.bold(row) : row;
    };

    // Mostrar tabla
    console.log(separator);
    console.log(createRow(Object.fromEntries(headers.map(h => [h, h])), true));
    console.log(separator);
    
    data.forEach(row => {
      console.log(createRow(row));
    });
    
    console.log(separator);
  }

  logBox(message, title = null) {
    const lines = message.split('\n');
    const maxLength = Math.max(...lines.map(line => line.length));
    const width = Math.max(maxLength, title ? title.length : 0) + 4;
    
    const horizontalBorder = '┌' + '─'.repeat(width - 2) + '┐';
    const bottomBorder = '└' + '─'.repeat(width - 2) + '┘';
    
    console.log(this.colors ? chalk.blue(horizontalBorder) : horizontalBorder);
    
    if (title) {
      const titlePadding = Math.floor((width - 2 - title.length) / 2);
      const titleLine = '│' + ' '.repeat(titlePadding) + title + 
                       ' '.repeat(width - 2 - titlePadding - title.length) + '│';
      console.log(this.colors ? chalk.blue('│') + chalk.bold(title) + chalk.blue('│') : titleLine);
      console.log(this.colors ? chalk.blue('├' + '─'.repeat(width - 2) + '┤') : '├' + '─'.repeat(width - 2) + '┤');
    }
    
    lines.forEach(line => {
      const padding = width - 2 - line.length;
      const contentLine = '│ ' + line + ' '.repeat(padding - 1) + '│';
      console.log(this.colors ? chalk.blue('│') + ' ' + line + ' '.repeat(padding - 1) + chalk.blue('│') : contentLine);
    });
    
    console.log(this.colors ? chalk.blue(bottomBorder) : bottomBorder);
  }

  // Configuración dinámica
  setLevel(level) {
    this.level = level;
  }

  setColors(enabled) {
    this.colors = enabled;
  }

  setTimestamp(enabled) {
    this.timestamp = enabled;
  }
}

module.exports = Logger;
