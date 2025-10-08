const fs = require('fs-extra');
const path = require('path');
const Logger = require('./Logger');

class Config {
  constructor() {
    this.logger = new Logger();
    this.configCache = new Map();
  }

  static async load(configPath) {
    const instance = new Config();
    return await instance.loadConfig(configPath);
  }

  async loadConfig(configPath) {
    try {
      // Resolver ruta absoluta
      const absolutePath = path.isAbsolute(configPath) 
        ? configPath 
        : path.join(process.cwd(), configPath);

      // Verificar cache
      if (this.configCache.has(absolutePath)) {
        this.logger.debug(`📋 Configuración cargada desde cache: ${configPath}`);
        return this.configCache.get(absolutePath);
      }

      // Verificar que el archivo existe
      if (!(await fs.pathExists(absolutePath))) {
        throw new Error(`Archivo de configuración no encontrado: ${absolutePath}`);
      }

      // Leer y parsear configuración
      const configContent = await fs.readFile(absolutePath, 'utf8');
      let config;

      if (absolutePath.endsWith('.json')) {
        config = JSON.parse(configContent);
      } else if (absolutePath.endsWith('.js')) {
        // Cargar módulo JavaScript
        delete require.cache[require.resolve(absolutePath)]; // Limpiar cache
        config = require(absolutePath);
      } else {
        throw new Error('Formato de configuración no soportado. Usa .json o .js');
      }

      // Validar configuración
      const validatedConfig = await this.validateConfig(config);

      // Guardar en cache
      this.configCache.set(absolutePath, validatedConfig);

      this.logger.success(`✅ Configuración cargada: ${validatedConfig.name || 'Sin nombre'}`);
      return validatedConfig;

    } catch (error) {
      this.logger.error(`❌ Error cargando configuración de ${configPath}:`, error.message);
      throw error;
    }
  }

  async validateConfig(config) {
    const errors = [];

    // Validaciones obligatorias
    if (!config.name) {
      config.name = 'Configuración sin nombre';
    }

    if (!config.url && !config.steps && !config.urls) {
      errors.push('La configuración debe tener al menos una URL, URLs múltiples, o pasos definidos');
    }

    // Validar viewport
    if (config.viewport) {
      if (!config.viewport.width || !config.viewport.height) {
        errors.push('Viewport debe tener width y height definidos');
      }
      if (config.viewport.width < 320 || config.viewport.height < 240) {
        errors.push('Dimensiones de viewport muy pequeñas (mínimo 320x240)');
      }
    } else {
      // Viewport por defecto
      config.viewport = {
        width: 1920,
        height: 1080
      };
    }

    // Validar pasos
    if (config.steps) {
      if (!Array.isArray(config.steps)) {
        errors.push('Los pasos deben ser un array');
      } else {
        config.steps.forEach((step, index) => {
          const stepErrors = this.validateStep(step, index);
          errors.push(...stepErrors);
        });
      }
    }

    // Validar URLs múltiples
    if (config.urls) {
      if (!Array.isArray(config.urls)) {
        errors.push('Las URLs deben ser un array');
      } else if (config.urls.length === 0) {
        errors.push('El array de URLs no puede estar vacío');
      } else {
        config.urls.forEach((url, index) => {
          if (typeof url !== 'string') {
            errors.push(`URL ${index + 1}: debe ser una cadena de texto`);
          } else if (!url.startsWith('http://') && !url.startsWith('https://')) {
            errors.push(`URL ${index + 1}: debe comenzar con http:// o https://`);
          }
        });
      }
    }

    // Validar configuraciones
    if (config.settings) {
      const settingsErrors = this.validateSettings(config.settings);
      errors.push(...settingsErrors);
    } else {
      // Configuraciones por defecto
      config.settings = {
        screenshotDelay: 1500,
        maxDuration: 60,
        skipAnimations: false
      };
    }

    if (errors.length > 0) {
      throw new Error(`Errores de validación en configuración:\n${errors.join('\n')}`);
    }

    return config;
  }

  validateStep(step, index) {
    const errors = [];
    const stepPrefix = `Paso ${index + 1}`;

    if (!step.type) {
      errors.push(`${stepPrefix}: tipo de paso requerido`);
    }

    const validTypes = ['click', 'input', 'scroll', 'hover', 'wait', 'screenshot', 'select'];
    if (step.type && !validTypes.includes(step.type)) {
      errors.push(`${stepPrefix}: tipo '${step.type}' no válido. Tipos válidos: ${validTypes.join(', ')}`);
    }

    // Validaciones específicas por tipo
    switch (step.type) {
      case 'click':
      case 'hover':
      case 'input':
      case 'select':
        if (!step.selector) {
          errors.push(`${stepPrefix}: selector requerido para tipo '${step.type}'`);
        }
        break;

      case 'input':
        if (!step.value) {
          errors.push(`${stepPrefix}: valor requerido para input`);
        }
        break;

      case 'scroll':
        if (!step.direction || !['up', 'down', 'left', 'right'].includes(step.direction)) {
          errors.push(`${stepPrefix}: dirección de scroll inválida`);
        }
        if (step.amount && (typeof step.amount !== 'number' || step.amount < 0)) {
          errors.push(`${stepPrefix}: cantidad de scroll debe ser un número positivo`);
        }
        break;

      case 'wait':
        if (!step.duration || typeof step.duration !== 'number' || step.duration < 0) {
          errors.push(`${stepPrefix}: duración de espera debe ser un número positivo`);
        }
        break;
    }

    return errors;
  }

