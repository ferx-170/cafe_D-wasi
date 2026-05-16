/**
 * ===================================================================
 * gestion_clientes.js
 * -------------------------------------------------------------------
 * Módulo de vista para la gestión completa de Clientes del Administrador.
 * - Implementa CRUD completo.
 * - Pestañas para Activos/Inactivos.
 * - Usa modales de Bootstrap para todas las acciones.
 * - Incluye botón y lógica para eliminación permanente con advertencia.
 * - Añadida validación de formulario y campo de teléfono.
 * ===================================================================
 */

(function(window) {
    // --- ESTADO GLOBAL ---
    let todosLosClientes = [];
    let vistaActual = 'activos';
    let editModalInstance = null;
    let triggerElement = null;

    // --- FUNCIÓN PRINCIPAL DE RENDERIZADO ---
    const render = async (mainContent) => {
        const viewHTML = `
            <div class="card">
                <div class="card-header">
                    <div class="d-flex justify-content-between align-items-center">
                        <h5 class="mb-0">Gestión de Clientes</h5>
                        <button class="btn btn-success" id="btn-nuevo-cliente"><i class="bi bi-person-plus-fill"></i> Nuevo Cliente</button>
                    </div>
                </div>
                <div class="card-body">
                    <ul class="nav nav-tabs mb-3">
                        <li class="nav-item"><a class="nav-link active" href="#" data-vista="activos">Activos</a></li>
                        <li class="nav-item"><a class="nav-link" href="#" data-vista="inactivos">Inactivos</a></li>
                    </ul>
                    <div class="row mb-3">
                        <div class="col-md-6"><input type="text" id="filtro-cliente-nombre" class="form-control" placeholder="Buscar por nombre o correo..."></div>
                    </div>
                    <div id="tabla-clientes-container" class="table-responsive"></div>
                </div>
            </div>`;
        mainContent.innerHTML = viewHTML;
        
        await cargarClientes();
        attachEventListeners();
    };
    
    // --- LÓGICA DE DATOS ---
    const cargarClientes = async () => {
        const container = document.getElementById('tabla-clientes-container');
        container.innerHTML = '<div class="text-center p-5"><div class="spinner-border text-warning"></div></div>';
        const endpoint = vistaActual === 'activos' ? 'get_active_clientes' : 'get_inactive_clientes';
        try {
            const response = await fetch(`../../../controller/ClienteAPIController.php?action=${endpoint}`);
            const result = await response.json();
            if (result.success) {
                todosLosClientes = result.data || [];
                renderTablaClientes();
            } else { throw new Error(result.message); }
        } catch (error) { container.innerHTML = `<p class="text-danger">${error.message}</p>`; }
    };
    
    // --- LÓGICA DE RENDERIZADO ---
    const renderTablaClientes = () => {
        const container = document.getElementById('tabla-clientes-container');
        const filtro = document.getElementById('filtro-cliente-nombre').value.toLowerCase();
        const clientesFiltrados = todosLosClientes.filter(c =>
            (c.nombre && c.nombre.toLowerCase().includes(filtro)) || 
            (c.correo && c.correo.toLowerCase().includes(filtro))
        );
        
        if (clientesFiltrados.length === 0) {
            container.innerHTML = `<p class="text-white-50 text-center">No se encontraron clientes.</p>`;
            return;
        }

        const filasHTML = clientesFiltrados.map(c => {
            const toggleBtnClass = vistaActual === 'activos' ? 'btn-danger' : 'btn-success';
            const toggleBtnIcon = vistaActual === 'activos' ? 'bi-toggle-off' : 'bi-toggle-on';
            const toggleBtnTitle = vistaActual === 'activos' ? 'Desactivar' : 'Reactivar';

            return `
                <tr>
                    <td>${c.cliente_id}</td>
                    <td>${c.nombre} ${c.apellido_paterno}</td>
                    <td>${c.correo}</td>
                    <td>${c.telefono || 'N/A'}</td>
                    <td><i class="bi bi-gem text-warning me-2"></i>${c.puntos}</td>
                    <td>
                        <div class="btn-group">
                            <button class="btn btn-sm btn-warning btn-edit-cliente" data-id="${c.cliente_id}" title="Editar"><i class="bi bi-pencil-fill"></i></button>
                            <button class="btn btn-sm ${toggleBtnClass} btn-toggle-status-cliente" data-id="${c.cliente_id}" title="${toggleBtnTitle}"><i class="bi ${toggleBtnIcon}"></i></button>
                            <button class="btn btn-sm btn-dark btn-delete-cliente" data-id="${c.cliente_id}" title="Eliminar Permanentemente"><i class="bi bi-trash-fill"></i></button>
                        </div>
                    </td>
                </tr>`;
        }).join('');

        container.innerHTML = `
            <table class="table table-dark table-striped table-hover">
                <thead><tr><th>ID</th><th>Nombre</th><th>Correo</th><th>Teléfono</th><th>Puntos</th><th>Acciones</th></tr></thead>
                <tbody>${filasHTML}</tbody>
            </table>`;
    };

    // --- LÓGICA DEL MODAL DE EDICIÓN/CREACIÓN (MODIFICADA) ---
    const showClienteModal = (cliente = {}) => {
        const isNew = !cliente.cliente_id;
        const modalId = 'clienteModal';
        const oldModal = document.getElementById(modalId);
        if (oldModal) oldModal.remove();

        const modalHTML = `
            <div class="modal fade" id="${modalId}" tabindex="-1">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header"><h5 class="modal-title">${isNew ? 'Nuevo Cliente' : `Editando Cliente #${cliente.cliente_id}`}</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
                        <div class="modal-body">
                            <form id="cliente-form" novalidate>
                                <input type="hidden" name="id" value="${cliente.cliente_id || ''}">
                                <div class="row g-3">
                                    <div class="col-md-6"><label>Nombre</label><input type="text" name="nombre" class="form-control" value="${cliente.nombre || ''}" required></div>
                                    <div class="col-md-6"><label>Apellido Paterno</label><input type="text" name="apellido_paterno" class="form-control" value="${cliente.apellido_paterno || ''}" required></div>
                                    <div class="col-md-6"><label>Apellido Materno</label><input type="text" name="apellido_materno" class="form-control" value="${cliente.apellido_materno || ''}"></div>
                                    <div class="col-md-6"><label>Correo</label><input type="email" name="correo" class="form-control" value="${cliente.correo || ''}" required></div>
                                    <div class="col-md-6"><label>Contraseña</label><input type="password" name="contrasena" class="form-control" placeholder="${isNew ? 'Obligatorio' : 'Dejar en blanco para no cambiar'}" ${isNew ? 'required' : ''}></div>
                                    
                                    <!-- CAMBIO: Añadido pattern y title para validación -->
                                    <div class="col-md-6"><label>Teléfono</label><input type="tel" name="telefono" class="form-control" value="${cliente.telefono || ''}" pattern="[0-9]*" title="Este campo solo admite números."></div>
                                    
                                    <div class="col-md-6"><label>Puntos</label><input type="number" name="puntos" class="form-control" value="${cliente.puntos || 0}" required></div>
                                    <div class="col-md-6 d-flex align-items-end"><div class="form-check"><input class="form-check-input" type="checkbox" name="esta_activo" id="cliente-esta-activo" ${isNew || cliente.esta_activo ? 'checked' : ''}><label class="form-check-label" for="cliente-esta-activo">Cliente Activo</label></div></div>
                                </div>
                            </form>
                        </div>
                        <div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button><button type="submit" form="cliente-form" class="btn btn-primary">Guardar</button></div>
                    </div>
                </div>
            </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const modalEl = document.getElementById(modalId);
        editModalInstance = new bootstrap.Modal(modalEl);

        // --- NUEVO LISTENER PARA EL TELÉFONO ---
        const telefonoInput = modalEl.querySelector('input[name="telefono"]');
        telefonoInput.addEventListener('input', () => {
            telefonoInput.value = telefonoInput.value.replace(/[^0-9]/g, '');
        });
        
        const form = modalEl.querySelector('#cliente-form');
        form.addEventListener('submit', handleFormSubmit);
        modalEl.addEventListener('hidden.bs.modal', () => { form.removeEventListener('submit', handleFormSubmit); modalEl.remove(); });
        editModalInstance.show();
    };
    
    // --- LÓGICA DE EVENTOS (CON VALIDACIÓN DE FORMULARIO) ---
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
        const action = id ? 'admin_update_cliente' : 'admin_create_cliente';
        const body = new URLSearchParams();
        new FormData(form).forEach((value, key) => {
            if (key !== 'esta_activo') body.append(key, value);
        });
        body.append('esta_activo', form.querySelector('input[name="esta_activo"]').checked ? '1' : '0');
        body.append('action', action);
        
        if (action === 'admin_update_cliente' && !body.get('contrasena')) {
            body.delete('contrasena');
        } else if (action === 'admin_create_cliente' && !body.get('contrasena')) {
            showToast('La contraseña es obligatoria para nuevos clientes.', 'danger'); return;
        }
        
        try {
            const response = await fetch('../../../controller/ClienteAPIController.php', { method: 'POST', body });
            const contentType = response.headers.get("content-type");
            if (!contentType || !contentType.includes("application/json")) {
                const errorText = await response.text(); throw new Error(`Respuesta inesperada: ${errorText}`);
            }
            const result = await response.json();
            if (result.success) {
                showToast(result.message, 'success');
                editModalInstance.hide();
                await cargarClientes();
            } else { throw new Error(result.message); }
        } catch(error) { showToast(error.message, 'danger'); }
    };

    const attachEventListeners = () => {
        const mainContentEl = document.querySelector('#main-content');
        
        mainContentEl.querySelector('#filtro-cliente-nombre').addEventListener('input', renderTablaClientes);
        mainContentEl.querySelector('#btn-nuevo-cliente').addEventListener('click', () => showClienteModal());
        
        mainContentEl.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                vistaActual = e.target.dataset.vista;
                mainContentEl.querySelector('.nav-link.active').classList.remove('active');
                e.target.classList.add('active');
                cargarClientes();
            });
        });

        mainContentEl.querySelector('#tabla-clientes-container').addEventListener('click', (e) => {
            const editBtn = e.target.closest('.btn-edit-cliente');
            const toggleBtn = e.target.closest('.btn-toggle-status-cliente');
            const deleteBtn = e.target.closest('.btn-delete-cliente');
            
            if (editBtn) {
                triggerElement = editBtn;
                const cliente = todosLosClientes.find(c => c.cliente_id == editBtn.dataset.id);
                if (cliente) showClienteModal(cliente);
            }
            if (toggleBtn) {
                const id = toggleBtn.dataset.id;
                const accion = vistaActual === 'activos' ? 'desactivar' : 'reactivar';
                const color = vistaActual === 'activos' ? 'danger' : 'success';
                showConfirmModal(`Confirmar para ${accion}`, `<p>¿Estás seguro de que quieres <strong>${accion}</strong> a este cliente?</p>`, () => toggleStatusCliente(id), color);
            }
            if(deleteBtn) {
                const id = deleteBtn.dataset.id;
                showConfirmModal(
                    'Confirmar Eliminación Permanente',
                    `<p>¿Estás a punto de <strong>eliminar permanentemente</strong> al cliente con ID #${id}?</p>
                     <p class="text-danger mt-3"><i class="bi bi-exclamation-triangle-fill"></i> ¡Esta acción no se puede deshacer!</p>
                     <small class="text-white-50">Si el cliente tiene pedidos o transacciones asociadas, la eliminación fallará para proteger la integridad de los datos. En ese caso, se recomienda desactivarlo.</small>`,
                    () => deleteClientePermanente(id),
                    'danger'
                );
            }
        });
    };
    
    // --- ACCIONES DE API ---
    const toggleStatusCliente = async (id) => {
        try {
            const body = new URLSearchParams({ action: 'admin_toggle_status', id });
            const response = await fetch('../../../controller/ClienteAPIController.php', { method: 'POST', body });
            const result = await response.json();
            if(result.success) {
                showToast(result.message, 'success');
                cargarClientes();
            } else { throw new Error(result.message); }
        } catch (error) { showToast(error.message, 'danger'); }
    };
    
    const deleteClientePermanente = async (id) => {
        try {
            const body = new URLSearchParams({ action: 'admin_delete_cliente', id });
            const response = await fetch('../../../controller/ClienteAPIController.php', { method: 'POST', body });
            const result = await response.json();
            if(result.success) {
                showToast(result.message, 'success');
                cargarClientes();
            } else { throw new Error(result.message); }
        } catch (error) { showToast(`Error: ${error.message}`, 'danger'); }
    };

    // --- FUNCIÓN DE MODAL DE CONFIRMACIÓN REUTILIZABLE ---
    const showConfirmModal = (title, message, onConfirm, color = 'danger') => {
        const modalId = 'confirmActionModal';
        const oldModal = document.getElementById(modalId);
        if (oldModal) oldModal.remove();
        const btnClass = `btn-${color}`;
        const headerClass = `bg-${color}`;
        const modalHTML = `<div class="modal fade" id="${modalId}" tabindex="-1"><div class="modal-dialog modal-dialog-centered"><div class="modal-content"><div class="modal-header ${headerClass} text-white"><h5 class="modal-title">${title}</h5><button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button></div><div class="modal-body">${message}</div><div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn ${btnClass}" id="confirm-action-btn">Confirmar</button></div></div></div></div>`;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const confirmModalEl = document.getElementById(modalId);
        const confirmModal = new bootstrap.Modal(confirmModalEl);
        confirmModalEl.querySelector('#confirm-action-btn').onclick = () => { onConfirm(); confirmModal.hide(); };
        confirmModalEl.addEventListener('hidden.bs.modal', () => confirmModalEl.remove());
        confirmModal.show();
    };
    
    // --- REGISTRO DEL MÓDULO ---
    window.AppViews = window.AppViews || {};
    window.AppViews.gestion_clientes = { render };
})(window);