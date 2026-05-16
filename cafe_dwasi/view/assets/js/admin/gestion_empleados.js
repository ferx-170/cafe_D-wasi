/**
 * ===================================================================
 * gestion_empleados.js
 * -------------------------------------------------------------------
 * Módulo de vista para la gestión completa de Empleados.
 * - Implementa CRUD completo.
 * - Pestañas para Activos/Inactivos.
 * - Usa modales de Bootstrap para todas las acciones de confirmación.
 * - Corrige bug de actualización y creación de formulario.
 * - Añade validación dinámica de documento de identidad.
 * - Integra validación de formulario de Bootstrap.
 * ===================================================================
 */

(function (window) {
    // --- ESTADO GLOBAL ---
    let todosLosUsuarios = [];
    let vistaActual = 'activos';
    let editModalInstance = null;
    let triggerElement = null;

    // --- FUNCIÓN PRINCIPAL DE RENDERIZADO ---
    const render = async (mainContent) => {
        const viewHTML = `
            <div class="card">
                <div class="card-header">
                    <div class="d-flex justify-content-between align-items-center">
                        <h5 class="mb-0">Gestión de Empleados</h5>
                        <button class="btn btn-success" id="btn-nuevo-usuario"><i class="bi bi-plus-circle"></i> Nuevo Empleado</button>
                    </div>
                </div>
                <div class="card-body">
                    <ul class="nav nav-tabs mb-3">
                        <li class="nav-item"><a class="nav-link active" href="#" data-vista="activos">Activos</a></li>
                        <li class="nav-item"><a class="nav-link" href="#" data-vista="inactivos">Inactivos</a></li>
                    </ul>
                    <div class="row mb-3">
                        <div class="col-md-6"><input type="text" id="filtro-nombre" class="form-control" placeholder="Buscar por nombre o correo..."></div>
                    </div>
                    <div id="tabla-usuarios-container" class="table-responsive"></div>
                </div>
            </div>`;
        mainContent.innerHTML = viewHTML;

        await cargarUsuarios();
        attachEventListeners();
    };

    // --- LÓGICA DE DATOS ---
    const cargarUsuarios = async () => {
        const container = document.getElementById('tabla-usuarios-container');
        container.innerHTML = '<div class="text-center p-5"><div class="spinner-border text-warning"></div></div>';
        const endpoint = vistaActual === 'activos' ? 'get_active_empleados' : 'get_inactive_empleados';
        try {
            const response = await fetch(`../../../controller/EmpleadoAPIController.php?action=${endpoint}`);
            const result = await response.json();
            if (result.success) {
                todosLosUsuarios = result.data || [];
                renderTabla();
            } else { throw new Error(result.message); }
        } catch (error) { container.innerHTML = `<p class="text-danger">${error.message}</p>`; }
    };

    // --- LÓGICA DE RENDERIZADO ---
    const renderTabla = () => {
        const container = document.getElementById('tabla-usuarios-container');
        const filtro = document.getElementById('filtro-nombre').value.toLowerCase();
        const usuariosFiltrados = todosLosUsuarios.filter(u =>
            (u.nombre && u.nombre.toLowerCase().includes(filtro)) ||
            (u.correo && u.correo.toLowerCase().includes(filtro))
        );

        if (usuariosFiltrados.length === 0) {
            container.innerHTML = `<p class="text-white-50 text-center">No se encontraron empleados.</p>`;
            return;
        }

        const filasHTML = usuariosFiltrados.map(u => {
            const toggleBtnClass = vistaActual === 'activos' ? 'btn-success' : 'btn-secondary';
            const toggleBtnIcon = vistaActual === 'activos' ? 'bi-toggle-on' : 'bi-toggle-off';
            const toggleBtnTitle = vistaActual === 'activos' ? 'Desactivar' : 'Reactivar';

            return `
                <tr>
                    <td>${u.empleado_id}</td>
                    <td>${u.nombre} ${u.apellido_paterno}</td>
                    <td>${u.correo}</td>
                    <td>${u.telefono || 'N/A'}</td>
                    <td>${u.nombre_rol || 'N/A'}</td>
                    <td>
                        <div class="btn-group">
                            <button class="btn btn-sm btn-warning btn-edit-usuario" data-id="${u.empleado_id}" title="Editar"><i class="bi bi-pencil-fill"></i></button>
                            <button class="btn btn-sm ${toggleBtnClass} btn-toggle-status" data-id="${u.empleado_id}" title="${toggleBtnTitle}"><i class="bi ${toggleBtnIcon}"></i></button>
                            <button class="btn btn-sm btn-danger btn-delete-usuario" data-id="${u.empleado_id}" title="Eliminar Permanentemente"><i class="bi bi-trash-fill"></i></button>
                        </div>
                    </td>
                </tr>`;
        }).join('');

        container.innerHTML = `
            <table class="table table-dark table-striped table-hover">
                <thead><tr><th>ID</th><th>Nombre</th><th>Correo</th><th>Teléfono</th><th>Rol</th><th>Acciones</th></tr></thead>
                <tbody>${filasHTML}</tbody>
            </table>`;
    };

    // --- NUEVA FUNCIÓN AÑADIDA ---
    const actualizarValidacionDocumento = (modalEl) => {
        const tipoDocSelect = modalEl.querySelector('select[name="tipo_documento"]');
        const numDocInput = modalEl.querySelector('input[name="documento_identidad"]');
        const tipoSeleccionado = tipoDocSelect.value;

        // Reseteamos atributos
        numDocInput.removeAttribute('pattern');
        numDocInput.removeAttribute('maxlength');
        numDocInput.type = 'text'; // Valor por defecto

        switch (tipoSeleccionado) {
            case 'dni':
                numDocInput.type = 'tel'; // Usamos 'tel' para forzar teclado numérico en móviles
                numDocInput.pattern = "\\d{8}";
                numDocInput.maxLength = 8;
                numDocInput.placeholder = "8 dígitos numéricos";
                numDocInput.title = "El DNI debe contener 8 dígitos.";
                break;
            case 'carnet_extranjeria':
                numDocInput.pattern = "[a-zA-Z0-9]{1,12}";
                numDocInput.maxLength = 12;
                numDocInput.placeholder = "Hasta 12 caracteres";
                numDocInput.title = "Ingrese el número de carnet de extranjería.";
                break;
            default: // Pasaporte u otro
                numDocInput.pattern = ".{1,20}";
                numDocInput.maxLength = 20;
                numDocInput.placeholder = "Hasta 20 caracteres";
                numDocInput.title = "Ingrese el número de documento.";
                break;
        }
    };

    // --- LÓGICA DEL MODAL DE EDICIÓN/CREACIÓN (MODIFICADA) ---
    const showUsuarioModal = (usuario = {}) => {
        const isNew = !usuario.empleado_id;
        const modalId = 'usuarioModal';
        const oldModal = document.getElementById(modalId);
        if (oldModal) oldModal.remove();

        const modalHTML = `
            <div class="modal fade" id="${modalId}" tabindex="-1">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header"><h5 class="modal-title">${isNew ? 'Nuevo Empleado' : `Editando Empleado #${usuario.empleado_id}`}</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
                        <div class="modal-body">
                            <form id="usuario-form" novalidate>
                                <input type="hidden" name="id" value="${usuario.empleado_id || ''}">
                                <div class="row g-3">
                                    <div class="col-md-6"><label>Nombre</label><input type="text" name="nombre" class="form-control" value="${usuario.nombre || ''}" required></div>
                                    <div class="col-md-6"><label>Apellido Paterno</label><input type="text" name="apellido_paterno" class="form-control" value="${usuario.apellido_paterno || ''}" required></div>
                                    <div class="col-md-6"><label>Apellido Materno</label><input type="text" name="apellido_materno" class="form-control" value="${usuario.apellido_materno || ''}"></div>
                                    <div class="col-md-6"><label>Correo</label><input type="email" name="correo" class="form-control" value="${usuario.correo || ''}" required></div>
                                    <div class="col-md-6"><label>Contraseña</label><input type="password" name="contrasena" class="form-control" placeholder="${isNew ? 'Obligatorio' : 'Dejar en blanco para no cambiar'}" ${isNew ? 'required' : ''}></div>
                                    <div class="col-md-6"><label>Teléfono</label><input type="tel" name="telefono" class="form-control" value="${usuario.telefono || ''}" pattern="[0-9]*" title="Este campo solo admite números."></div>
                                    <div class="col-md-4"><label>Rol</label><select name="rol_id" class="form-select" required><option value="" disabled ${!usuario.rol_id ? 'selected' : ''}>Seleccione...</option><option value="1" ${usuario.rol_id == 1 ? 'selected' : ''}>Administrador</option><option value="2" ${usuario.rol_id == 2 ? 'selected' : ''}>Cocina</option><option value="4" ${usuario.rol_id == 4 ? 'selected' : ''}>Mesero</option></select></div>
                                    <div class="col-md-4"><label>Tipo Doc.</label><select name="tipo_documento" class="form-select" required><option value="dni" ${usuario.tipo_documento === 'dni' || !usuario.tipo_documento ? 'selected' : ''}>DNI</option><option value="carnet_extranjeria" ${usuario.tipo_documento == 'carnet_extranjeria' ? 'selected' : ''}>Carnet Ext.</option><option value="pasaporte" ${usuario.tipo_documento == 'pasaporte' ? 'selected' : ''}>Pasaporte</option></select></div>
                                    <div class="col-md-4"><label>N° Doc.</label><input type="text" name="documento_identidad" class="form-control" value="${usuario.documento_identidad || ''}" required></div>
                                    <div class="col-md-6"><label>Fecha Contratación</label><input type="date" name="fecha_contratacion" class="form-control" value="${usuario.fecha_contratacion || new Date().toISOString().slice(0, 10)}" required></div>
                                </div>
                            </form>
                        </div>
                        <div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button><button type="submit" form="usuario-form" class="btn btn-primary">Guardar</button></div>
                    </div>
                </div>
            </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const modalEl = document.getElementById(modalId);
        editModalInstance = new bootstrap.Modal(modalEl);

        const tipoDocSelect = modalEl.querySelector('select[name="tipo_documento"]');
        const numDocInput = modalEl.querySelector('input[name="documento_identidad"]');
        const telefonoInput = modalEl.querySelector('input[name="telefono"]');

        // Listener para limpiar caracteres no numéricos EN TIEMPO REAL
        numDocInput.addEventListener('input', () => {
            if (tipoDocSelect.value === 'dni') {
                numDocInput.value = numDocInput.value.replace(/[^0-9]/g, '');
            }
        });

        tipoDocSelect.addEventListener('change', () => {
            numDocInput.value = '';
            actualizarValidacionDocumento(modalEl);
        });
        telefonoInput.addEventListener('input', () => {
            // Elimina cualquier caracter que no sea un número en tiempo real
            telefonoInput.value = telefonoInput.value.replace(/[^0-9]/g, '');
        });

        actualizarValidacionDocumento(modalEl);

        const form = modalEl.querySelector('#usuario-form');
        form.addEventListener('submit', handleFormSubmit);
        modalEl.addEventListener('hidden.bs.modal', () => { form.removeEventListener('submit', handleFormSubmit); modalEl.remove(); });

        editModalInstance.show();
    };

    // --- LÓGICA DE EVENTOS (MODIFICADA) ---
    const handleFormSubmit = async (e) => {
        e.preventDefault();
        const form = e.target;

        // Validamos el formulario con Bootstrap
        if (!form.checkValidity()) {
            e.stopPropagation();
            form.classList.add('was-validated');
            showToast('Por favor, corrija los campos marcados.', 'danger');
            return;
        }
        form.classList.remove('was-validated');

        const id = form.querySelector('input[name="id"]').value;
        const action = id ? 'update_empleado' : 'create_empleado';
        const body = new URLSearchParams(new FormData(form));
        body.append('action', action);

        if (action === 'update_empleado' && !body.get('contrasena')) {
            body.delete('contrasena');
        } else if (action === 'create_empleado' && !body.get('contrasena')) {
            showToast('La contraseña es obligatoria para nuevos empleados.', 'danger');
            return;
        }

        try {
            const response = await fetch('../../../controller/EmpleadoAPIController.php', { method: 'POST', body });
            const contentType = response.headers.get("content-type");
            if (!contentType || !contentType.includes("application/json")) {
                const errorText = await response.text();
                throw new Error(`Respuesta inesperada del servidor: ${errorText}`);
            }
            const result = await response.json();
            if (result.success) {
                showToast(result.message, 'success');
                editModalInstance.hide();
                cargarUsuarios();
            } else { throw new Error(result.message); }
        } catch (error) { showToast(error.message, 'danger'); }
    };

    const attachEventListeners = () => {
        const mainContentEl = document.querySelector('#main-content');

        mainContentEl.querySelector('#filtro-nombre').addEventListener('input', renderTabla);
        mainContentEl.querySelector('#btn-nuevo-usuario').addEventListener('click', () => showUsuarioModal());

        mainContentEl.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                vistaActual = e.target.dataset.vista;
                mainContentEl.querySelector('.nav-link.active').classList.remove('active');
                e.target.classList.add('active');
                cargarUsuarios();
            });
        });

        mainContentEl.querySelector('#tabla-usuarios-container').addEventListener('click', (e) => {
            const editBtn = e.target.closest('.btn-edit-usuario');
            const toggleBtn = e.target.closest('.btn-toggle-status');
            const deleteBtn = e.target.closest('.btn-delete-usuario');

            if (editBtn) {
                triggerElement = editBtn;
                const usuario = todosLosUsuarios.find(u => u.empleado_id == editBtn.dataset.id);
                if (usuario) showUsuarioModal(usuario);
            }
            if (toggleBtn) {
                const id = toggleBtn.dataset.id;
                const accion = vistaActual === 'activos' ? 'desactivar' : 'reactivar';
                const color = vistaActual === 'activos' ? 'warning' : 'success';
                showConfirmModal(`Confirmar para ${accion}`, `<p>¿Estás seguro de que quieres <strong>${accion}</strong> a este empleado?</p>`, () => toggleStatusUsuario(id), color);
            }
            if (deleteBtn) {
                const id = deleteBtn.dataset.id;
                showConfirmModal('Confirmar Eliminación Permanente', `<p>¿Estás a punto de <strong>eliminar permanentemente</strong> al empleado con ID #${id}.</p><p class="text-danger mt-3"><i class="bi bi-exclamation-triangle-fill"></i> ¡Esta acción no se puede deshacer!</p><small class="text-white-50">Nota: La eliminación fallará si el empleado tiene pedidos registrados.</small>`, () => deleteUsuarioPermanente(id), 'danger');
            }
        });
    };

    // --- ACCIONES DE API ---
    const toggleStatusUsuario = async (id) => {
        try {
            const body = new URLSearchParams({ action: 'toggle_status_empleado', id });
            const response = await fetch('../../../controller/EmpleadoAPIController.php', { method: 'POST', body });
            const result = await response.json();
            if (result.success) {
                showToast(result.message, 'success');
                cargarUsuarios();
            } else { throw new Error(result.message); }
        } catch (error) { showToast(error.message, 'danger'); }
    };

    const deleteUsuarioPermanente = async (id) => {
        try {
            const body = new URLSearchParams({ action: 'delete_empleado_permanente', id });
            const response = await fetch('../../../controller/EmpleadoAPIController.php', { method: 'POST', body });
            const result = await response.json();
            if (result.success) {
                showToast(result.message, 'success');
                cargarUsuarios();
            } else { throw new Error(result.message); }
        } catch (error) { showToast(error.message, 'danger'); }
    };

    // --- FUNCIÓN DE MODAL DE CONFIRMACIÓN REUTILIZABLE ---
    const showConfirmModal = (title, message, onConfirm, color = 'danger') => {
        const modalId = 'confirmActionModal';
        const oldModal = document.getElementById(modalId);
        if (oldModal) oldModal.remove();
        const btnClass = `btn-${color}`;
        const headerClass = `bg-${color}`;
        const modalHTML = `
            <div class="modal fade" id="${modalId}" tabindex="-1">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content">
                        <div class="modal-header ${headerClass} text-white"><h5 class="modal-title">${title}</h5><button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button></div>
                        <div class="modal-body">${message}</div>
                        <div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn ${btnClass}" id="confirm-action-btn">Confirmar</button></div>
                    </div>
                </div>
            </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const confirmModalEl = document.getElementById(modalId);
        const confirmModal = new bootstrap.Modal(confirmModalEl);
        confirmModalEl.querySelector('#confirm-action-btn').onclick = () => { onConfirm(); confirmModal.hide(); };
        confirmModalEl.addEventListener('hidden.bs.modal', () => confirmModalEl.remove());
        confirmModal.show();
    };

    // --- REGISTRO DEL MÓDULO ---
    window.AppViews = window.AppViews || {};
    window.AppViews.gestion_empleados = { render };
})(window);