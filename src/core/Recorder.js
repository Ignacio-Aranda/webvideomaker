const path = require('path');
const fs = require('fs-extra');
const Logger = require('../utils/Logger');

class Recorder {
  constructor(options = {}) {
    this.options = options;
    this.logger = new Logger();
    this.isRecording = false;
    this.screenshots = [];
    this.screenshotCounter = 0;
    this.tempDir = path.join(process.cwd(), 'temp', 'screenshots');
  }

  async initialize(page) {
    try {
      this.logger.info('🎥 Inicializando grabador...');
      
      // Asegurar que el directorio temporal existe
      await fs.ensureDir(this.tempDir);
      
      // Limpiar screenshots anteriores
      await fs.emptyDir(this.tempDir);
      
      this.isRecording = true;
      this.screenshotCounter = 0;
      this.screenshots = [];
      
      this.logger.success('✅ Grabador inicializado');
    } catch (error) {
      this.logger.error('❌ Error inicializando grabador:', error.message);
      throw error;
    }
  }

  async captureScreenshot(page, name = null, options = {}) {
    if (!this.isRecording) {
      this.logger.warn('⚠️  Grabador no está inicializado');
      return null;
    }

    try {
      const timestamp = Date.now();
      const screenshotName = name || `capture-${this.screenshotCounter.toString().padStart(4, '0')}`;
      const filename = `${timestamp}-${screenshotName}.png`;
      const screenshotPath = path.join(this.tempDir, filename);

      // Configuración por defecto para screenshots
      const screenshotOptions = {
        path: screenshotPath,
        type: 'png',
        fullPage: false, // Solo viewport visible para mejor performance
        quality: this.getQualitySettings().screenshotQuality,
        ...options
      };

      // Esperar un momento para que se estabilice la página
      await this.waitForPageStability(page);

      // Tomar screenshot
      await page.screenshot(screenshotOptions);

      // Registrar el screenshot
      const screenshotInfo = {
        path: screenshotPath,
        name: screenshotName,
        filename,
        timestamp,
        counter: this.screenshotCounter,
        size: await this.getFileSize(screenshotPath)
      };

      this.screenshots.push(screenshotInfo);
      this.screenshotCounter++;

      this.logger.debug(`📸 Screenshot ${this.screenshotCounter}: ${filename}`);
      return screenshotInfo;

    } catch (error) {
      this.logger.error('❌ Error capturando screenshot:', error.message);
      return null;
    }
  }

  async captureFullPageScreenshot(page, name = 'fullpage') {
    return await this.captureScreenshot(page, name, { fullPage: true });
  }

  async captureElementScreenshot(page, selector, name = 'element') {
    try {
      await page.waitForSelector(selector, { timeout: 5000 });
      const element = await page.$(selector);
      
      if (!element) {
        throw new Error(`Elemento no encontrado: ${selector}`);
      }

      const timestamp = Date.now();
      const filename = `${timestamp}-${name}.png`;
      const screenshotPath = path.join(this.tempDir, filename);

      await element.screenshot({
        path: screenshotPath,
        type: 'png'
      });

      const screenshotInfo = {
        path: screenshotPath,
        name,
        filename,
        timestamp,
        counter: this.screenshotCounter,
        type: 'element',
        selector,
        size: await this.getFileSize(screenshotPath)
      };

      this.screenshots.push(screenshotInfo);
      this.screenshotCounter++;

      this.logger.debug(`📸 Screenshot de elemento ${this.screenshotCounter}: ${filename}`);
      return screenshotInfo;

    } catch (error) {
      this.logger.error(`❌ Error capturando screenshot de elemento ${selector}:`, error.message);
      return null;
    }
  }

  async captureViewportScreenshot(page, name = 'viewport') {
    // Capturar solo lo que está visible en el viewport
    return await this.captureScreenshot(page, name, { 
      fullPage: false,
      clip: await this.getViewportClip(page)
    });
  }