  validateSettings(settings) {
    const errors = [];

    if (settings.screenshotDelay !== undefined) {
      if (typeof settings.screenshotDelay !== 'number' || settings.screenshotDelay < 0) {
        errors.push('screenshotDelay debe ser un número positivo');
      }
    }

    if (settings.maxDuration !== undefined) {
      if (typeof settings.maxDuration !== 'number' || settings.maxDuration <= 0) {
        errors.push('maxDuration debe ser un número positivo');
      }
    }

    if (settings.skipAnimations !== undefined) {
      if (typeof settings.skipAnimations !== 'boolean') {
        errors.push('skipAnimations debe ser booleano');
      }
    }

    return errors;
  }

  static createTemplate(templateName, options = {}) {
    const templates = {
      basic: {
        name: "Template Básico",
        url: "https://ejemplo.com",
        viewport: {
          width: 1920,
          height: 1080
        },
        steps: [
          {
            type: "screenshot",
            name: "inicial",
            description: "Captura inicial"
          },
          {
            type: "scroll",
            direction: "down",
            amount: 500,
            description: "Scroll hacia abajo"
          },
          {
            type: "wait",
            duration: 2000,
            description: "Esperar carga"
          }
        ],
        settings: {
          screenshotDelay: 1500,
          maxDuration: 30,
          skipAnimations: false
        }
      },

      ecommerce: {
        name: "Template E-commerce",
        url: "https://tienda-ejemplo.com",
        viewport: {
          width: 1920,
          height: 1080
        },
        steps: [
          {
            type: "click",
            selector: ".menu-toggle",
            description: "Abrir menú"
          },
          {
            type: "click",
            selector: ".search-button",
            description: "Abrir búsqueda"
          },
          {
            type: "input",
            selector: "#search-input",
            value: "producto",
            description: "Buscar producto"
          },
          {
            type: "click",
            selector: ".product-card:first-child",
            description: "Ver primer producto"
          },
          {
            type: "scroll",
            direction: "down",
            amount: 800,
            description: "Ver detalles del producto"
          }
        ],
        settings: {
          screenshotDelay: 2000,
          maxDuration: 45,
          skipAnimations: true
        }
      },

      portfolio: {
        name: "Template Portfolio",
        url: "https://portfolio-ejemplo.com",
        viewport: {
          width: 1920,
          height: 1080
        },
        steps: [
          {
            type: "hover",
            selector: ".nav-item:nth-child(2)",
            description: "Hover sobre navegación"
          },
          {
            type: "click",
            selector: ".portfolio-link",
            description: "Ir a portfolio"
          },
          {
            type: "click",
            selector: ".project-thumbnail:first-child",
            description: "Ver primer proyecto"
          },
          {
            type: "scroll",
            direction: "down",
            amount: 600,
            description: "Ver más del proyecto"
          },
          {
            type: "click",
            selector: ".back-button, .close-button",
            description: "Volver atrás"
          }
        ],
        settings: {
          screenshotDelay: 1800,
          maxDuration: 40,
          skipAnimations: false
        }
      }
    };

    const template = templates[templateName];
    if (!template) {
      throw new Error(`Template '${templateName}' no encontrado. Disponibles: ${Object.keys(templates).join(', ')}`);
    }

    // Aplicar opciones personalizadas
    return {
      ...template,
      ...options,
      viewport: { ...template.viewport, ...options.viewport },
      settings: { ...template.settings, ...options.settings }
    };
  }

  static async saveConfig(config, filePath) {
    try {
      const logger = new Logger();
      const absolutePath = path.isAbsolute(filePath) 
        ? filePath 
        : path.join(process.cwd(), filePath);

      // Asegurar que el directorio existe
      await fs.ensureDir(path.dirname(absolutePath));

      // Guardar configuración
      if (absolutePath.endsWith('.json')) {
        await fs.writeFile(absolutePath, JSON.stringify(config, null, 2), 'utf8');
      } else if (absolutePath.endsWith('.js')) {
        const jsContent = `module.exports = ${JSON.stringify(config, null, 2)};`;
        await fs.writeFile(absolutePath, jsContent, 'utf8');
      } else {
        throw new Error('Formato de archivo no soportado. Usa .json o .js');
      }

      logger.success(`✅ Configuración guardada en: ${filePath}`);
      return absolutePath;

    } catch (error) {
      const logger = new Logger();
      logger.error(`❌ Error guardando configuración:`, error.message);
      throw error;
    }
  }

  static async listConfigs(directory = 'configs') {
    try {
      const logger = new Logger();
      const configDir = path.join(process.cwd(), directory);
      
      if (!(await fs.pathExists(configDir))) {
        logger.info(`📁 Directorio de configuraciones no existe: ${directory}`);
        return [];
      }

      const files = await fs.readdir(configDir);
      const configFiles = files.filter(file => 
        file.endsWith('.json') || file.endsWith('.js')
      );

      logger.info(`📋 Configuraciones encontradas en ${directory}:`);
      configFiles.forEach(file => {
        logger.info(`  - ${file}`);
      });

      return configFiles.map(file => path.join(configDir, file));

    } catch (error) {
      const logger = new Logger();
      logger.error('❌ Error listando configuraciones:', error.message);
      return [];
    }
  }

  clearCache() {
    this.configCache.clear();
    this.logger.info('🧹 Cache de configuraciones limpiado');
  }
}

module.exports = Config;
