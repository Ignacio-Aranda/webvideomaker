#!/usr/bin/env node

const { program } = require('commander');
const chalk = require('chalk');
const ora = require('ora');
const path = require('path');
const fs = require('fs-extra');

const Browser = require('./core/Browser');
const Navigator = require('./core/Navigator');
const Recorder = require('./core/Recorder');
const VideoMaker = require('./core/VideoMaker');
const Logger = require('./utils/Logger');
const Config = require('./utils/Config');

class WebVideoMaker {
  constructor(options = {}) {
    this.options = {
      url: options.url,
      output: options.output || 'walkthrough',
      config: options.config,
      duration: options.duration || 60,
      delay: options.delay || 1500,
      quality: options.quality || 'medium',
      format: options.format || 'mp4',
      resolution: options.resolution || '1920x1080',
      ...options
    };

    this.logger = new Logger();
    this.browser = null;
    this.navigator = null;
    this.recorder = null;
    this.videoMaker = null;
  }

  async initialize() {
    this.logger.info('🚀 Inicializando WebVideoMaker...');
    
    await this.checkSystemDependencies();
    await this.setupDirectories();
    
    this.browser = new Browser(this.options);
    this.navigator = new Navigator(this.options);
    this.recorder = new Recorder(this.options);
    this.videoMaker = new VideoMaker(this.options);
    
    this.logger.success('✅ Inicialización completada');
  }

  async checkSystemDependencies() {
    const spinner = ora('Verificando dependencias del sistema...').start();
    
    try {
      // Verificar FFmpeg
      const { execSync } = require('child_process');
      execSync('ffmpeg -version', { stdio: 'ignore' });
      spinner.succeed('FFmpeg encontrado');
    } catch (error) {
      spinner.fail('FFmpeg no encontrado');
      throw new Error('FFmpeg es requerido para generar videos. Instálalo con: sudo apt install ffmpeg');
    }
  }

  async setupDirectories() {
    const dirs = ['output', 'temp', 'temp/screenshots'];
    
    for (const dir of dirs) {
      await fs.ensureDir(path.join(process.cwd(), dir));
    }
  }

  async generate() {
    const startTime = Date.now();
    let page = null;
    
    try {
      // Cargar configuración primero para determinar el mensaje
      let config = null;
      if (this.options.config) {
        config = await Config.load(this.options.config);
      }
      
      // Mostrar mensaje apropiado
      if (config && config.urls && config.urls.length > 0) {
        this.logger.info(`🌐 Generando walkthrough para ${config.urls.length} páginas:`);
        config.urls.forEach((url, index) => {
          this.logger.info(`   ${index + 1}. ${chalk.cyan(url)}`);
        });
      } else {
        this.logger.info(`🌐 Generando walkthrough para: ${chalk.cyan(this.options.url)}`);
      }
      
      // Paso 1: Inicializar navegador
      const browserSpinner = ora('Iniciando navegador headless...').start();
      await this.browser.launch();
      page = await this.browser.newPage();
      browserSpinner.succeed('Navegador iniciado');
      
      // Paso 2: La configuración ya fue cargada arriba
      if (this.options.config && !config) {
        const configSpinner = ora('Cargando configuración...').start();
        config = await Config.load(this.options.config);
        configSpinner.succeed(`Configuración cargada: ${config.name}`);
      }
      
      // Paso 3: Navegar según la configuración
      const navSpinner = ora('Navegando a la página...').start();
      
      if (config && config.urls && config.urls.length > 0) {
        // Para múltiples URLs, el Navigator manejará la navegación
        this.logger.info(`🌐 Generando walkthrough para ${config.urls.length} páginas`);
      } else {
        // Para URL única, navegar directamente
        await page.goto(this.options.url, { 
          waitUntil: 'networkidle2',
          timeout: 30000 
        });
      }
      navSpinner.succeed('Página cargada');
      
      // Paso 4: Inicializar grabación
      const recSpinner = ora('Inicializando grabación...').start();
      await this.recorder.initialize(page);
      recSpinner.succeed('Grabación iniciada');
      
      // Paso 5: Ejecutar navegación
      const walkSpinner = ora('Ejecutando walkthrough...').start();
      const screenshots = await this.navigator.execute(page, config);
      walkSpinner.succeed(`Walkthrough completado (${screenshots.length} capturas)`);
      
      // Paso 6: Generar video
      const videoSpinner = ora('Generando video...').start();
      const videoPath = await this.videoMaker.create(screenshots, this.options.output);
      videoSpinner.succeed(`Video generado: ${chalk.green(videoPath)}`);
      
      // La limpieza de archivos temporales ahora es automática en VideoMaker
      
      const duration = ((Date.now() - startTime) / 1000).toFixed(2);
      this.logger.success(`🎉 Walkthrough generado exitosamente en ${duration}s`);
      this.logger.info(`📁 Archivo: ${chalk.cyan(videoPath)}`);
      
      return videoPath;
      
    } catch (error) {
      this.logger.error('❌ Error durante la generación:', error.message);
      throw error;
    } finally {
      if (page) await page.close();
      if (this.browser) await this.browser.close();
    }
  }

  // El método cleanup ahora se maneja automáticamente en VideoMaker
  // para eliminar archivos temporales solo después de una generación exitosa
}

// CLI Interface
if (require.main === module) {
  program
    .name('webvideomaker')
    .description('Herramienta automatizada para generar videos de walkthrough de plantillas web')
    .version('1.0.0');

  program
    .command('generate')
    .alias('gen')
    .description('Generar walkthrough de una URL')
    .requiredOption('-u, --url <url>', 'URL del sitio web a recorrer')
    .option('-o, --output <name>', 'Nombre del archivo de salida', 'walkthrough')
    .option('-c, --config <path>', 'Archivo de configuración JSON')
    .option('-d, --duration <seconds>', 'Duración máxima en segundos', '60')
    .option('--delay <ms>', 'Delay entre interacciones en ms', '1500')
    .option('--quality <level>', 'Calidad del video (low|medium|high)', 'medium')
    .option('--format <format>', 'Formato de salida (mp4|webm)', 'mp4')
    .option('--resolution <res>', 'Resolución del video', '1920x1080')
    .action(async (options) => {
      try {
        const generator = new WebVideoMaker(options);
        await generator.initialize();
        await generator.generate();
      } catch (error) {
        console.error(chalk.red('Error:'), error.message);
        process.exit(1);
      }
    });

  program.parse();
}

module.exports = WebVideoMaker;
