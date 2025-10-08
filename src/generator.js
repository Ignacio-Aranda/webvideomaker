#!/usr/bin/env node

const WebVideoMaker = require('./index');

// Este archivo es el punto de entrada para el comando npm run generate
async function main() {
  const args = process.argv.slice(2);
  
  // Si no hay argumentos, mostrar ayuda
  if (args.length === 0) {
    console.log(`
🎥 WebVideoMaker

Uso:
  npm run generate -- --url "https://example.com" --output "mi-walkthrough"
  npm run generate -- --config "configs/mi-config.json" --output "mi-walkthrough"

Opciones:
  --url, -u      URL del sitio web (requerido si no usas --config)
  --output, -o   Nombre del archivo de salida
  --config, -c   Archivo de configuración JSON con URLs múltiples
  --delay        Delay entre interacciones en ms
  --quality      Calidad del video (low|medium|high)
  --format       Formato de salida (mp4|webm)
  --resolution   Resolución del video

Ejemplos:
  npm run generate -- --url "https://example.com" --output "demo"
  npm run generate -- --url "https://example.com" --config "configs/template.json"
    `);
    process.exit(0);
  }

  // Parsear argumentos manualmente para compatibilidad
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i].replace(/^--?/, '');
    const value = args[i + 1];
    
    switch (key) {
      case 'url':
      case 'u':
        options.url = value;
        break;
      case 'output':
      case 'o':
        options.output = value;
        break;
      case 'config':
      case 'c':
        options.config = value;
        break;
      case 'delay':
        options.delay = parseInt(value);
        break;
      case 'quality':
        options.quality = value;
        break;
      case 'format':
        options.format = value;
        break;
      case 'resolution':
        options.resolution = value;
        break;
    }
  }

  if (!options.url && !options.config) {
    console.error('❌ Error: Se requiere una URL (--url) o un archivo de configuración (--config)');
    process.exit(1);
  }

  try {
    const generator = new WebVideoMaker(options);
    await generator.initialize();
    await generator.generate();
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch(console.error);
}
