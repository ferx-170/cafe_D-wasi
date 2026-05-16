// view/assets/js/admin/dashboard_main.js (VERSIÓN FINAL, COMPLETA Y RESPONSIVA)

/**
 * Este evento se asegura de que todo el HTML del dashboard esté cargado
 * antes de ejecutar cualquier script, evitando errores.
 */
document.addEventListener('DOMContentLoaded', () => {

    // ===================================================================
    // 1. OBTENCIÓN DE ELEMENTOS DEL DOM
    // ===================================================================
    const sidebar = document.getElementById('sidebar');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const mainContent = document.getElementById('main-content');
    const mainContentTitle = document.getElementById('main-content-title');
    const navLinks = document.querySelectorAll('.sidebar-nav .nav-link');


    // ===================================================================
    // 2. FUNCIONALIDAD DEL PANEL
    // ===================================================================

    /**
     * Alterna la visibilidad de la barra lateral.
     * Añade/quita la clase 'collapsed' a la barra para activar las transiciones CSS.
     * También añade/quita una clase al body para gestionar un fondo oscuro en móviles.
     */
        // --- LÓGICA DE LA BARRA LATERAL (Sidebar) - UNIFICADA Y FINAL ---
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', () => {
            // En pantallas grandes, usamos la clase 'collapsed'
            if (window.innerWidth >= 992) {
                sidebar.classList.toggle('collapsed');
            } else {
                // En pantallas pequeñas, usamos una clase 'visible' para mostrarla
                sidebar.classList.toggle('visible');
            }
            // La clase en el body gestiona el fondo oscuro en móviles
            document.body.classList.toggle('sidebar-open');
        });
    }

    // Cierra la barra lateral si se hace clic en el fondo oscuro (en móviles)
    document.body.addEventListener('click', (e) => {
        if (e.target === document.body && document.body.classList.contains('sidebar-open')) {
            if (window.innerWidth < 992) {
                sidebar.classList.remove('visible');
            } else {
                sidebar.classList.add('collapsed');
            }
            document.body.classList.remove('sidebar-open');
        }
    });

    // Cierra la barra lateral al hacer clic en una opción en móviles
    navLinks.forEach(link => {
        if(link.dataset.view) {
            link.addEventListener('click', () => {
                if (window.innerWidth < 992) {
                    sidebar.classList.remove('visible');
                    document.body.classList.remove('sidebar-open');
                }
            });
        }
    });


    /**
     * Carga dinámicamente el contenido de una vista en el área principal.
     * @param {string} viewName - El nombre de la vista a cargar (ej. 'productos').
     */
    const loadView = async (viewName) => {
        // Muestra un indicador de carga mientras se obtiene el contenido.
        mainContent.innerHTML = `
            <div class="d-flex justify-content-center align-items-center" style="height: 50vh;">
                <div class="spinner-border text-warning" role="status">
                    <span class="visually-hidden">Cargando...</span>
                </div>
            </div>`;

        try {
            switch (viewName) {
                case 'dashboard':
                    // --- ¡MODIFICACIÓN CLAVE! ---
                    // Ya no escribimos HTML aquí.
                    // Verificamos si el módulo de la vista del dashboard existe.
                    if (window.AppViews && window.AppViews.dashboard) {
                        // Si existe, llamamos a su función 'render' y le pasamos el contenedor.
                        await window.AppViews.dashboard.render(mainContent);
                    } else {
                        // Si el módulo no se ha cargado, mostramos un error.
                        mainContent.innerHTML = '<p class="text-danger">Error: El módulo de la vista del dashboard no se ha cargado.</p>';
                    }
                    mainContentTitle.textContent = 'Visión General';
                    break;
               case 'productos':
                    // --- ¡MODIFICACIÓN CLAVE! ---
                    // Verificamos si el módulo de la vista de productos existe.
                    if (window.AppViews && window.AppViews.productos) {
                        // Si existe, llamamos a su función 'render' y le pasamos el contenedor.
                        await window.AppViews.productos.render(mainContent);
                    } else {
                        // Si el módulo no se ha cargado, mostramos un error.
                        mainContent.innerHTML = '<p class="text-danger text-center mt-5">Error: El módulo de la vista de productos no se ha cargado.</p>';
                    }
                    mainContentTitle.textContent = 'Gestión de Productos';
                    break;
                 case 'categorias':
                    if (window.AppViews && window.AppViews.categorias) {
                        // Si existe, llamamos a su función 'render' y le pasamos el contenedor.
                        await window.AppViews.categorias.render(mainContent);
                    } else {
                        // Si el módulo no se ha cargado, mostramos un error.
                        mainContent.innerHTML = '<p class="text-danger text-center mt-5">Error: El módulo de la vista de categorías no se ha cargado.</p>';
                    }
                    // El título ya lo gestiona el módulo, pero lo dejamos por si acaso.
                    mainContentTitle.textContent = 'Gestión de Categorías';
                    break;
                 case 'menu_preview': // Este debe coincidir con el data-view="menu_preview" de tu HTML
                    if (window.AppViews && window.AppViews.menu_preview) {
                        await window.AppViews.menu_preview.render(mainContent);
                    } else {
                        throw new Error('El módulo de vista previa del menú (menu_preview.js) no se ha cargado.');
                    }
                    mainContentTitle.textContent = 'Vista Previa del Menú Público';
                    break;
                case 'pedidos':
                        // --- ¡MODIFICACIÓN CLAVE! ---
                        // Verificamos si el módulo de la vista de pedidos existe.
                        if (window.AppViews && window.AppViews.pedidos_admin) {
                            // Si existe, llamamos a su función 'render' y le pasamos el contenedor.
                            await window.AppViews.pedidos_admin.render(mainContent);
                        } else {
                            // Si el módulo no se ha cargado, mostramos un error.
                            mainContent.innerHTML = '<p class="text-danger text-center mt-5">Error: El módulo de la vista de pedidos no se ha cargado.</p>';
                        }
                        mainContentTitle.textContent = 'Gestión de Pedidos';
                    break;
                case 'empleados':
                    if (window.AppViews && window.AppViews.gestion_empleados) {
                        // Si existe, llamamos a su función 'render' y le pasamos el contenedor.
                        await window.AppViews.gestion_empleados.render(mainContent);
                    } else {
                        // Si el módulo no se ha cargado, mostramos un error.
                        mainContent.innerHTML = '<p class="text-danger text-center mt-5">Error: El módulo de la vista de Empleados no se ha cargado.</p>';
                    }
                    // El título ya lo gestiona el módulo, pero lo dejamos por si acaso.
                    mainContentTitle.textContent = 'Gestión de Empleados';
                    break;
                case 'clientes':
                    if (window.AppViews && window.AppViews.gestion_clientes) {
                        // Si existe, llamamos a su función 'render' y le pasamos el contenedor.
                        await window.AppViews.gestion_clientes.render(mainContent);
                    } else {
                        // Si el módulo no se ha cargado, mostramos un error.
                        mainContent.innerHTML = '<p class="text-danger text-center mt-5">Error: El módulo de la vista de clientes no se ha cargado.</p>';
                    }
                    // El título ya lo gestiona el módulo, pero lo dejamos por si acaso.
                    mainContentTitle.textContent = 'Gestión de CLientes';
                    break;
                 case 'configuracion':
                    if (window.AppViews && window.AppViews.configuracion) {
                        await window.AppViews.configuracion.render(mainContent);
                    } else {
                        throw new Error('El módulo de configuración no se ha cargado.');
                    }
                    mainContentTitle.textContent = 'Configuración del Sistema';
                    break;
                case 'reportes':
                     if (window.AppViews && window.AppViews.reportes) {
                        // Si existe, llamamos a su función 'render' y le pasamos el contenedor.
                        await window.AppViews.reportes.render(mainContent);
                    } else {
                        // Si el módulo no se ha cargado, mostramos un error.
                        mainContent.innerHTML = '<p class="text-danger text-center mt-5">Error: El módulo de la vista de Reportes no se ha cargado.</p>';
                    }
                    // El título ya lo gestiona el módulo, pero lo dejamos por si acaso.
                    mainContentTitle.textContent = 'Reportes';
                    break;
                default:
                    mainContentTitle.textContent = 'Error';
                    mainContent.innerHTML = '<h2>Vista no encontrada</h2><p>Contenido no disponible.</p>';
            }
        } catch (error) {
            console.error('Error al cargar la vista:', error);
            mainContent.innerHTML = '<p class="text-danger text-center">Ocurrió un error al cargar el contenido.</p>';
        }
    };


    // ===================================================================
    // 3. MANEJO DE EVENTOS DE NAVEGACIÓN
    // ===================================================================
    
    // Añadimos un listener a cada enlace de la barra lateral.
    navLinks.forEach(link => {
        // Solo a los enlaces que tienen el atributo 'data-view' y no son para abrir submenús.
        if (link.dataset.view) {
            link.addEventListener('click', (e) => {
                e.preventDefault(); // Evita que el enlace (#) recargue la página.

                // Quita la clase 'active' de todos los enlaces para resetear el estado.
                navLinks.forEach(navLink => navLink.classList.remove('active'));
                
                // Añade la clase 'active' solo al enlace que se ha clickeado.
                e.currentTarget.classList.add('active');

                // Carga la vista correspondiente obteniendo el valor de 'data-view'.
                const viewToLoad = e.currentTarget.dataset.view;
                loadView(viewToLoad);

                // En pantallas pequeñas, cerramos la barra lateral después de hacer clic en una opción.
                if (window.innerWidth < 992) {
                    sidebar.classList.add('collapsed');
                    document.body.classList.remove('sidebar-open');
                }
            });
        }
    });

    // Carga inicial: Por defecto, al cargar el panel, mostramos la vista del dashboard.
    loadView('dashboard');
});