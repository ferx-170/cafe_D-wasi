// view/assets/js/shared.js (VERSIÓN CORREGIDA Y MEJORADA)

async function verificarSesion(rolesPermitidos) {
    // La función ahora devuelve una Promesa
    return new Promise(async (resolve, reject) => {
        try {
            const formData = new FormData();
            formData.append('action', 'check_session');

            const response = await fetch('../../../controller/AuthAPIController.php', { method: 'POST', body: formData });
            if (!response.ok) {
                window.location.href = '../../../view/pages/index.html';
                reject('Respuesta del servidor no fue OK');
                return;
            }
            
            const result = await response.json();
            let autorizado = false;

            if (result.success) {
                const listaDeRolesPermitidos = Array.isArray(rolesPermitidos) ? rolesPermitidos : [rolesPermitidos];
                if (listaDeRolesPermitidos.includes(result.role)) {
                    autorizado = true;
                }
            }
            
            if (!autorizado) {
                window.location.href = '../../../view/pages/index.html';
                reject('No autorizado');
            } else {
                sessionStorage.setItem('userId', result.user_id);
                sessionStorage.setItem('userNombre', result.nombre);
                sessionStorage.setItem('userRole', result.role);

                const welcomeMsg = document.getElementById('welcome-message');
                if (welcomeMsg && result.nombre) {
                    welcomeMsg.textContent = `Bienvenido, ${result.nombre}`;
                }
                resolve(); // La promesa se resuelve exitosamente
            }
        } catch (error) {
            console.error("Error en verificarSesion:", error);
            window.location.href = '../../../view/pages/index.html';
            reject(error); // La promesa se rechaza
        }
    });
}

// La lógica de logout no necesita cambios.
document.addEventListener('DOMContentLoaded', () => {
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            const formData = new FormData();
            formData.append('action', 'logout');
            
            await fetch('../../../controller/AuthAPIController.php', { 
                method: 'POST', 
                body: formData 
            });

            // Limpiamos sessionStorage al cerrar sesión.
            sessionStorage.clear();
            
            window.location.href = '../../../view/pages/index.html';
        });
    }
});


/**
 * Muestra una notificación emergente (toast) en la esquina superior derecha.
 * @param {string} message - El mensaje que se mostrará en el toast.
 * @param {string} type - El tipo de toast ('success' o 'danger').
 */
function showToast(message, type = 'success') {
    // Aseguramos que el contenedor de toasts exista en el DOM.
    let toastContainer = document.querySelector('.toast-container');
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.className = 'toast-container position-fixed top-0 end-0 p-3';
        toastContainer.style.zIndex = '1100'; // Asegura que esté por encima de otros elementos
        document.body.appendChild(toastContainer);
    }
    
    const icon = type === 'success' 
        ? '<i class="bi bi-check-circle-fill me-2"></i>'
        : '<i class="bi bi-exclamation-triangle-fill me-2"></i>';
    
    const toastId = 'toast-' + Date.now();
    const bgColor = type === 'success' ? 'bg-success' : 'bg-danger';

    const toastHTML = `
        <div id="${toastId}" class="toast align-items-center text-white ${bgColor} border-0" role="alert" aria-live="assertive" aria-atomic="true">
            <div class="d-flex">
                <div class="toast-body">
                    ${icon} ${message}
                </div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
            </div>
        </div>
    `;

    toastContainer.insertAdjacentHTML('beforeend', toastHTML);

    const toastElement = document.getElementById(toastId);
    const bsToast = new bootstrap.Toast(toastElement, {
        delay: 5000,
        autohide: true
    });

    toastElement.addEventListener('hidden.bs.toast', () => {
        toastElement.remove();
    });

    bsToast.show();
}