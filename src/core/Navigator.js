const ElementDetector = require('../detectors/ElementDetector');
const FlowDetector = require('../detectors/FlowDetector');
const Logger = require('../utils/Logger');

class Navigator {
  constructor(options = {}) {
    this.options = options;
    this.logger = new Logger();
    this.elementDetector = new ElementDetector();
    this.flowDetector = new FlowDetector();
    this.screenshots = [];
    this.currentStep = 0;
    this.delay = options.delay || 1500;
    this.startTime = null;
    // Sin límites de tiempo - priorizar fluidez natural
  }

  async execute(page, config = null) {
    this.startTime = Date.now();
    this.screenshots = [];
    this.currentStep = 0;

    try {
      this.logger.info('🗺️  Iniciando navegación automática...');

      if (config && config.urls && config.urls.length > 0) {
        // Ejecutar scroll en múltiples URLs
        await this.executeMultiplePages(page, config);
      } else if (config && config.steps && config.steps.length > 0) {
        // Ejecutar flujo configurado
        await this.executeConfiguredFlow(page, config);
      } else {
        // Captura inicial y scroll en página actual
        await this.takeScreenshot(page, 'initial');
        await this.executeAutomaticFlow(page);
      }

      this.logger.success(`✅ Navegación completada con ${this.screenshots.length} capturas`);
      return this.screenshots;

    } catch (error) {
      this.logger.error('❌ Error durante navegación:', error.message);
      throw error;
    }
  }

  async executeMultiplePages(page, config) {
    this.logger.info(`🌐 Navegando por ${config.urls.length} páginas con scroll fluido...`);
    this.logger.info('⚡ Priorizando fluidez natural - sin límites de tiempo');
    
    for (let i = 0; i < config.urls.length; i++) {
      const url = config.urls[i];
      this.logger.info(`📄 Visitando página ${i + 1}/${config.urls.length}: ${url}`);
      
      try {
        // Navegar a la URL
        await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
        await this.wait(1000); // Esperar a que cargue completamente
        
        // Hacer scroll completo de la página de forma fluida
        await this.explorePageByScrolling(page);
        
        // Pausa entre páginas
        if (i < config.urls.length - 1) {
          await this.wait(1500);
          await this.takeScreenshot(page, `transition-${i}-to-${i+1}`);
        }
        
      } catch (error) {
        this.logger.warn(`⚠️  Error en página ${url}: ${error.message}`);
        continue;
      }
    }
    
    this.logger.info('✅ Todas las páginas han sido procesadas completamente');
  }

  async executeConfiguredFlow(page, config) {
    this.logger.info(`📋 Ejecutando flujo configurado: ${config.name}`);

    for (const step of config.steps) {
      try {
        await this.executeStep(page, step);
        this.currentStep++;
      } catch (error) {
        this.logger.warn(`⚠️  Error en paso ${this.currentStep}: ${error.message}`);
        // Continuar con el siguiente paso
      }
    }
  }

  async executeAutomaticFlow(page) {
    this.logger.info('🤖 Ejecutando navegación de scroll en páginas específicas...');
    
    // Scroll completo en la página actual
    await this.explorePageByScrolling(page);
  }

  async explorePageByScrolling(page) {
    this.logger.info('📜 Iniciando scroll completo de la página...');
    
    // Captura inicial
    await this.takeScreenshot(page, 'page-top');
    
    // Obtener información de la página
    const pageInfo = await page.evaluate(() => ({
      totalHeight: document.body.scrollHeight,
      viewportHeight: window.innerHeight,
      currentScroll: window.pageYOffset
    }));
    
    this.logger.info(`� Página: ${pageInfo.totalHeight}px total, viewport: ${pageInfo.viewportHeight}px`);
    
    // Si la página es más alta que el viewport, hacer scroll
    if (pageInfo.totalHeight > pageInfo.viewportHeight + 100) {
      const scrollableHeight = pageInfo.totalHeight - pageInfo.viewportHeight;
      await this.smoothScrollToBottom(page, scrollableHeight);
      
      // Pausa al final
      await this.wait(1000);
      await this.takeScreenshot(page, 'page-bottom');
    } else {
      this.logger.info('📄 Página corta, no requiere scroll');
      await this.wait(2000);
      await this.takeScreenshot(page, 'page-complete');
    }
  }

