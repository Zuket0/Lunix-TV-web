# Lunix TV - Versión Web

Lunix TV es una plataforma de streaming web responsiva y moderna, diseñada para ofrecer una experiencia de usuario fluida y premium en la visualización de películas, series y anime. Construida con Next.js y Tailwind CSS, la aplicación consume un catálogo dinámico y cuenta con reproductores de video personalizados de alto rendimiento.

## Características Principales

* **Catálogo Dinámico:** Integración con un archivo JSON externo para cargar películas, series y animes en tiempo real.
* **Reproductor Personalizado (LunixPlayer):** Reproductor de video nativo modificado con controles de velocidad (0.5x a 1.5x), salto de tiempo, control de volumen con slider interactivo y modo pantalla completa.
* **Mini-Reproductor de Tráileres:** Reproductor integrado en la vista de detalles que inicia automáticamente en silencio.
* **Buscador Global:** Sistema de búsqueda optimizado con filtrado en tiempo real por título y género.
* **Mi Lista:** Sistema de guardado de favoritos utilizando almacenamiento local (`localStorage`) para persistencia de datos.
* **Diseño Responsivo:** Interfaz adaptable que funciona perfectamente en dispositivos móviles, tablets y navegadores de escritorio.
* **Splash Screen Animado:** Pantalla de bienvenida con animaciones CSS fluidas basadas en el uso de session storage.

## Tecnologías Utilizadas

* **Framework:** Next.js (App Router)
* **Librería de UI:** React
* **Estilos:** Tailwind CSS
* **Lenguaje:** TypeScript
* **Iconografía:** Lucide React

## Requisitos Previos

Asegúrate de tener instalado [Node.js](https://nodejs.org/) en tu sistema.

## Instalación y Ejecución Local

Para correr este proyecto en tu entorno local, sigue estos pasos:

1. Clona este repositorio o descarga el código fuente.
2. Abre la terminal en la raíz del proyecto e instala las dependencias:

   ```bash
   npm install
3. Inicia el servidor de desarrollo:

    ```bash
   npm run dev
4. Abre http://localhost:3000 en tu navegador para ver la aplicación en funcionamiento.

## Configuración del Catálogo de Datos
El catálogo de contenido de la aplicación se alimenta desde un archivo JSON alojado de forma externa.

Para modificar el contenido, actualiza la constante JSON_URL ubicada en la parte superior de los archivos de las pantallas (por ejemplo, page.tsx), reemplazando el enlace actual por la URL directa (raw) de tu propio archivo JSON o API.

## Despliegue (Deploy)
Este proyecto está completamente optimizado para ser alojado en Vercel.
Para desplegarlo:

* Sube tu repositorio a GitHub.
* Inicia sesión en Vercel con tu cuenta de GitHub.
* Importa el repositorio y haz clic en "Deploy". Vercel detectará automáticamente la configuración de Next.js.

Guarda el archivo y haz un nuevo `git commit` y `git push` para que se actualice en tu repositorio de GitHub. 
