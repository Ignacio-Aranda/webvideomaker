const Logger = require('../utils/Logger');

class ElementDetector {
  constructor(options = {}) {
    this.options = options;
    this.logger = new Logger();
    this.visitedElements = new Set();
  }

  async findInteractiveElements(page) {
    try {
      this.logger.debug('🔍 Buscando elementos interactivos...');

      const elements = await page.evaluate(() => {
        const interactiveElements = [];
        
        // Función para verificar si un elemento es visible
        const isVisible = (element) => {
          const style = window.getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          
          return style.display !== 'none' && 
                 style.visibility !== 'hidden' && 
                 style.opacity !== '0' &&
                 rect.width > 0 && 
                 rect.height > 0 &&
                 rect.top < window.innerHeight &&
                 rect.bottom > 0;
        };

        // Función para generar selector único
        const generateSelector = (element) => {
          if (element.id) {
            return `#${element.id}`;
          }
          
          let selector = element.tagName.toLowerCase();
          
          if (element.className) {
            const validClasses = element.className.split(' ')
              .filter(cls => cls && !cls.includes(' ') && !/^\d/.test(cls))
              .slice(0, 3); // Máximo 3 clases para evitar selectores muy largos
            
            if (validClasses.length > 0) {
              selector += '.' + validClasses.join('.');
            }
          }

          // Agregar atributos únicos si están disponibles
          if (element.getAttribute('data-testid')) {
            selector += `[data-testid="${element.getAttribute('data-testid')}"]`;
          } else if (element.getAttribute('data-id')) {
            selector += `[data-id="${element.getAttribute('data-id')}"]`;
          }

          // Si aún no es único, agregar nth-child
          const parent = element.parentElement;
          if (parent) {
            const siblings = Array.from(parent.children).filter(
              child => child.tagName === element.tagName && 
                      child.className === element.className
            );
            
            if (siblings.length > 1) {
              const index = siblings.indexOf(element);
              selector += `:nth-child(${index + 1})`;
            }
          }

          return selector;
        };

        // Detectar botones
        const buttons = document.querySelectorAll('button, .btn, .button, [role="button"]');
        buttons.forEach(button => {
          if (isVisible(button)) {
            interactiveElements.push({
              type: 'button',
              selector: generateSelector(button),
              text: button.textContent?.trim().substring(0, 50) || '',
              priority: 10,
              element: button.tagName.toLowerCase()
            });
          }
        });

        // Detectar enlaces
        const links = document.querySelectorAll('a[href]');
        links.forEach(link => {
          if (isVisible(link) && link.href && !link.href.startsWith('javascript:')) {
            interactiveElements.push({
              type: 'link',
              selector: generateSelector(link),
              text: link.textContent?.trim().substring(0, 50) || '',
              href: link.href,
              priority: 8,
              element: 'a'
            });
          }
        });

        // Detectar inputs
        const inputs = document.querySelectorAll('input, textarea');
        inputs.forEach(input => {
          if (isVisible(input) && !input.disabled && !input.readOnly) {
            const inputType = input.type || 'text';
            interactiveElements.push({
              type: 'input',
              inputType: inputType,
              selector: generateSelector(input),
              placeholder: input.placeholder || '',
              priority: inputType === 'submit' ? 9 : 6,
              element: input.tagName.toLowerCase()
            });
          }
        });

        // Detectar selects
        const selects = document.querySelectorAll('select');
        selects.forEach(select => {
          if (isVisible(select) && !select.disabled) {
            interactiveElements.push({
              type: 'select',
              selector: generateSelector(select),
              optionsCount: select.options.length,
              priority: 5,
              element: 'select'
            });
          }
        });

        // Detectar checkboxes y radios
        const checkboxes = document.querySelectorAll('input[type="checkbox"], input[type="radio"]');
        checkboxes.forEach(checkbox => {
          if (isVisible(checkbox) && !checkbox.disabled) {
            interactiveElements.push({
              type: checkbox.type,
              selector: generateSelector(checkbox),
              checked: checkbox.checked,
              priority: 3,
              element: 'input'
            });
          }
        });

        // Detectar elementos con eventos click
        const clickableElements = document.querySelectorAll('[onclick], .clickable, .click');
        clickableElements.forEach(element => {
          if (isVisible(element)) {
            interactiveElements.push({
              type: 'clickable',
              selector: generateSelector(element),
              text: element.textContent?.trim().substring(0, 50) || '',
              priority: 4,
              element: element.tagName.toLowerCase()
            });
          }
        });

        // Detectar elementos de navegación
        const navElements = document.querySelectorAll('nav a, .nav a, .menu a, .navigation a');
        navElements.forEach(navElement => {
          if (isVisible(navElement) && navElement.href) {
            interactiveElements.push({
              type: 'navigation',
              selector: generateSelector(navElement),
              text: navElement.textContent?.trim().substring(0, 50) || '',
              href: navElement.href,
              priority: 7,
              element: 'a'
            });
          }
        });

        // Detectar elementos con data-toggle o similar (Bootstrap, etc.)
        const toggleElements = document.querySelectorAll('[data-toggle], [data-bs-toggle], .toggle');
        toggleElements.forEach(toggle => {
          if (isVisible(toggle)) {
            interactiveElements.push({
              type: 'toggle',
              selector: generateSelector(toggle),
              text: toggle.textContent?.trim().substring(0, 50) || '',
              priority: 6,
              element: toggle.tagName.toLowerCase()
            });
          }
        });

        // Detectar sliders y carousels
        const sliders = document.querySelectorAll('.slider, .carousel, .swiper, [role="slider"]');
        sliders.forEach(slider => {
          if (isVisible(slider)) {
            // Buscar controles del slider
            const controls = slider.querySelectorAll('.next, .prev, .arrow, .control, [data-slide]');
            controls.forEach(control => {
              if (isVisible(control)) {
                interactiveElements.push({
                  type: 'slider-control',
                  selector: generateSelector(control),
                  text: control.textContent?.trim() || 'Control',
                  priority: 5,
                  element: control.tagName.toLowerCase()
                });
              }
            });
          }
        });

        return interactiveElements;
      });

      // Filtrar elementos duplicados y ya visitados
      const uniqueElements = this.filterUniqueElements(elements);
      
      this.logger.debug(`🎯 Encontrados ${uniqueElements.length} elementos interactivos únicos`);
      
      return uniqueElements;

    } catch (error) {
      this.logger.error('❌ Error detectando elementos interactivos:', error.message);
      return [];
    }
  }

