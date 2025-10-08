const Logger = require('../utils/Logger');
const ElementDetector = require('./ElementDetector');

class FlowDetector {
  constructor(options = {}) {
    this.options = options;
    this.logger = new Logger();
    this.elementDetector = new ElementDetector();
    this.flowHistory = [];
    this.currentFlow = [];
  }

  async detectUserFlow(page, startUrl) {
    try {
      this.logger.info('🗺️  Detectando flujo de usuario natural...');
      
      const flow = {
        startUrl,
        steps: [],
        metadata: {
          detectedAt: new Date().toISOString(),
          pageTitle: await page.title(),
          viewport: await page.viewport()
        }
      };

      // Analizar estructura de la página
      const pageStructure = await this.analyzePageStructure(page);
      flow.structure = pageStructure;

      // Detectar navegación principal
      const mainNavigation = await this.detectMainNavigation(page);
      if (mainNavigation.length > 0) {
        flow.steps.push({
          type: 'navigation',
          description: 'Explorar navegación principal',
          elements: mainNavigation,
          priority: 10
        });
      }

      // Detectar llamadas a la acción principales
      const ctaElements = await this.detectCallsToAction(page);
      if (ctaElements.length > 0) {
        flow.steps.push({
          type: 'cta',
          description: 'Interactuar con llamadas a la acción',
          elements: ctaElements,
          priority: 9
        });
      }

      // Detectar formularios
      const forms = await this.elementDetector.findFormElements(page);
      if (forms.length > 0) {
        flow.steps.push({
          type: 'forms',
          description: 'Completar formularios',
          elements: forms,
          priority: 8
        });
      }

      // Detectar contenido scrolleable
      const scrollableContent = await this.detectScrollableContent(page);
      if (scrollableContent.length > 0) {
        flow.steps.push({
          type: 'scroll',
          description: 'Explorar contenido scrolleable',
          elements: scrollableContent,
          priority: 6
        });
      }

      // Detectar elementos multimedia
      const mediaElements = await this.elementDetector.findMediaElements(page);
      if (mediaElements.length > 0) {
        flow.steps.push({
          type: 'media',
          description: 'Interactuar con contenido multimedia',
          elements: mediaElements,
          priority: 5
        });
      }

      // Ordenar pasos por prioridad
      flow.steps.sort((a, b) => b.priority - a.priority);

      this.logger.success(`✅ Flujo detectado con ${flow.steps.length} tipos de interacciones`);
      return flow;

    } catch (error) {
      this.logger.error('❌ Error detectando flujo de usuario:', error.message);
      throw error;
    }
  }

  async analyzePageStructure(page) {
    try {
      return await page.evaluate(() => {
        const structure = {
          hasHeader: !!document.querySelector('header, .header, .site-header'),
          hasNavigation: !!document.querySelector('nav, .nav, .navigation, .menu'),
          hasFooter: !!document.querySelector('footer, .footer, .site-footer'),
          hasSidebar: !!document.querySelector('.sidebar, .side-nav, .aside'),
          hasModal: !!document.querySelector('.modal, .popup, .overlay'),
          hasCarousel: !!document.querySelector('.carousel, .slider, .swiper'),
          hasForm: !!document.querySelector('form'),
          hasVideo: !!document.querySelector('video, iframe[src*="youtube"], iframe[src*="vimeo"]'),
          sections: []
        };

        // Detectar secciones principales
        const sections = document.querySelectorAll('section, .section, .content-section');
        sections.forEach((section, index) => {
          const sectionData = {
            index,
            id: section.id || `section-${index}`,
            className: section.className,
            hasHeading: !!section.querySelector('h1, h2, h3, h4, h5, h6'),
            hasImages: !!section.querySelector('img'),
            hasButtons: !!section.querySelector('button, .btn, .button'),
            hasLinks: !!section.querySelector('a[href]'),
            textLength: section.textContent?.trim().length || 0
          };
          structure.sections.push(sectionData);
        });

        return structure;
      });
    } catch (error) {
      this.logger.warn('⚠️  Error analizando estructura de página');
      return {};
    }
  }

  async detectMainNavigation(page) {
    try {
      return await page.evaluate(() => {
        const navElements = [];
        
        // Buscar elementos de navegación principales
        const navSelectors = [
          'nav a',
          '.nav a',
          '.navigation a',
          '.menu a',
          '.main-menu a',
          '.primary-nav a',
          'header a',
          '.navbar a'
        ];

        navSelectors.forEach(selector => {
          const elements = document.querySelectorAll(selector);
          elements.forEach(element => {
            const rect = element.getBoundingClientRect();
            const style = window.getComputedStyle(element);
            
            if (rect.width > 0 && rect.height > 0 && 
                style.display !== 'none' && 
                element.href && 
                !element.href.startsWith('javascript:')) {
              
              navElements.push({
                type: 'navigation',
                selector: element.id ? `#${element.id}` : `a[href="${element.href}"]`,
                text: element.textContent?.trim() || '',
                href: element.href,
                isExternal: !element.href.includes(window.location.hostname),
                priority: 8
              });
            }
          });
        });

        // Filtrar duplicados y elementos externos
        const unique = navElements.filter((element, index, self) => 
          !element.isExternal &&
          index === self.findIndex(e => e.href === element.href)
        );

        return unique.slice(0, 10); // Máximo 10 elementos de navegación
      });
    } catch (error) {
      this.logger.warn('⚠️  Error detectando navegación principal');
      return [];
    }
  }