  async smoothScrollToBottom(page, totalScrollDistance) {
    // Scroll ultra fluido - priorizando naturalidad sobre velocidad
    const pixelsPerStep = 2; // Pasos muy pequeños para máxima fluidez
    const scrollSteps = Math.ceil(totalScrollDistance / pixelsPerStep);
    const captureEvery = 3; // Capturar cada 3 pasos para máxima fluidez visual
    
    this.logger.info(`⬇️ Scroll fluido en ${scrollSteps} pasos (${pixelsPerStep}px por paso)`);
    this.logger.info(`📸 Generando ~${Math.ceil(scrollSteps / captureEvery)} capturas para fluidez máxima`);
    
    for (let i = 0; i < scrollSteps; i++) {
      // Scroll suave usando scrollTo para evitar saltos bruscos
      await page.evaluate((targetScroll) => {
        window.scrollTo({
          top: targetScroll,
          behavior: 'auto' // Sin animación para control manual
        });
      }, Math.min(i * pixelsPerStep, totalScrollDistance));
      
      // Capturar cada N pasos para máxima fluidez
      if (i % captureEvery === 0 || i === scrollSteps - 1) {
        await this.takeScreenshot(page, `scroll-down-${Math.floor(i/captureEvery)}`);
      }
      
      // Pausa muy corta para estabilidad pero sin afectar fluidez
      await this.wait(30);
    }
    
    // Asegurar que llegamos al final
    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
    });
    await this.takeScreenshot(page, 'scroll-bottom-final');
  }

  async smoothScrollToTop(page) {
    this.logger.info('⬆️ Regresando al inicio de la página...');
    
    const currentScroll = await page.evaluate(() => window.pageYOffset);
    const scrollSteps = Math.min(15, Math.ceil(currentScroll / 200));
    const stepSize = currentScroll / scrollSteps;
    
    for (let i = 0; i < scrollSteps; i++) {
      await page.evaluate((step) => {
        window.scrollBy(0, -step);
      }, stepSize);
      
      await this.takeScreenshot(page, `scroll-up-${i}`);
      await this.wait(80);
    }
    
    // Asegurar que llegamos al top
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    await this.takeScreenshot(page, 'scroll-top-final');
  }

  async getNavigationElements(page) {
    return await page.evaluate(() => {
      const elements = [];
      
      // Obtener enlaces principales (navegación, botones importantes)
      const links = document.querySelectorAll('a[href]:not([href^="#"]):not([href^="mailto:"]):not([href^="tel:"])');
      const buttons = document.querySelectorAll('button:not([disabled])');
      
      // Filtrar elementos visibles y en viewport
      const allElements = [...links, ...buttons];
      
      allElements.forEach((el, index) => {
        const rect = el.getBoundingClientRect();
        const computedStyle = window.getComputedStyle(el);
        
        // Solo elementos visibles y con tamaño
        if (rect.width > 0 && rect.height > 0 && 
            computedStyle.visibility !== 'hidden' && 
            computedStyle.display !== 'none' &&
            rect.top >= 0 && rect.top < window.innerHeight) {
          
          // Priorizar elementos de navegación
          const isNavigation = el.closest('nav, .nav, .menu, .navbar, header') !== null;
          const isMainButton = el.classList.contains('btn') || el.classList.contains('button') || 
                              el.tagName === 'BUTTON';
          
          elements.push({
            selector: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + 
                     (el.className ? `.${el.className.split(' ')[0]}` : '') + 
                     `:nth-of-type(${index + 1})`,
            text: el.textContent.trim().substring(0, 50),
            href: el.href || null,
            type: el.tagName.toLowerCase(),
            isNavigation: isNavigation,
            isMainButton: isMainButton,
            priority: isNavigation ? 10 : (isMainButton ? 8 : 5)
          });
        }
      });
      
      // Ordenar por prioridad y limitar cantidad
      return elements
        .sort((a, b) => b.priority - a.priority)
        .slice(0, 8); // Máximo 8 elementos por página
    });
  }

  async getAllNavigationElements(page) {
    // Versión mejorada que encuentra MÁS elementos navegables
    return await page.evaluate(() => {
      const elements = [];
      
      // Obtener TODOS los enlaces y botones
      const links = document.querySelectorAll('a[href]:not([href^="#"]):not([href^="mailto:"]):not([href^="tel:"])');
      const buttons = document.querySelectorAll('button:not([disabled])');
      const clickableElements = document.querySelectorAll('[onclick], [role="button"], .btn, .button, .link');
      
      const allElements = [...links, ...buttons, ...clickableElements];
      
      allElements.forEach((el, index) => {
        const rect = el.getBoundingClientRect();
        const computedStyle = window.getComputedStyle(el);
        
        // Elementos visibles (incluso parcialmente fuera del viewport)
        if (rect.width > 5 && rect.height > 5 && 
            computedStyle.visibility !== 'hidden' && 
            computedStyle.display !== 'none') {
          
          // Clasificar elementos por tipo e importancia
          const isNavigation = el.closest('nav, .nav, .menu, .navbar, header, .navigation') !== null;
          const isMainButton = el.classList.contains('btn') || el.classList.contains('button') || 
                              el.tagName === 'BUTTON';
          const isFooterLink = el.closest('footer') !== null;
          const isSocialLink = el.href && (el.href.includes('facebook') || el.href.includes('twitter') || 
                                          el.href.includes('instagram') || el.href.includes('linkedin'));
          
          // Crear selector más robusto
          let selector = el.tagName.toLowerCase();
          if (el.id) {
            selector = `#${el.id}`;
          } else if (el.className) {
            const classes = el.className.split(' ').filter(c => c.length > 0);
            if (classes.length > 0) {
              selector += `.${classes[0]}`;
            }
          }
          selector += `:nth-of-type(${index + 1})`;
          
          elements.push({
            selector: selector,
            text: el.textContent.trim().substring(0, 100),
            href: el.href || null,
            type: el.tagName.toLowerCase(),
            isNavigation: isNavigation,
            isMainButton: isMainButton,
            isFooterLink: isFooterLink,
            isSocialLink: isSocialLink,
            priority: isNavigation ? 10 : 
                     (isMainButton ? 9 : 
                     (isFooterLink ? 3 : 
                     (isSocialLink ? 2 : 6)))
          });
        }
      });
      
      // Ordenar por prioridad pero incluir MÁS elementos
      return elements
        .sort((a, b) => b.priority - a.priority)
        .slice(0, 15); // Aumentar a 15 elementos por página
    });
  }

  async captureFullPageContent(page, depth) {
    // Hacer scroll progresivo para capturar todo el contenido
    const scrollSteps = 3;
    const viewportHeight = await page.evaluate(() => window.innerHeight);
    const totalHeight = await page.evaluate(() => document.body.scrollHeight);
    const scrollAmount = Math.floor((totalHeight - viewportHeight) / scrollSteps);
    
    if (scrollAmount > 100) {
      for (let i = 0; i < scrollSteps; i++) {
        await this.scrollPageWithFrames(page, 'down', scrollAmount);
        await this.takeScreenshot(page, `depth-${depth}-content-${i}`);
      }
      
      // Volver al top
      await page.evaluate(() => window.scrollTo(0, 0));
      await this.takeScreenshot(page, `depth-${depth}-back-to-top`);
    }
  }

  async captureFullPageContentDetailed(page, depth) {
    // Captura mucho más detallada del contenido de la página
    const viewportHeight = await page.evaluate(() => window.innerHeight);
    const totalHeight = await page.evaluate(() => document.body.scrollHeight);
    
    // Más pasos para captura más detallada
    const scrollSteps = Math.min(8, Math.ceil(totalHeight / viewportHeight));
    const scrollAmount = Math.floor((totalHeight - viewportHeight) / scrollSteps);
    
    this.logger.info(`📄 Capturando página completa en ${scrollSteps} secciones`);
    
    if (scrollAmount > 50) {
      for (let i = 0; i < scrollSteps; i++) {
        // Scroll más fluido con más frames
        await this.scrollPageWithFrames(page, 'down', scrollAmount);
        
        // Pausa para ver el contenido
        await this.wait(300);
        await this.takeScreenshot(page, `depth-${depth}-section-${i}`);
      }
      
      // Scroll de vuelta al top con captura fluida
      await this.scrollToTop(page);
      await this.takeScreenshot(page, `depth-${depth}-back-to-top`);
    }
  }

  async scrollToTop(page) {
    // Scroll fluido de vuelta al top
    const currentScroll = await page.evaluate(() => window.pageYOffset);
    const steps = 10;
    const stepSize = currentScroll / steps;
    
    for (let i = 0; i < steps; i++) {
      await page.evaluate((step) => {
        window.scrollBy(0, -step);
      }, stepSize);
      await this.takeScreenshot(page, `scroll-to-top-${i}`);
      await this.wait(50);
    }
  }

  async waitForPageLoad(page) {
    try {
      // Usar el método correcto de Puppeteer
      await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 5000 });
    } catch (error) {
      try {
        // Método alternativo: esperar a que no haya requests activos
        await page.waitForFunction(() => document.readyState === 'complete', { timeout: 3000 });
      } catch (error2) {
        // Si todo falla, esperar un tiempo fijo
        await this.wait(1500);
      }
    }
  }

  async executeStep(page, step) {
    this.logger.info(`🎬 Ejecutando: ${step.description || step.type}`);

    // Captura antes de la acción (solo para pasos importantes)
    if (['click', 'scroll'].includes(step.type)) {
      await this.takeScreenshot(page, `pre-${step.type}-${this.currentStep}`);
    }

    switch (step.type) {
      case 'click':
        await this.clickElement(page, step.selector);
        break;
        
      case 'input':
        await this.inputText(page, step.selector, step.value);
        break;
        
      case 'scroll':
        await this.scrollPageWithFrames(page, step.direction, step.amount);
        break;
        
      case 'hover':
        await this.hoverElement(page, step.selector);
        break;
        
      case 'wait':
        // Reducir waits drasticamente
        await this.wait(Math.min(step.duration || 500, 1000));
        break;
        
      case 'screenshot':
        await this.takeScreenshot(page, step.name || `step-${this.currentStep}`);
        break;
        
      default:
        this.logger.warn(`⚠️  Tipo de paso desconocido: ${step.type}`);
    }

    // Captura después de acciones importantes
    if (['click', 'input'].includes(step.type)) {
      await this.wait(300); // Breve pausa para que se complete la acción
      await this.takeScreenshot(page, `post-${step.type}-${this.currentStep}`);
    }

    // Espera mínima después del paso
    const waitTime = Math.min(step.waitAfter || 800, 1500);
    await this.wait(waitTime);

    // Captura después de la acción
    await this.takeScreenshot(page, `step-${this.currentStep}-${step.type}`);
  }

  async interactWithElement(page, element) {
    try {
      this.logger.info(`🎯 Interactuando con: ${element.type} (${element.selector})`);

      // Asegurar que el elemento esté visible
      await this.ensureElementVisible(page, element.selector);

      switch (element.type) {
        case 'button':
        case 'link':
          await this.clickElement(page, element.selector);
          break;
          
        case 'input':
          if (element.inputType === 'text' || element.inputType === 'email') {
            await this.inputText(page, element.selector, this.generateSampleText(element.inputType));
          }
          break;
          
        case 'select':
          await this.selectOption(page, element.selector);
          break;
          
        case 'checkbox':
        case 'radio':
          await this.clickElement(page, element.selector);
          break;
          
        default:
          await this.clickElement(page, element.selector);
      }

      await this.wait(this.delay);
      await this.takeScreenshot(page, `interaction-${element.type}`);

    } catch (error) {
      this.logger.warn(`⚠️  Error interactuando con elemento: ${error.message}`);
    }
  }

  async clickElement(page, selector) {
    try {
      // Capturar antes del hover
      await this.takeScreenshot(page, 'pre-hover');
      
      // Movimiento natural del mouse hacia el elemento
      await this.naturalMouseMovement(page, selector);
      
      // Hover con capturas progresivas
      await page.hover(selector);
      await this.takeScreenshot(page, 'hover-active');
      
      // Pequeña pausa como lo haría un humano
      await this.wait(200);
      await this.takeScreenshot(page, 'pre-click');
      
      // Click real
      await page.click(selector);
      
      // Capturar inmediatamente después del click
      await this.takeScreenshot(page, 'post-click');
      
      // Esperar a que se procese el click
      await this.wait(300);
      await this.takeScreenshot(page, 'click-processed');
      
      this.logger.debug(`👆 Click en: ${selector}`);
    } catch (error) {
      throw new Error(`No se pudo hacer click en ${selector}: ${error.message}`);
    }
  }

  async naturalMouseMovement(page, selector) {
    try {
      // Obtener posición del elemento
      const elementBox = await page.$(selector);
      if (!elementBox) return;
      
      const box = await elementBox.boundingBox();
      if (!box) return;
      
      // Simular movimiento natural del mouse en varios pasos
      const steps = 5;
      const targetX = box.x + box.width / 2;
      const targetY = box.y + box.height / 2;
      
      // Obtener posición actual del mouse (simulada)
      const currentPos = await page.evaluate(() => ({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2
      }));
      
      // Movimiento progresivo
      for (let i = 1; i <= steps; i++) {
        const progress = i / steps;
        const x = currentPos.x + (targetX - currentPos.x) * progress;
        const y = currentPos.y + (targetY - currentPos.y) * progress;
        
        await page.mouse.move(x, y);
        await this.takeScreenshot(page, `mouse-move-${i}`);
        await this.wait(50); // Muy fluido
      }
    } catch (error) {
      this.logger.debug('Error en movimiento natural del mouse:', error.message);
    }
  }

  async inputText(page, selector, text) {
    try {
      await page.waitForSelector(selector, { timeout: 5000 });
      await page.focus(selector);
      await page.type(selector, text, { delay: 100 });
      this.logger.debug(`⌨️  Texto ingresado en ${selector}: ${text}`);
    } catch (error) {
      throw new Error(`No se pudo ingresar texto en ${selector}: ${error.message}`);
    }
  }

  async hoverElement(page, selector) {
    try {
      await page.waitForSelector(selector, { timeout: 5000 });
      
      // Movimiento natural hacia el elemento
      await this.naturalMouseMovement(page, selector);
      
      // Hover real
      await page.hover(selector);
      await this.takeScreenshot(page, 'hover-effect');
      
      // Mantener hover un momento como lo haría un humano
      await this.wait(400);
      await this.takeScreenshot(page, 'hover-sustained');
      
      this.logger.debug(`🐭 Hover en: ${selector}`);
    } catch (error) {
      throw new Error(`No se pudo hacer hover en ${selector}: ${error.message}`);
    }
  }

  async scrollPage(page, direction = 'down', amount = 500) {
    try {
      const scrollAmount = direction === 'down' ? amount : -amount;
      await page.evaluate((scrollY) => {
        window.scrollBy(0, scrollY);
      }, scrollAmount);
      
      // Esperar a que se complete el scroll
      await this.wait(500);
      this.logger.debug(`📜 Scroll ${direction}: ${amount}px`);
    } catch (error) {
      throw new Error(`Error en scroll: ${error.message}`);
    }
  }

  async scrollPageWithFrames(page, direction = 'down', amount = 500) {
    try {
      const scrollAmount = direction === 'down' ? amount : -amount;
      const steps = 20; // Muchos más pasos para súper fluidez
      const stepSize = scrollAmount / steps;
      
      for (let i = 0; i < steps; i++) {
        await page.evaluate((step) => {
          window.scrollBy(0, step);
        }, stepSize);
        
        // Capturar cada frame del scroll para máxima fluidez
        await this.takeScreenshot(page, `scroll-${direction}-${i}`);
        await this.wait(30); // Muy rápido para fluidez
      }
      
      // Frame final
      await this.wait(200);
      await this.takeScreenshot(page, `scroll-${direction}-final`);
      
      this.logger.debug(`📜 Scroll súper fluido ${direction}: ${amount}px en ${steps} pasos`);
    } catch (error) {
      throw new Error(`Error en scroll súper fluido: ${error.message}`);
    }
  }

  async waitWithFrames(page, duration) {
    // Eliminar este método para evitar waits innecesarios
    // Solo hacer una pausa simple si es absolutamente necesario
    if (duration > 2000) {
      await this.wait(1000); // Máximo 1 segundo de wait
    } else {
      await this.wait(duration / 2); // Reducir a la mitad
    }
  }

  async smartScroll(page) {
    // Scroll inteligente que detecta si hay más contenido
    const hasMoreContent = await page.evaluate(() => {
      const currentScroll = window.pageYOffset;
      const maxScroll = document.body.scrollHeight - window.innerHeight;
      return currentScroll < maxScroll * 0.8; // Si no hemos scrolleado al 80%
    });

    if (hasMoreContent) {
      await this.scrollPage(page, 'down', 300);
      await this.takeScreenshot(page, 'scroll');
    }
  }

  async smartScrollWithFrames(page) {
    // Scroll inteligente con frames para suavidad
    const hasMoreContent = await page.evaluate(() => {
      const currentScroll = window.pageYOffset;
      const maxScroll = document.body.scrollHeight - window.innerHeight;
      return currentScroll < maxScroll * 0.8; // Si no hemos scrolleado al 80%
    });

    if (hasMoreContent) {
      await this.scrollPageWithFrames(page, 'down', 400);
    }
  }

  async selectOption(page, selector) {
    try {
      await page.waitForSelector(selector, { timeout: 5000 });
      
      // Obtener opciones disponibles
      const options = await page.$$eval(`${selector} option`, 
        options => options.map(option => option.value).filter(value => value)
      );
      
      if (options.length > 0) {
        // Seleccionar una opción aleatoria (pero no la primera que suele ser placeholder)
        const selectedOption = options[Math.min(1, options.length - 1)];
        await page.select(selector, selectedOption);
        this.logger.debug(`🔽 Opción seleccionada en ${selector}: ${selectedOption}`);
      }
    } catch (error) {
      throw new Error(`No se pudo seleccionar opción en ${selector}: ${error.message}`);
    }
  }

  async ensureElementVisible(page, selector) {
    try {
      await page.evaluate((sel) => {
        const element = document.querySelector(sel);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, selector);
      await this.wait(500);
    } catch (error) {
      this.logger.warn(`⚠️  Error asegurando visibilidad de ${selector}`);
    }
  }

  async takeScreenshot(page, name) {
    try {
      const timestamp = Date.now();
      const filename = `${timestamp}-${name}.png`;
      const path = require('path');
      const screenshotPath = path.join(process.cwd(), 'temp', 'screenshots', filename);
      
      await page.screenshot({
        path: screenshotPath,
        fullPage: false, // Solo viewport visible para mejor performance
        type: 'png'
      });

      this.screenshots.push({
        path: screenshotPath,
        name,
        timestamp,
        step: this.currentStep
      });

      this.logger.debug(`📸 Screenshot capturado: ${filename}`);
    } catch (error) {
      this.logger.warn(`⚠️  Error capturando screenshot: ${error.message}`);
    }
  }

  selectNextElement(elements) {
    // Priorizar elementos por tipo e importancia
    const priorities = {
      'button': 10,
      'link': 8,
      'input': 6,
      'select': 5,
      'checkbox': 3,
      'radio': 3
    };

    return elements.sort((a, b) => {
      const priorityA = priorities[a.type] || 1;
      const priorityB = priorities[b.type] || 1;
      return priorityB - priorityA;
    })[0];
  }

  generateSampleText(inputType) {
    const samples = {
      'text': 'Texto de ejemplo',
      'email': 'ejemplo@correo.com',
      'search': 'búsqueda',
      'tel': '123456789',
      'url': 'https://ejemplo.com'
    };
    
    return samples[inputType] || 'ejemplo';
  }

  async wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = Navigator;