  filterUniqueElements(elements) {
    const seen = new Set();
    const filtered = [];

    elements.forEach(element => {
      // Crear clave única basada en selector y tipo
      const key = `${element.type}-${element.selector}`;
      
      if (!seen.has(key) && !this.visitedElements.has(key)) {
        seen.add(key);
        filtered.push(element);
      }
    });

    // Ordenar por prioridad (mayor prioridad primero)
    return filtered.sort((a, b) => b.priority - a.priority);
  }

  async findFormElements(page) {
    try {
      this.logger.debug('📝 Buscando formularios...');

      return await page.evaluate(() => {
        const forms = [];
        const formElements = document.querySelectorAll('form');

        formElements.forEach((form, index) => {
          const formData = {
            selector: form.id ? `#${form.id}` : `form:nth-child(${index + 1})`,
            action: form.action || '',
            method: form.method || 'GET',
            fields: []
          };

          // Encontrar todos los campos del formulario
          const inputs = form.querySelectorAll('input, textarea, select');
          inputs.forEach(input => {
            if (input.type !== 'hidden') {
              formData.fields.push({
                type: input.type || 'text',
                name: input.name || '',
                selector: input.id ? `#${input.id}` : `[name="${input.name}"]`,
                required: input.required,
                placeholder: input.placeholder || ''
              });
            }
          });

          if (formData.fields.length > 0) {
            forms.push(formData);
          }
        });

        return forms;
      });

    } catch (error) {
      this.logger.error('❌ Error detectando formularios:', error.message);
      return [];
    }
  }

