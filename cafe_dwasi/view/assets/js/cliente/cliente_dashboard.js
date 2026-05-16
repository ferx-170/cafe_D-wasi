/**
 * ===================================================================
 * cliente_dashboard.js
 * -------------------------------------------------------------------
 * Orquestador principal para el panel de control del cliente.
 * 
 * Funciones:
 * 1. Controla la barra lateral (sidebar) responsiva.
 * 2. Carga dinámicamente las vistas del cliente (Perfil, Realizar Pedido, Historial).
 * 3. Gestiona el estado activo de los enlaces de navegación.
 * 4. Establece la vista "Mi Perfil" como la predeterminada al cargar.
 * ===================================================================
 */
document.addEventListener('DOMContentLoaded', () => {

    // --- 1. OBTENCIÓN DE ELEMENTOS DEL DOM ---
    const sidebar = document.getElementById('sidebar');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const mainContent = document.getElementById('main-content');
    const mainContentTitle = document.getElementById('main-content-title');
    const navLinks = document.querySelectorAll('.sidebar-nav .nav-link');

    // --- 2. FUNCIONALIDAD DEL PANEL (Lógica reutilizada y genérica) ---

    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', () => {
            if (window.innerWidth >= 992) {
                sidebar.classList.toggle('collapsed');
            } else {
                sidebar.classList.toggle('visible');
            }
            document.body.classList.toggle('sidebar-open');
        });
    }

    document.body.addEventListener('click', (e) => {
        if (e.target === document.body && document.body.classList.contains('sidebar-open')) {
            sidebar.classList.remove('visible');
            document.body.classList.remove('sidebar-open');
        }
    });

    navLinks.forEach(link => {
        if (link.dataset.view) {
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
     * @param {string} viewName - El nombre de la vista a cargar.
     */
    const loadView = async (viewName) => {
        mainContent.innerHTML = `
            <div class="d-flex justify-content-center align-items-center" style="height: 50vh;">
                <div class="spinner-border text-warning" role="status">
                    <span class="visually-hidden">Cargando...</span>
                </div>
            </div>`;

        try {
            switch (viewName) {
                case 'perfil':
                    if (window.AppViews && window.AppViews.perfil) {
                        await window.AppViews.perfil.render(mainContent);
                    } else {
                        throw new Error('El módulo de la vista de perfil (perfil.js) no se ha cargado.');
                    }
                    mainContentTitle.textContent = 'Mi Perfil';
                    break;
                
                case 'historial_pedidos':
                    if (window.AppViews && window.AppViews.historial_pedidos) {
                        await window.AppViews.historial_pedidos.render(mainContent);
                    } else {
                        throw new Error('El módulo del historial de pedidos (historial_pedidos.js) no se ha cargado.');
                    }
                    mainContentTitle.textContent = 'Mis Pedidos';
                    break;
                    // --- NUEVO CASE AÑADIDO ---
                case 'realizar_pedido':
                    if (window.AppViews && window.AppViews.realizar_pedido) {
                        await window.AppViews.realizar_pedido.render(mainContent);
                    } else {
                        throw new Error('El módulo para realizar pedidos (realizar_pedido.js) no se ha cargado.');
                    }
                    mainContentTitle.textContent = 'Hacer un Pedido';
                    break;
                default:
                    mainContentTitle.textContent = 'Error';
                    mainContent.innerHTML = '<h2>Vista no encontrada</h2><p>Contenido no disponible.</p>';
            }
        } catch (error) {
            console.error('Error al cargar la vista:', error);
            mainContent.innerHTML = `<p class="text-danger text-center p-5">${error.message}</p>`;
        }
    };

    // --- 3. MANEJO DE EVENTOS DE NAVEGACIÓN ---
    navLinks.forEach(link => {
        if (link.dataset.view) {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                navLinks.forEach(navLink => navLink.classList.remove('active'));
                e.currentTarget.classList.add('active');
                const viewToLoad = e.currentTarget.dataset.view;
                loadView(viewToLoad);
            });
        }
    });

    

    // --- 4. CARGA INICIAL ---
    // Al cargar el dashboard del cliente, mostramos la vista "Mi Perfil" por defecto.
    loadView('perfil');
});