const fs = require('fs-extra');
const path = require('path');
const { execSync } = require('child_process');

class Helpers {
  /**
   * Valida si una URL es válida
   */
  static isValidUrl(string) {
    try {
      new URL(string);
      return true;
    } catch (_) {
      return false;
    }
  }

  /**
   * Normaliza una URL agregando protocolo si es necesario
   */
  static normalizeUrl(url) {
    if (!url) return null;
    
    // Si no tiene protocolo, agregar https://
    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }
    
    return url;
  }

  /**
   * Genera un nombre de archivo único basado en timestamp
   */
  static generateUniqueFilename(baseName, extension = '') {
    const timestamp = new Date().toISOString()
      .replace(/[:.]/g, '-')
      .replace('T', '_')
      .slice(0, -5); // Remover milliseconds
    
    return `${baseName}_${timestamp}${extension}`;
  }

  /**
   * Convierte bytes a formato legible
   */
  static formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Convierte milisegundos a formato legible
   */
  static formatDuration(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  /**
   * Limpia un string para usar como nombre de archivo
   */
  static sanitizeFilename(filename) {
    return filename
      .replace(/[<>:"/\\|?*]/g, '') // Caracteres no válidos en nombres de archivo
      .replace(/\s+/g, '_') // Espacios por guiones bajos
      .replace(/[^\w.-]/g, '') // Solo caracteres alfanuméricos, puntos y guiones
      .toLowerCase()
      .substring(0, 50); // Limitar longitud
  }

  /**
   * Crea un selector CSS más específico
   */
  static createSpecificSelector(element, page) {
    return page.evaluate((el) => {
      // Genera un selector CSS específico para el elemento
      const getSelector = (element) => {
        if (element.id) {
          return `#${element.id}`;
        }
        
        let selector = element.tagName.toLowerCase();
        
        if (element.className) {
          const classes = element.className.split(' ').filter(c => c);
          if (classes.length > 0) {
            selector += '.' + classes.join('.');
          }
        }
        
        // Agregar posición si hay elementos similares
        const parent = element.parentElement;
        if (parent) {
          const siblings = Array.from(parent.children).filter(
            child => child.tagName === element.tagName
          );
          
          if (siblings.length > 1) {
            const index = siblings.indexOf(element);
            selector += `:nth-child(${index + 1})`;
          }
        }
        
        return selector;
      };
      
      return getSelector(el);
    }, element);
  }

  /**
   * Espera hasta que una condición sea verdadera
   */
  static async waitUntil(condition, timeout = 5000, interval = 100) {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      if (await condition()) {
        return true;
      }
      await new Promise(resolve => setTimeout(resolve, interval));
    }
    
    throw new Error(`Timeout: condición no cumplida en ${timeout}ms`);
  }

  /**
   * Verifica si un comando está disponible en el sistema
   */
  static isCommandAvailable(command) {
    try {
      execSync(`which ${command}`, { stdio: 'ignore' });
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Obtiene información del sistema
   */
  static getSystemInfo() {
    const os = require('os');
    
    return {
      platform: os.platform(),
      arch: os.arch(),
      cpus: os.cpus().length,
      memory: os.totalmem(),
      freeMemory: os.freemem(),
      node: process.version,
      uptime: os.uptime()
    };
  }

  /**
   * Verifica dependencias del sistema
   */
  static async checkSystemDependencies() {
    const dependencies = {
      ffmpeg: this.isCommandAvailable('ffmpeg'),
      chrome: await this.checkChromeAvailability(),
      node: this.checkNodeVersion()
    };

    return {
      ...dependencies,
      allGood: Object.values(dependencies).every(Boolean)
    };
  }

  /**
   * Verifica si Chrome/Chromium está disponible
   */
  static async checkChromeAvailability() {
    const chromePaths = [
      'google-chrome',
      'chromium-browser',
      'chromium',
      '/usr/bin/google-chrome',
      '/usr/bin/chromium-browser',
      '/usr/bin/chromium'
    ];

    for (const chromePath of chromePaths) {
      if (this.isCommandAvailable(chromePath)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Verifica la versión de Node.js
   */
  static checkNodeVersion() {
    const version = process.version;
    const majorVersion = parseInt(version.slice(1).split('.')[0]);
    return majorVersion >= 16;
  }

  /**
   * Crea un directorio con permisos apropiados
   */
  static async ensureDirectory(dirPath) {
    try {
      await fs.ensureDir(dirPath);
      return true;
    } catch (error) {
      console.error(`Error creando directorio ${dirPath}:`, error.message);
      return false;
    }
  }

  /**
   * Limpia archivos temporales antiguos
   */
  static async cleanupOldFiles(directory, maxAge = 24 * 60 * 60 * 1000) { // 24 horas por defecto
    try {
      if (!(await fs.pathExists(directory))) {
        return;
      }

      const files = await fs.readdir(directory);
      const now = Date.now();

      for (const file of files) {
        const filePath = path.join(directory, file);
        const stats = await fs.stat(filePath);
        
        if (now - stats.mtime.getTime() > maxAge) {
          await fs.remove(filePath);
        }
      }
    } catch (error) {
      console.error('Error limpiando archivos antiguos:', error.message);
    }
  }

  /**
   * Retorna un delay aleatorio para hacer la navegación más natural
   */
  static getRandomDelay(min = 1000, max = 3000) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /**
   * Simula typing humano con delays variables
   */
  static async humanType(page, selector, text, options = {}) {
    const {
      minDelay = 50,
      maxDelay = 150,
      typoChance = 0.05
    } = options;

    await page.focus(selector);
    
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      
      // Simular errores de tipeo ocasionales
      if (Math.random() < typoChance && i > 0) {
        // Escribir carácter incorrecto
        await page.keyboard.type('x');
        await new Promise(resolve => setTimeout(resolve, this.getRandomDelay(100, 300)));
        // Corregir con backspace
        await page.keyboard.press('Backspace');
        await new Promise(resolve => setTimeout(resolve, this.getRandomDelay(50, 150)));
      }
      
      await page.keyboard.type(char);
      
      // Delay variable entre caracteres
      const delay = this.getRandomDelay(minDelay, maxDelay);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  /**
   * Scroll suave y natural
   */
  static async smoothScroll(page, distance, steps = 10) {
    const stepSize = distance / steps;
    
    for (let i = 0; i < steps; i++) {
      await page.evaluate((step) => {
        window.scrollBy(0, step);
      }, stepSize);
      
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }

  /**
   * Obtiene información detallada de un elemento
   */
  static async getElementInfo(page, selector) {
    return await page.evaluate((sel) => {
      const element = document.querySelector(sel);
      if (!element) return null;

      const rect = element.getBoundingClientRect();
      const styles = window.getComputedStyle(element);
      
      return {
        tagName: element.tagName.toLowerCase(),
        id: element.id,
        className: element.className,
        text: element.textContent?.trim().substring(0, 100),
        href: element.href,
        type: element.type,
        visible: styles.display !== 'none' && styles.visibility !== 'hidden',
        position: {
          x: rect.left,
          y: rect.top,
          width: rect.width,
          height: rect.height
        },
        inViewport: rect.top >= 0 && rect.bottom <= window.innerHeight
      };
    }, selector);
  }

  /**
   * Detecta si hay overlays o modales abiertos
   */
  static async hasModalOrOverlay(page) {
    return await page.evaluate(() => {
      // Buscar elementos comunes de modales
      const modalSelectors = [
        '.modal',
        '.overlay',
        '.popup',
        '.dialog',
        '[role="dialog"]',
        '[role="modal"]',
        '.lightbox'
      ];

      for (const selector of modalSelectors) {
        const element = document.querySelector(selector);
        if (element) {
          const styles = window.getComputedStyle(element);
          if (styles.display !== 'none' && styles.visibility !== 'hidden') {
            return true;
          }
        }
      }

      return false;
    });
  }

  /**
   * Cierra modales o overlays si están abiertos
   */
  static async closeModalIfOpen(page) {
    try {
      const hasModal = await this.hasModalOrOverlay(page);
      if (!hasModal) return false;

      // Intentar cerrar con botones comunes
      const closeSelectors = [
        '.modal .close',
        '.modal .btn-close',
        '.overlay .close',
        '.popup .close',
        '[aria-label="Close"]',
        '.modal-close',
        '.dialog-close'
      ];

      for (const selector of closeSelectors) {
        try {
          await page.click(selector, { timeout: 1000 });
          await new Promise(resolve => setTimeout(resolve, 500));
          return true;
        } catch (error) {
          // Continuar con el siguiente selector
          continue;
        }
      }

      // Si no funcionó, intentar ESC
      await page.keyboard.press('Escape');
      await new Promise(resolve => setTimeout(resolve, 500));
      
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Genera un informe del recorrido
   */
  static generateWalkthroughReport(screenshots, startTime, endTime) {
    const duration = endTime - startTime;
    const totalSize = screenshots.reduce((sum, shot) => sum + (shot.size || 0), 0);

    return {
      summary: {
        totalScreenshots: screenshots.length,
        duration: this.formatDuration(duration),
        totalSize: this.formatFileSize(totalSize),
        averageInterval: Math.round(duration / screenshots.length) + 'ms'
      },
      screenshots: screenshots.map(shot => ({
        name: shot.name,
        timestamp: new Date(shot.timestamp).toISOString(),
        size: this.formatFileSize(shot.size || 0)
      })),
      performance: {
        screenshotsPerSecond: (screenshots.length / (duration / 1000)).toFixed(2),
        averageScreenshotSize: this.formatFileSize(totalSize / screenshots.length)
      }
    };
  }
}

module.exports = Helpers;