  async findMediaElements(page) {
    try {
      this.logger.debug('🎬 Buscando elementos multimedia...');

      return await page.evaluate(() => {
        const mediaElements = [];

        // Videos
        const videos = document.querySelectorAll('video');
        videos.forEach(video => {
          const rect = video.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            mediaElements.push({
              type: 'video',
              selector: video.id ? `#${video.id}` : 'video',
              hasControls: video.controls,
              autoplay: video.autoplay,
              muted: video.muted
            });
          }
        });

        // Iframes (pueden contener videos o contenido interactivo)
        const iframes = document.querySelectorAll('iframe');
        iframes.forEach(iframe => {
          const rect = iframe.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            mediaElements.push({
              type: 'iframe',
              selector: iframe.id ? `#${iframe.id}` : 'iframe',
              src: iframe.src || '',
              title: iframe.title || ''
            });
          }
        });

        return mediaElements;
      });

    } catch (error) {
      this.logger.error('❌ Error detectando elementos multimedia:', error.message);
      return [];
    }
  }

  async findScrollableAreas(page) {
    try {
      this.logger.debug('📜 Buscando áreas scrolleables...');

      return await page.evaluate(() => {
        const scrollableAreas = [];

        const allElements = document.querySelectorAll('*');
        allElements.forEach(element => {
          const style = window.getComputedStyle(element);
          const hasScrollbar = element.scrollHeight > element.clientHeight ||
                              element.scrollWidth > element.clientWidth;

          if (hasScrollbar && 
              (style.overflow === 'auto' || 
               style.overflow === 'scroll' ||
               style.overflowY === 'auto' ||
               style.overflowY === 'scroll')) {
            
            scrollableAreas.push({
              type: 'scrollable',
              selector: element.id ? `#${element.id}` : element.tagName.toLowerCase(),
              scrollHeight: element.scrollHeight,
              clientHeight: element.clientHeight,
              direction: element.scrollWidth > element.clientWidth ? 'horizontal' : 'vertical'
            });
          }
        });

        return scrollableAreas;
      });

    } catch (error) {
      this.logger.error('❌ Error detectando áreas scrolleables:', error.message);
      return [];
    }
  }

  markAsVisited(element) {
    const key = `${element.type}-${element.selector}`;
    this.visitedElements.add(key);
    this.logger.debug(`✅ Marcado como visitado: ${key}`);
  }

  clearVisited() {
    this.visitedElements.clear();
    this.logger.debug('🧹 Lista de elementos visitados limpiada');
  }

  async waitForElement(page, selector, timeout = 5000) {
    try {
      await page.waitForSelector(selector, { 
        visible: true, 
        timeout 
      });
      return true;
    } catch (error) {
      this.logger.warn(`⚠️  Elemento no encontrado en ${timeout}ms: ${selector}`);
      return false;
    }
  }

  async isElementVisible(page, selector) {
    try {
      return await page.evaluate((sel) => {
        const element = document.querySelector(sel);
        if (!element) return false;

        const style = window.getComputedStyle(element);
        const rect = element.getBoundingClientRect();

        return style.display !== 'none' && 
               style.visibility !== 'hidden' && 
               style.opacity !== '0' &&
               rect.width > 0 && 
               rect.height > 0;
      }, selector);
    } catch (error) {
      return false;
    }
  }

  async getElementPriority(page, element) {
    try {
      return await page.evaluate((el) => {
        const element = document.querySelector(el.selector);
        if (!element) return 0;

        let priority = el.priority || 1;

        // Aumentar prioridad para elementos comunes de UI
        if (element.textContent) {
          const text = element.textContent.toLowerCase();
          if (text.includes('menu') || text.includes('nav')) priority += 2;
          if (text.includes('button') || text.includes('click')) priority += 1;
          if (text.includes('submit') || text.includes('send')) priority += 3;
        }

        // Aumentar prioridad para elementos grandes
        const rect = element.getBoundingClientRect();
        if (rect.width > 200 || rect.height > 50) priority += 1;

        // Reducir prioridad para elementos muy pequeños
        if (rect.width < 30 && rect.height < 30) priority -= 2;

        return Math.max(0, priority);
      }, element);
    } catch (error) {
      return element.priority || 1;
    }
  }
}

module.exports = ElementDetector;