  async detectCallsToAction(page) {
    try {
      return await page.evaluate(() => {
        const ctaElements = [];
        
        // Palabras clave que indican CTA
        const ctaKeywords = [
          'comprar', 'buy', 'purchase', 'order',
          'registrar', 'register', 'signup', 'sign up',
          'contactar', 'contact', 'get in touch',
          'descargar', 'download',
          'suscribir', 'subscribe',
          'empezar', 'start', 'begin',
          'prueba', 'trial', 'demo',
          'cotizar', 'quote',
          'reservar', 'book',
          'solicitar', 'request'
        ];

        // Buscar botones y enlaces con texto de CTA
        const buttons = document.querySelectorAll('button, .btn, .button, a.cta, .call-to-action');
        buttons.forEach(button => {
          const text = button.textContent?.toLowerCase().trim() || '';
          const rect = button.getBoundingClientRect();
          const style = window.getComputedStyle(button);
          
          if (rect.width > 0 && rect.height > 0 && style.display !== 'none') {
            const isCTA = ctaKeywords.some(keyword => text.includes(keyword));
            const isProminent = rect.width > 120 || rect.height > 40;
            const hasCtaClass = button.className.toLowerCase().includes('cta') ||
                               button.className.toLowerCase().includes('primary') ||
                               button.className.toLowerCase().includes('main');
            
            if (isCTA || isProminent || hasCtaClass) {
              ctaElements.push({
                type: 'cta',
                selector: button.id ? `#${button.id}` : 
                         button.className ? `.${button.className.split(' ')[0]}` :
                         button.tagName.toLowerCase(),
                text: button.textContent?.trim() || '',
                href: button.href || '',
                priority: isCTA ? 10 : isProminent ? 8 : 6
              });
            }
          }
        });

        return ctaElements.sort((a, b) => b.priority - a.priority).slice(0, 5);
      });
    } catch (error) {
      this.logger.warn('⚠️  Error detectando llamadas a la acción');
      return [];
    }
  }

  async detectScrollableContent(page) {
    try {
      return await page.evaluate(() => {
        const scrollableAreas = [];
        
        // Verificar si la página principal es scrolleable
        const bodyHeight = document.body.scrollHeight;
        const windowHeight = window.innerHeight;
        
        if (bodyHeight > windowHeight * 1.5) {
          scrollableAreas.push({
            type: 'page-scroll',
            target: 'body',
            totalHeight: bodyHeight,
            viewportHeight: windowHeight,
            priority: 7
          });
        }

        // Buscar contenedores scrolleables específicos
        const containers = document.querySelectorAll('*');
        containers.forEach(container => {
          const style = window.getComputedStyle(container);
          const hasVerticalScroll = container.scrollHeight > container.clientHeight;
          const hasHorizontalScroll = container.scrollWidth > container.clientWidth;
          
          if ((hasVerticalScroll || hasHorizontalScroll) && 
              (style.overflow === 'auto' || style.overflow === 'scroll' ||
               style.overflowY === 'auto' || style.overflowY === 'scroll' ||
               style.overflowX === 'auto' || style.overflowX === 'scroll')) {
            
            scrollableAreas.push({
              type: 'container-scroll',
              selector: container.id ? `#${container.id}` : 
                       container.className ? `.${container.className.split(' ')[0]}` :
                       container.tagName.toLowerCase(),
              scrollHeight: container.scrollHeight,
              scrollWidth: container.scrollWidth,
              clientHeight: container.clientHeight,
              clientWidth: container.clientWidth,
              direction: hasVerticalScroll ? 'vertical' : 'horizontal',
              priority: 5
            });
          }
        });

        return scrollableAreas;
      });
    } catch (error) {
      this.logger.warn('⚠️  Error detectando contenido scrolleable');
      return [];
    }
  }