  async startContinuousCapture(page, interval = 2000) {
    if (this.continuousInterval) {
      this.stopContinuousCapture();
    }

    this.logger.info(`🎬 Iniciando captura continua cada ${interval}ms`);
    
    this.continuousInterval = setInterval(async () => {
      try {
        await this.captureScreenshot(page, 'continuous');
      } catch (error) {
        this.logger.warn('⚠️  Error en captura continua:', error.message);
      }
    }, interval);
  }

  stopContinuousCapture() {
    if (this.continuousInterval) {
      clearInterval(this.continuousInterval);
      this.continuousInterval = null;
      this.logger.info('⏹️  Captura continua detenida');
    }
  }

  async waitForPageStability(page, timeout = 1000) {
    try {
      // Esperar a que no haya animaciones o cambios importantes
      await page.waitForFunction(
        () => {
          // Verificar que no hay requests pendientes y la página está cargada
          return document.readyState === 'complete' && 
                 !document.querySelector('.loading, .spinner, [class*="loading"]');
        },
        { timeout: timeout / 2 }
      );

      // Esperar un poco más para animaciones CSS
      await new Promise(resolve => setTimeout(resolve, timeout / 2));

    } catch (error) {
      // Si hay timeout, continuar de todas formas
      this.logger.debug('⏰ Timeout esperando estabilidad de página');
    }
  }

  async getViewportClip(page) {
    return await page.evaluate(() => {
      return {
        x: 0,
        y: 0,
        width: window.innerWidth,
        height: window.innerHeight
      };
    });
  }

  async getFileSize(filePath) {
    try {
      const stats = await fs.stat(filePath);
      return stats.size;
    } catch (error) {
      return 0;
    }
  }

  getQualitySettings() {
    const qualityMap = {
      'low': {
        screenshotQuality: 60,
        width: 1280,
        height: 720
      },
      'medium': {
        screenshotQuality: 80,
        width: 1920,
        height: 1080
      },
      'high': {
        screenshotQuality: 100,
        width: 1920,
        height: 1080
      }
    };

    return qualityMap[this.options.quality] || qualityMap.medium;
  }

  getScreenshots() {
    return this.screenshots.slice(); // Retornar copia
  }

  getScreenshotCount() {
    return this.screenshots.length;
  }

  getTotalSize() {
    return this.screenshots.reduce((total, screenshot) => total + screenshot.size, 0);
  }

  async optimizeScreenshots() {
    this.logger.info('🎨 Optimizando screenshots...');
    
    const sharp = require('sharp');
    const qualitySettings = this.getQualitySettings();
    
    for (const screenshot of this.screenshots) {
      try {
        const optimizedPath = screenshot.path.replace('.png', '-optimized.png');
        
        await sharp(screenshot.path)
          .resize(qualitySettings.width, qualitySettings.height, {
            fit: 'contain',
            background: { r: 255, g: 255, b: 255, alpha: 1 }
          })
          .png({ 
            quality: qualitySettings.screenshotQuality,
            compressionLevel: 6 
          })
          .toFile(optimizedPath);
        
        // Reemplazar archivo original
        await fs.move(optimizedPath, screenshot.path, { overwrite: true });
        
        // Actualizar tamaño
        screenshot.size = await this.getFileSize(screenshot.path);
        
      } catch (error) {
        this.logger.warn(`⚠️  Error optimizando ${screenshot.filename}:`, error.message);
      }
    }
    
    this.logger.success('✅ Screenshots optimizados');
  }

  async cleanup() {
    try {
      this.stopContinuousCapture();
      
      if (this.options.keepScreenshots !== true) {
        await fs.emptyDir(this.tempDir);
        this.logger.info('🧹 Screenshots temporales limpiados');
      }
      
      this.isRecording = false;
      this.screenshots = [];
      this.screenshotCounter = 0;
      
    } catch (error) {
      this.logger.warn('⚠️  Error durante limpieza:', error.message);
    }
  }

  stop() {
    this.isRecording = false;
    this.stopContinuousCapture();
    this.logger.info('⏹️  Grabación detenida');
  }
}

module.exports = Recorder;
