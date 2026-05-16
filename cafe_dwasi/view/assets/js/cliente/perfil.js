/**
 * ===================================================================
 * perfil.js
 * -------------------------------------------------------------------
 * Módulo de vista para la página de "Mi Perfil" del cliente.
 * 
 * Funciones:
 * 1. Muestra un resumen del perfil del cliente, incluyendo sus puntos.
 * 2. Abre un modal para editar los datos personales (nombre, apellidos, teléfono).
 * 3. Permite al cliente cambiar su contraseña de forma segura.
 * ===================================================================
 */

(function(window) {
    let clienteActual = {};
    let editProfileModalInstance = null;

    // --- FUNCIÓN PRINCIPAL DE RENDERIZADO ---
    const render = async (mainContent) => {
        const clienteId = sessionStorage.getItem('userId');
        if (!clienteId) {
            mainContent.innerHTML = '<p class="text-danger text-center">Error: No se pudo identificar al cliente. Por favor, inicie sesión de nuevo.</p>';
            return;
        }

        mainContent.innerHTML = '<div class="text-center"><div class="spinner-border text-warning"></div></div>';

        try {
            const response = await fetch(`../../../controller/ClienteAPIController.php?action=get_cliente_by_id&id=${clienteId}`);
            const result = await response.json();

            if (result.success) {
                clienteActual = result.data;
                renderProfileView(mainContent);
            } else {
                throw new Error(result.message || 'No se pudieron cargar los datos del perfil.');
            }
        } catch (error) {
            mainContent.innerHTML = `<p class="text-danger text-center">${error.message}</p>`;
        }
    };

    // --- RENDERIZADO DE LA VISTA PRINCIPAL DEL PERFIL ---
    const renderProfileView = (mainContent) => {
        const viewHTML = `
            <div class="row g-4 align-items-center">
                <div class="col-md-8">
                    <div class="card bg-dark-subtle border-secondary">
                        <div class="card-body p-4">
                            <h2 class="display-6">Hola, ${clienteActual.nombre}</h2>
                            <p class="text-white-50">Aquí puedes ver el resumen de tu actividad y tus puntos de lealtad.</p>
                            <button class="btn btn-primary" id="btn-edit-profile">Editar Perfil</button>
                        </div>
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="card text-center bg-dark-subtle border-secondary h-100">
                        <div class="card-body p-4">
                            <i class="bi bi-gem fs-1 text-warning"></i>
                            <h3 class="display-4 my-2">${clienteActual.puntos || 0}</h3>
                            <p class="text-white-50 mb-0">Puntos Disponibles</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
        mainContent.innerHTML = viewHTML;
        attachEventListeners();
    };

    // --- LÓGICA DEL MODAL DE EDICIÓN ---
    const showEditModal = () => {
        if (!editProfileModalInstance) {
            const modalHTML = `
                <div class="modal fade" id="editProfileModal" tabindex="-1">
                    <div class="modal-dialog modal-lg modal-dialog-centered">
                        <div class="modal-content">
                            <div class="modal-header">
                                <h5 class="modal-title">Editar Mi Perfil</h5>
                                <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                            </div>
                            <div class="modal-body">
                                <div class="row g-4">
                                    <!-- Formulario de Datos Personales -->
                                    <div class="col-md-6">
                                        <h6>Datos Personales</h6>
                                        <form id="profile-form">
                                            <div class="mb-3"><label for="profile-nombre" class="form-label">Nombre</label><input type="text" class="form-control" id="profile-nombre" required></div>
                                            <div class="mb-3"><label for="profile-apellido-paterno" class="form-label">Apellido Paterno</label><input type="text" class="form-control" id="profile-apellido-paterno" required></div>
                                            <div class="mb-3"><label for="profile-apellido-materno" class="form-label">Apellido Materno</label><input type="text" class="form-control" id="profile-apellido-materno"></div>
                                            <div class="mb-3"><label for="profile-telefono" class="form-label">Teléfono</label><input type="tel" class="form-control" id="profile-telefono" required></div>
                                            <button type="submit" class="btn btn-success w-100">Guardar Datos</button>
                                        </form>
                                    </div>
                                    <!-- Formulario de Contraseña -->
                                    <div class="col-md-6">
                                        <h6>Cambiar Contraseña</h6>
                                        <form id="password-form">
                                            <div class="mb-3"><label for="password-current" class="form-label">Contraseña Actual</label><input type="password" class="form-control" id="password-current" placeholder="••••••••" required></div>
                                            <div class="mb-3"><label for="password-new" class="form-label">Nueva Contraseña</label><input type="password" class="form-control" id="password-new" placeholder="••••••••" required></div>
                                            <div class="mb-3"><label for="password-confirm" class="form-label">Confirmar Nueva</label><input type="password" class="form-control" id="password-confirm" placeholder="••••••••" required></div>
                                            <button type="submit" class="btn btn-warning w-100">Cambiar Contraseña</button>
                                        </form>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>`;
            document.body.insertAdjacentHTML('beforeend', modalHTML);
            editProfileModalInstance = new bootstrap.Modal(document.getElementById('editProfileModal'));
        }
        
        // Rellenar los formularios con los datos actuales
        document.getElementById('profile-nombre').value = clienteActual.nombre || '';
        document.getElementById('profile-apellido-paterno').value = clienteActual.apellido_paterno || '';
        document.getElementById('profile-apellido-materno').value = clienteActual.apellido_materno || '';
        document.getElementById('profile-telefono').value = clienteActual.telefono || '';
        
        editProfileModalInstance.show();
    };

    // --- LÓGICA DE EVENTOS Y LLAMADAS A LA API ---
    const attachEventListeners = () => {
        document.getElementById('btn-edit-profile').addEventListener('click', showEditModal);

        // Listener para los formularios DENTRO del modal (usamos delegación de eventos)
        document.body.addEventListener('submit', async (e) => {
            // Formulario de datos personales
            if (e.target.id === 'profile-form') {
                e.preventDefault();
                const body = new URLSearchParams({
                    action: 'clien_update_profile',
                    id: clienteActual.cliente_id,
                    nombre: document.getElementById('profile-nombre').value,
                    apellido_paterno: document.getElementById('profile-apellido-paterno').value,
                    apellido_materno: document.getElementById('profile-apellido-materno').value,
                    telefono: document.getElementById('profile-telefono').value
                });
                
                try {
                    const response = await fetch('../../../controller/ClienteAPIController.php', { method: 'POST', body });
                    const result = await response.json();
                    if (result.success) {
                        showToast('Perfil actualizado con éxito.', 'success');
                        editProfileModalInstance.hide();
                        render(document.getElementById('main-content')); // Recargamos la vista del perfil
                    } else { throw new Error(result.message); }
                } catch(error) { showToast(error.message, 'danger'); }
            }

            // Formulario de cambio de contraseña
            if (e.target.id === 'password-form') {
                e.preventDefault();
                const newPassword = document.getElementById('password-new').value;
                if (newPassword !== document.getElementById('password-confirm').value) {
                    showToast('Las nuevas contraseñas no coinciden.', 'danger');
                    return;
                }
                const body = new URLSearchParams({
                    action: 'clien_update_password',
                    id: clienteActual.cliente_id,
                    current_password: document.getElementById('password-current').value,
                    new_password: newPassword
                });

                try {
                    const response = await fetch('../../../controller/ClienteAPIController.php', { method: 'POST', body });
                    const result = await response.json();
                    if (result.success) {
                        showToast('Contraseña cambiada con éxito.', 'success');
                        e.target.reset(); // Limpia solo el formulario de contraseña
                    } else { throw new Error(result.message); }
                } catch(error) { showToast(error.message, 'danger'); }
            }
        });
    };

    // --- REGISTRO DEL MÓDULO ---
    window.AppViews = window.AppViews || {};
    window.AppViews.perfil = { render };

})(window);