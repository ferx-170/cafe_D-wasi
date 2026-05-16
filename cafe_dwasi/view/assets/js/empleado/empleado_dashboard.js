/**
 * ===================================================================
 * empleado_dashboard.js (Versión Final y Funcional)
 * -------------------------------------------------------------------
 * Orquestador principal para el panel del empleado.
 * Combina la lógica original con el manejo del ciclo de vida de las vistas.
 * ===================================================================
 */
document.addEventListener('DOMContentLoaded', () => {
    // --- 1. ELEMENTOS DEL DOM ---
    const sidebar = document.getElementById('sidebar');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const mainContent = document.getElementById('main-content');
    const mainContentTitle = document.getElementById('main-content-title');
    const navLinks = document.querySelectorAll('.sidebar-nav .nav-link');
    const welcomeMessage = document.getElementById('welcome-message');

    // --- VARIABLE PARA EL CICLO DE VIDA ---
    let currentViewModule = null;

    // --- 2. FUNCIONALIDAD DEL PANEL (Sidebar) ---
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', () => {
            if (window.innerWidth >= 992) sidebar.classList.toggle('collapsed');
            else sidebar.classList.toggle('visible');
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

    // --- 3. CARGADOR DE VISTAS (con limpieza) ---
    const loadView = async (viewName) => {
        // Limpiamos el módulo de la vista anterior antes de cargar la nueva
        if (currentViewModule && typeof currentViewModule.cleanup === 'function') {
            currentViewModule.cleanup();
        }

        mainContent.innerHTML = `<div class="d-flex justify-content-center align-items-center vh-50"><div class="spinner-border text-warning" role="status"></div></div>`;
        try {
            switch (viewName) {
                // CORRECCIÓN: Usamos el data-view "pedidos" que tenías
                case 'pedidos': 
                    currentViewModule = window.AppViews?.gestion_pedidos;
                    if (currentViewModule) await currentViewModule.render(mainContent);
                    else throw new Error('Módulo de gestión de pedidos no cargado.');
                    mainContentTitle.textContent = 'Vista de Pedidos';
                    break;
                case 'tomar_pedido':
                    currentViewModule = window.AppViews?.tomar_pedido;
                    if (currentViewModule) await currentViewModule.render(mainContent);
                    else throw new Error('Módulo para tomar pedido no cargado.');
                    mainContentTitle.textContent = 'Tomar Pedido';
                    break;
                default:
                    mainContentTitle.textContent = 'Error 404';
                    mainContent.innerHTML = '<h2>Vista no encontrada</h2>';
            }
        } catch (error) {
            console.error('Error al cargar la vista:', error);
            mainContent.innerHTML = '<p class="text-danger text-center">Ocurrió un error al cargar el contenido.</p>';
        }
    };

    // --- 4. VERIFICACIÓN DE SESIÓN (Tu lógica original, que es correcta) ---
    const updateWelcomeMessage = async () => {
        try {
            const response = await fetch('../../../controller/AuthAPIController.php', {
                method: 'POST',
                body: new URLSearchParams({ action: 'check_session' })
            });
            const result = await response.json();
            if (result.success && ['empleado', 'admin'].includes(result.role)) {
                if (welcomeMessage) welcomeMessage.textContent = `Hola, ${result.nombre}`;
                // Guardamos los datos en sessionStorage para otros scripts
                sessionStorage.setItem('userId', result.user_id);
                sessionStorage.setItem('userNombre', result.nombre);
                sessionStorage.setItem('userRole', result.role);
            } else {
                window.location.href = '../../../view/pages/index.html';
            }
        } catch (error) {
            console.error('Error al verificar sesión:', error);
            window.location.href = '../../../view/pages/index.html';
        }
    };

    // --- 5. NAVEGACIÓN ---
    navLinks.forEach(link => {
        if (link.dataset.view) {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                navLinks.forEach(navLink => navLink.classList.remove('active'));
                e.currentTarget.classList.add('active');
                loadView(e.currentTarget.dataset.view);
            });
        }
    });

    // --- 6. CARGA INICIAL (Tu lógica original, que es correcta) ---
    updateWelcomeMessage().then(() => {
        // Por defecto, cargamos la vista de "pedidos".
        const defaultViewLink = document.querySelector('.sidebar-nav a[data-view="pedidos"]');
        if (defaultViewLink) {
            defaultViewLink.click();
        } else {
            loadView('pedidos');
        }
    });
});