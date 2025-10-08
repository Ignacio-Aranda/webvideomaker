const puppeteer = require('puppeteer');
const Logger = require('../utils/Logger');

class Browser {
  constructor(options = {}) {
    this.options = options;
    this.logger = new Logger();
    this.browser = null;
    this.defaultViewport = {
      width: parseInt(options.resolution?.split('x')[0]) || 1920,
      height: parseInt(options.resolution?.split('x')[1]) || 1080
    };
  }

  async launch() {
    try {
      this.logger.info('🚀 Lanzando navegador en modo headless...');
      
      const launchOptions = {
        headless: 'new', // Usar el nuevo modo headless
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu',
          '--disable-web-security',
          '--disable-features=VizDisplayCompositor',
          '--enable-automation',
          '--disable-background-timer-throttling',
          '--disable-backgrounding-occluded-windows',
          '--disable-renderer-backgrounding',
          `--window-size=${this.defaultViewport.width},${this.defaultViewport.height}`,
          '--force-device-scale-factor=1'
        ],
        defaultViewport: this.defaultViewport,
        ignoreHTTPSErrors: true,
        ignoreDefaultArgs: ['--disable-extensions']
      };

      // Si estamos en un entorno con Xvfb, usar display virtual
      if (process.env.DISPLAY) {
        launchOptions.args.push(`--display=${process.env.DISPLAY}`);
      }

      this.browser = await puppeteer.launch(launchOptions);
      this.logger.success('✅ Navegador lanzado exitosamente');
      
      return this.browser;
    } catch (error) {
      this.logger.error('❌ Error lanzando navegador:', error.message);
      throw error;
    }
  }

  async newPage() {
    if (!this.browser) {
      throw new Error('Browser no está inicializado. Llama a launch() primero.');
    }

    try {
      const page = await this.browser.newPage();
      
      // Configurar viewport
      await page.setViewport(this.defaultViewport);
      
      // Configurar user agent
      await page.setUserAgent(
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      );

      // Configurar timeouts
      page.setDefaultTimeout(30000);
      page.setDefaultNavigationTimeout(30000);

      // Interceptar y optimizar recursos para velocidad
      await page.setRequestInterception(true);
      page.on('request', (request) => {
        const resourceType = request.resourceType();
        
        // Bloquear recursos innecesarios para acelerar carga
        if (['font', 'media'].includes(resourceType)) {
          request.abort();
        } else {
          request.continue();
        }
      });

      // Configurar manejo de errores
      page.on('error', (error) => {
        this.logger.warn('⚠️  Error en página:', error.message);
      });

      page.on('pageerror', (error) => {
        this.logger.warn('⚠️  Error JavaScript en página:', error.message);
      });

      // Inyectar estilos para mejorar captura
      await page.addStyleTag({
        content: `
          * {
            -webkit-animation-duration: 0.3s !important;
            animation-duration: 0.3s !important;
            -webkit-transition-duration: 0.3s !important;
            transition-duration: 0.3s !important;
          }
          
          .loading, .spinner {
            display: none !important;
          }
        `
      });

      this.logger.info('📄 Nueva página creada y configurada');
      return page;
    } catch (error) {
      this.logger.error('❌ Error creando página:', error.message);
      throw error;
    }
  }

  async close() {
    if (this.browser) {
      try {
        await this.browser.close();
        this.logger.info('🔒 Navegador cerrado');
      } catch (error) {
        this.logger.warn('⚠️  Error cerrando navegador:', error.message);
      }
    }
  }

  getBrowser() {
    return this.browser;
  }

  async getPages() {
    if (!this.browser) return [];
    return await this.browser.pages();
  }

  async waitForStability(page, timeout = 5000) {
    try {
      // Esperar a que no haya requests pendientes
      await page.waitForLoadState?.('networkidle', { timeout }) ||
      await page.waitForFunction(
        () => {
          return document.readyState === 'complete' && 
                 performance.getEntriesByType('navigation')[0].loadEventEnd > 0;
        },
        { timeout }
      );
      
      // Esperar un poco más para animaciones
      await new Promise(resolve => setTimeout(resolve, 500));
      
      this.logger.debug('🎯 Página estabilizada');
    } catch (error) {
      this.logger.warn('⚠️  Timeout esperando estabilidad de página');
    }
  }
}

module.exports = Browser;
