# WebVideoMaker

**WebVideoMaker** es una herramienta automatizada para generar videos fluidos de navegación web (walkthroughs) usando Puppeteer y FFmpeg. Crea videos de alta calidad con marcas de agua personalizadas y limpieza automática de archivos temporales.

## 🚀 Características

- **Videos ultra-fluidos**: Generación a 45-60 FPS con scrolling suave de 5px
- **Marca de agua personalizada**: "Recorded with WebVideoMaker by Ignacio Aranda"
- **Limpieza automática**: Eliminación automática de archivos temporales tras la generación
- **Configuración JSON**: Sistema flexible de configuración para múltiples sitios web
- **Método de respaldo**: Sistema alternativo de generación para máxima compatibilidad
- **Calidad optimizada**: Videos 1920x1080 con compresión inteligente

## 📋 Requisitos del Sistema

### Sistema Operativo
- **Linux** (Ubuntu 18.04+, Fedora 28+, Debian 9+, CentOS 7+)

### Dependencias del Sistema
```bash
# Ubuntu/Debian
sudo apt update
sudo apt install -y nodejs npm ffmpeg

# Fedora
sudo dnf install -y nodejs npm ffmpeg

# CentOS/RHEL
sudo yum install -y nodejs npm ffmpeg
```

## ⚡ Instalación Rápida

### 1. Clonar el repositorio
```bash
git clone https://github.com/Ignacio-Aranda/webvideomaker.git
cd webvideomaker
```

### 2. Instalar dependencias
```bash
npm install
```

### 3. Hacer ejecutable globalmente (opcional)
```bash
npm link
```

### 4. Verificar instalación
```bash
webvideomaker --version
```

## 🎯 Uso Rápido

### Ejecutar con configuración existente
```bash
# Usar configuración de ejemplo
node src/index.js configs/ejemplo.json

# O si instalaste globalmente
webvideomaker configs/ejemplo.json
```

### Crear tu propia configuración
```bash
cp configs/ejemplo.json configs/mi-sitio.json
# Editar mi-sitio.json con tu URL y pasos
webvideomaker configs/mi-sitio.json
```

## 📄 Formato de Configuración

WebVideoMaker usa configuraciones JSON simples para el scroll automático:

```json
{
  "name": "Ejemplo Simple",
  "url": "https://example.com",
  "description": "Configuración de ejemplo básica para WebVideoMaker",
  "viewport": {
    "width": 1920,
    "height": 1080
  },
  "settings": {
    "screenshotDelay": 1800,
    "maxDuration": 15,
    "skipAnimations": false,
    "quality": "medium"
  }
}
```

### Parámetros de Configuración

| Campo | Tipo | Descripción | Requerido |
|-------|------|-------------|-----------|
| `name` | string | Nombre del proyecto | ✅ |
| `url` | string | URL del sitio web a grabar | ✅ |
| `description` | string | Descripción del walkthrough | ❌ |
| `viewport.width` | number | Ancho de pantalla (default: 1920) | ❌ |
| `viewport.height` | number | Alto de pantalla (default: 1080) | ❌ |
| `settings.screenshotDelay` | number | Delay entre capturas en ms | ❌ |
| `settings.maxDuration` | number | Duración máxima en segundos | ❌ |
| `settings.skipAnimations` | boolean | Saltar animaciones CSS | ❌ |
| `settings.quality` | string | Calidad (low/medium/high) | ❌ |

**Nota**: WebVideoMaker hace scroll automático por toda la página, no requiere definir pasos manuales.

## 🛠️ Opciones Avanzadas

### Configuración de Calidad
```bash
# Calidad alta (archivo más grande)
webvideomaker --quality high configs/ejemplo.json

# Calidad baja (archivo más pequeño)
webvideomaker --quality low configs/ejemplo.json
```

### Opciones de Video
```bash
# Sin fades de entrada/salida
webvideomaker --no-fades configs/ejemplo.json

# Con estabilización de imagen
webvideomaker --stabilize configs/ejemplo.json

# Formato GIF en lugar de MP4
webvideomaker --format gif configs/ejemplo.json
```

## 📁 Estructura del Proyecto

```
webvideomaker/
├── src/
│   ├── index.js              # Punto de entrada principal
│   ├── generator.js          # Generador principal
│   ├── core/
│   │   ├── Browser.js        # Manejo de navegador
│   │   ├── Navigator.js      # Navegación web
│   │   ├── Recorder.js       # Grabación de pantalla
│   │   └── VideoMaker.js     # Generación de video
│   ├── detectors/
│   │   ├── ElementDetector.js # Detección de elementos
│   │   └── FlowDetector.js   # Detección de flujo
│   └── utils/
│       ├── Config.js         # Configuración
│       ├── Helpers.js        # Utilidades
│       └── Logger.js         # Sistema de logs
├── configs/                  # Configuraciones de ejemplo
├── output/                   # Videos generados
├── temp/                     # Archivos temporales (se limpian automáticamente)
└── package.json
```

## 🔧 Resolución de Problemas

### Error: FFmpeg no encontrado
```bash
# Verificar instalación
ffmpeg -version

# Instalar en Ubuntu/Debian
sudo apt install ffmpeg

# Instalar en Fedora
sudo dnf install ffmpeg
```

### Error: Permisos insuficientes
```bash
# Dar permisos de ejecución
chmod +x src/index.js

# O ejecutar con node directamente
node src/index.js configs/ejemplo.json
```

### Error: Sitio web no carga
- Verificar que la URL sea accesible
- Comprobar conexión a internet
- Algunos sitios pueden bloquear navegadores automatizados

### Video sin marca de agua
La marca de agua se aplica automáticamente. Se puede eliminar desde el código.
Aunque se pueda eliminar, apoyarías mis proyectos si lo mantienes. Gracias!!

The watermark is applied automatically. It can be removed from the code.
Although it can be removed, you would be supporting my projects if you keep it. Thank you.

## 📊 Rendimiento

### Tiempos Aproximados
- **100 screenshots**: ~2-3 minutos
- **500 screenshots**: ~8-12 minutos
- **1000+ screenshots**: ~15-25 minutos

### Tamaños de Archivo
- **Calidad baja (720p)**: ~2-4 MB por minuto
- **Calidad media (1080p)**: ~4-8 MB por minuto
- **Calidad alta (1080p)**: ~8-15 MB por minuto

## 📝 Licencia

Este proyecto está bajo la Licencia MIT. Ver el archivo `LICENSE` para más detalles.

## 👨‍💻 Autor

**Ignacio Aranda**
- GitHub: [@Ignacio-Aranda](https://github.com/Ignacio-Aranda)

---

⭐ **¡Si te gusta este proyecto, dale una estrella en GitHub!** ⭐
