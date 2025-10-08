#!/bin/bash

# WebVideoMaker - Script de Instalación Automática para Linux
# Autor: Ignacio Aranda

echo "🎬 WebVideoMaker - Instalación Automática"
echo "=========================================="

# Función para detectar la distribución de Linux
detect_distro() {
    if [ -f /etc/os-release ]; then
        . /etc/os-release
        DISTRO=$ID
    elif type lsb_release >/dev/null 2>&1; then
        DISTRO=$(lsb_release -si | tr '[:upper:]' '[:lower:]')
    else
        echo "❌ No se pudo detectar la distribución de Linux"
        exit 1
    fi
}

# Función para instalar dependencias según la distribución
install_dependencies() {
    echo "📦 Instalando dependencias del sistema..."
    
    case $DISTRO in
        ubuntu|debian)
            sudo apt update
            sudo apt install -y nodejs npm ffmpeg
            ;;
        fedora)
            sudo dnf install -y nodejs npm ffmpeg
            ;;
        centos|rhel)
            sudo yum install -y nodejs npm ffmpeg
            ;;
        arch|manjaro)
            sudo pacman -S nodejs npm ffmpeg
            ;;
        *)
            echo "⚠️  Distribución no soportada: $DISTRO"
            echo "📝 Instala manualmente: nodejs, npm, ffmpeg"
            read -p "¿Continuar? (y/N): " -n 1 -r
            echo
            if [[ ! $REPLY =~ ^[Yy]$ ]]; then
                exit 1
            fi
            ;;
    esac
}

# Verificar si Node.js está instalado
check_nodejs() {
    if ! command -v node &> /dev/null; then
        echo "❌ Node.js no está instalado"
        return 1
    fi
    
    NODE_VERSION=$(node --version | sed 's/v//')
    echo "✅ Node.js $NODE_VERSION detectado"
    return 0
}

# Verificar si FFmpeg está instalado
check_ffmpeg() {
    if ! command -v ffmpeg &> /dev/null; then
        echo "❌ FFmpeg no está instalado"
        return 1
    fi
    
    echo "✅ FFmpeg detectado"
    return 0
}

# Instalar dependencias de Node.js
install_node_dependencies() {
    echo "📥 Instalando dependencias de Node.js..."
    npm install
    
    if [ $? -eq 0 ]; then
        echo "✅ Dependencias instaladas correctamente"
    else
        echo "❌ Error instalando dependencias de Node.js"
        exit 1
    fi
}

# Hacer el script ejecutable globalmente
make_global() {
    echo "🔗 Configurando acceso global..."
    
    # Crear enlace simbólico en /usr/local/bin
    if [ -w /usr/local/bin ]; then
        sudo ln -sf "$(pwd)/src/index.js" /usr/local/bin/webvideomaker
        sudo chmod +x /usr/local/bin/webvideomaker
        echo "✅ webvideomaker disponible globalmente"
    else
        echo "⚠️  No se pudo crear enlace global, usa: node src/index.js"
    fi
}

# Crear configuración de ejemplo
create_example_config() {
    echo "📄 Configuración de ejemplo disponible:"
    echo "   - configs/ejemplo.json (sitio web básico con example.com)"
}

# Función principal
main() {
    echo "🔍 Verificando sistema..."
    
    # Detectar distribución
    detect_distro
    echo "📋 Distribución detectada: $DISTRO"
    
    # Verificar dependencias
    NEED_INSTALL=false
    
    if ! check_nodejs; then
        NEED_INSTALL=true
    fi
    
    if ! check_ffmpeg; then
        NEED_INSTALL=true
    fi
    
    # Instalar dependencias si es necesario
    if $NEED_INSTALL; then
        echo "🛠️  Instalando dependencias faltantes..."
        install_dependencies
    fi
    
    # Verificar nuevamente después de la instalación
    if ! check_nodejs || ! check_ffmpeg; then
        echo "❌ Error: No se pudieron instalar todas las dependencias"
        exit 1
    fi
    
    # Instalar dependencias de Node.js
    install_node_dependencies
    
    # Configurar acceso global
    make_global
    
    # Crear configuración de ejemplo
    create_example_config
    
    echo ""
    echo "🎉 ¡Instalación completada!"
    echo "=========================================="
    echo "📚 Uso:"
    echo "   webvideomaker configs/ejemplo.json"
    echo "   node src/index.js configs/ejemplo.json"
    echo ""
    echo "📖 Documentación completa en README.md"
    echo "🔧 Configuraciones de ejemplo en directorio configs/"
    echo ""
    echo "✨ ¡Disfruta creando videos con WebVideoMaker!"
}

# Ejecutar instalación
main