  async detectUserJourney(page, maxSteps = 10) {
    try {
      this.logger.info('🚶 Detectando journey típico de usuario...');
      
      const journey = [];
      let currentStep = 1;

      // Paso 1: Landing/Entrada
      journey.push({
        step: currentStep++,
        type: 'landing',
        description: 'Usuario llega a la página',
        actions: ['screenshot', 'wait:2000'],
        priority: 10
      });

      // Paso 2: Exploración inicial (scroll para ver contenido)
      const hasScrollableContent = await this.hasSignificantScrollableContent(page);
      if (hasScrollableContent) {
        journey.push({
          step: currentStep++,
          type: 'exploration',
          description: 'Explorar contenido principal',
          actions: ['scroll:down:500', 'wait:1500', 'screenshot'],
          priority: 9
        });
      }

      // Paso 3: Navegación principal
      const mainNav = await this.detectMainNavigation(page);
      if (mainNav.length > 0) {
        journey.push({
          step: currentStep++,
          type: 'navigation',
          description: 'Explorar navegación',
          actions: [`hover:${mainNav[0].selector}`, 'wait:1000', 'screenshot'],
          priority: 8
        });
      }

      // Paso 4: Interacción con elementos destacados
      const ctaElements = await this.detectCallsToAction(page);
      if (ctaElements.length > 0) {
        journey.push({
          step: currentStep++,
          type: 'interaction',
          description: 'Interactuar con elemento principal',
          actions: [`click:${ctaElements[0].selector}`, 'wait:2000', 'screenshot'],
          priority: 9
        });
      }

      // Paso 5: Formularios si existen
      const forms = await this.elementDetector.findFormElements(page);
      if (forms.length > 0 && forms[0].fields.length > 0) {
        const firstField = forms[0].fields[0];
        journey.push({
          step: currentStep++,
          type: 'form',
          description: 'Interactuar con formulario',
          actions: [
            `click:${firstField.selector}`,
            `input:${firstField.selector}:${this.getSampleInput(firstField.type)}`,
            'wait:1000',
            'screenshot'
          ],
          priority: 7
        });
      }

      // Paso 6: Exploración adicional
      if (currentStep <= maxSteps) {
        journey.push({
          step: currentStep++,
          type: 'exploration',
          description: 'Exploración adicional del contenido',
          actions: ['scroll:down:800', 'wait:1500', 'screenshot'],
          priority: 6
        });
      }

      this.logger.success(`✅ Journey detectado con ${journey.length} pasos`);
      return journey;

    } catch (error) {
      this.logger.error('❌ Error detectando journey de usuario:', error.message);
      return [];
    }
  }

  async hasSignificantScrollableContent(page) {
    try {
      return await page.evaluate(() => {
        const bodyHeight = document.body.scrollHeight;
        const windowHeight = window.innerHeight;
        return bodyHeight > windowHeight * 1.3; // 30% más que la altura de la ventana
      });
    } catch (error) {
      return false;
    }
  }

  getSampleInput(inputType) {
    const samples = {
      'text': 'Texto de ejemplo',
      'email': 'usuario@ejemplo.com',
      'tel': '123456789',
      'url': 'https://ejemplo.com',
      'search': 'búsqueda',
      'password': 'password123',
      'number': '123',
      'date': '2024-01-01'
    };
    
    return samples[inputType] || 'ejemplo';
  }

  async optimizeFlowForDemo(flow, timeLimit = 60) {
    try {
      this.logger.info(`⚡ Optimizando flujo para demo de ${timeLimit}s...`);
      
      // Calcular tiempo estimado por paso
      const estimatedTimePerStep = 3; // 3 segundos por paso en promedio
      const maxSteps = Math.floor(timeLimit / estimatedTimePerStep);
      
      // Filtrar y priorizar pasos más importantes
      const optimizedSteps = flow.steps
        .sort((a, b) => b.priority - a.priority)
        .slice(0, maxSteps);

      // Ajustar timings para que quepan en el tiempo límite
      const totalSteps = optimizedSteps.length;
      const timePerStep = Math.max(2, timeLimit / totalSteps);
      
      optimizedSteps.forEach(step => {
        step.estimatedDuration = timePerStep;
        
        // Reducir waits si es necesario
        if (step.actions) {
          step.actions = step.actions.map(action => {
            if (action.startsWith('wait:')) {
              const waitTime = Math.min(2000, parseInt(action.split(':')[1]));
              return `wait:${waitTime}`;
            }
            return action;
          });
        }
      });

      this.logger.success(`✅ Flujo optimizado: ${optimizedSteps.length} pasos en ~${timeLimit}s`);
      
      return {
        ...flow,
        steps: optimizedSteps,
        optimization: {
          originalSteps: flow.steps.length,
          optimizedSteps: optimizedSteps.length,
          timeLimit,
          estimatedDuration: totalSteps * timePerStep
        }
      };

    } catch (error) {
      this.logger.error('❌ Error optimizando flujo:', error.message);
      return flow;
    }
  }

  recordFlowStep(step) {
    this.currentFlow.push({
      ...step,
      timestamp: Date.now()
    });
  }

  saveFlowHistory(flow) {
    this.flowHistory.push({
      ...flow,
      completedAt: new Date().toISOString(),
      steps: this.currentFlow.slice()
    });
    
    this.currentFlow = []; // Reset para el próximo flujo
  }

  getFlowHistory() {
    return this.flowHistory.slice(); // Retornar copia
  }

  clearHistory() {
    this.flowHistory = [];
    this.currentFlow = [];
    this.logger.info('🧹 Historial de flujos limpiado');
  }
}

module.exports = FlowDetector;
