/**
 * ===================================================================
 * auth.js (Versión Final con Notificaciones y Flujo Mejorado)
 * ===================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
    // --- OBTENCIÓN DE ELEMENTOS ---
    const loginPanel = document.getElementById('login-panel');
    const registerPanel = document.getElementById('register-panel');
    const showRegisterLink = document.getElementById('show-register-link');
    const showLoginLink = document.getElementById('show-login-link');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const loginErrorDiv = document.getElementById('login-error-message');
    
    const authModal = new bootstrap.Modal(document.getElementById('loginModal'));
    const welcomeModal = new bootstrap.Modal(document.getElementById('welcomeModal'));

    // --- FUNCIÓN PARA NOTIFICACIONES PERSONALIZADAS ---
    const showToast = (message, type = 'success') => {
        const toastContainer = document.getElementById('toast-container');
        if (!toastContainer) {
            console.error('El contenedor de toasts no se encontró en el HTML.');
            return;
        }

        const toast = document.createElement('div');
        toast.className = `toast-custom ${type}`;
        
        const iconClass = type === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-triangle-fill';
        
        toast.innerHTML = `
            <i class="bi ${iconClass} toast-icon"></i>
            <div class="toast-message">${message}</div>
        `;
        
        toastContainer.appendChild(toast);

        // La animación CSS se encarga de que desaparezca, pero lo removemos del DOM después
        setTimeout(() => {
            toast.remove();
        }, 4500); // 4s de animación de salida + 0.5s de margen
    };

    // --- FUNCIONES DE UI ---
    const switchToRegister = () => {
        loginPanel.style.display = 'none';
        registerPanel.style.display = 'block';
    };

    const switchToLogin = () => {
        registerPanel.style.display = 'none';
        loginPanel.style.display = 'block';
    };

    const togglePasswordVisibility = (inputId, toggleId) => {
        const passwordInput = document.getElementById(inputId);
        const toggleIcon = document.querySelector(`#${toggleId} i`);
        if (passwordInput.type === 'password') {
            passwordInput.type = 'text';
            toggleIcon.classList.remove('bi-eye-slash-fill');
            toggleIcon.classList.add('bi-eye-fill');
        } else {
            passwordInput.type = 'password';
            toggleIcon.classList.remove('bi-eye-fill');
            toggleIcon.classList.add('bi-eye-slash-fill');
        }
    };
    
    // --- EVENT LISTENERS BÁSICOS ---
    showRegisterLink.addEventListener('click', (e) => { e.preventDefault(); switchToRegister(); });
    showLoginLink.addEventListener('click', (e) => { e.preventDefault(); switchToLogin(); });
    document.getElementById('toggle-login-password').addEventListener('click', () => togglePasswordVisibility('login-password', 'toggle-login-password'));
    document.getElementById('toggle-register-password').addEventListener('click', () => togglePasswordVisibility('register-password', 'toggle-register-password'));

    // --- LÓGICA DE LOGIN CON BIENVENIDA ---
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            loginErrorDiv.textContent = '';
            const email = document.getElementById('login-email').value.trim();
            const password = document.getElementById('login-password').value.trim();
            if (!email || !password) {
                loginErrorDiv.textContent = 'Por favor, complete ambos campos.';
                return;
            }
            const body = new URLSearchParams({ action: 'login', correo: email, contrasena: password });
            try {
                const response = await fetch('../../controller/AuthAPIController.php', { method: 'POST', body });
                const result = await response.json();
                if (result.success) {
                    authModal.hide();
                    showWelcomeAndRedirect(result);
                } else {
                    loginErrorDiv.textContent = result.message;
                }
            } catch (error) {
                loginErrorDiv.textContent = 'Error de conexión con el servidor.';
            }
        });
    }

    const showWelcomeAndRedirect = (userData) => {
        const welcomeLabel = document.getElementById('welcomeModalLabel');
        const welcomeMessage = document.getElementById('welcomeModalMessage');
        let redirectUrl = '../pages/index.html';

        switch (userData.role) {
            case 'admin':
                welcomeLabel.innerHTML = `<i class="bi bi-shield-lock-fill text-warning me-2"></i>¡Bienvenido, ${userData.nombre}!`;
                welcomeMessage.textContent = 'Accediendo al panel de control...';
                redirectUrl = '../pages/admin/dashboard.html';
                break;
            case 'empleado':
                welcomeLabel.innerHTML = `<i class="bi bi-cup-hot-fill text-info me-2"></i>¡Hola de nuevo, ${userData.nombre}!`;
                welcomeMessage.textContent = 'Listo para empezar el turno...';
                redirectUrl = '../pages/empleado/dashboard.html';
                break;
            case 'cliente':
                welcomeLabel.innerHTML = `<i class="bi bi-gem text-success me-2"></i>¡Qué bueno verte, ${userData.nombre}!`;
                welcomeMessage.textContent = 'Preparando tus beneficios...';
                redirectUrl = '../pages/cliente/dashboard.html';
                break;
        }

        welcomeModal.show();
        setTimeout(() => { window.location.href = redirectUrl; }, 2500);
    };

    // --- LÓGICA DE REGISTRO CON NUEVO FLUJO ---
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('register-email').value.trim();
            const nombre = document.getElementById('register-name').value.trim();
            const apellidos = document.getElementById('register-apellidos').value.trim();
            const telefono = document.getElementById('register-telefono').value.trim();
            const password = document.getElementById('register-password').value.trim();

            if (!nombre || !email || !telefono || !password) {
                showToast('Por favor, complete todos los campos obligatorios.', 'danger');
                return;
            }

            const body = new URLSearchParams({ action: 'register_client', nombre, apellidos, correo: email, telefono, contrasena: password });
            try {
                const response = await fetch('../../controller/AuthAPIController.php', { method: 'POST', body });
                const result = await response.json();
                if (result.success) {
                    authModal.hide();
                    showToast('¡Cuenta creada con éxito! Ahora inicia sesión.');
                    registerForm.reset();
                    
                    setTimeout(() => {
                        authModal.show();
                        switchToLogin();
                        document.getElementById('login-email').value = email;
                    }, 2500);
                } else {
                    showToast(result.message, 'danger');
                }
            } catch (error) {
                showToast('Error de conexión con el servidor.', 'danger');
            }
        });
    }
});