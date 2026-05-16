/**
 * ===================================================================
 * pedidos_view.js (Versión Maestra Final)
 * -------------------------------------------------------------------
 * Módulo para la gestión completa de Pedidos y Mesas del Administrador.
 * Incluye todas las funcionalidades de CRUD para ambas entidades.
 * ===================================================================
 */

(function(window) {
    // --- ESTADO GLOBAL ---
    let todosLosPedidos = [], currentPage = 1, itemsPerPage = 10;
    let mesas = [], editingMesaId = null;
    let editModalInstance = null, mesasModalInstance = null;
    let allProductsForMenu = [], modalCart = [], triggerElement = null;

    // --- FUNCIONES AUXILIARES ---
    const escapeHTML = (str) => {
        if (str === null || str === undefined) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    };

    const showToast = (message, type = 'success') => {
        const toastContainer = document.querySelector('.toast-container') || document.createElement('div');
        if (!document.querySelector('.toast-container')) {
            toastContainer.className = 'toast-container position-fixed top-0 end-0 p-3';
            document.body.appendChild(toastContainer);
        }
        const toastHTML = `
            <div class="toast align-items-center text-white ${type === 'success' ? 'bg-success' : 'bg-danger'} border-0" role="alert" aria-live="assertive" aria-atomic="true">
                <div class="d-flex">
                    <div class="toast-body">${message}</div>
                    <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
                </div>
            </div>`;
        toastContainer.insertAdjacentHTML('beforeend', toastHTML);
        const toastEl = toastContainer.lastElementChild;
        const toast = new bootstrap.Toast(toastEl, { delay: 4000 });
        toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
        toast.show();
    };

    const showConfirmModal = (title, message, onConfirm) => {
        const modalId = 'adminConfirmModal';
        if (document.getElementById(modalId)) document.getElementById(modalId).remove();
        const modalHTML = `
            <div class="modal fade" id="${modalId}" tabindex="-1"><div class="modal-dialog modal-dialog-centered"><div class="modal-content">
                <div class="modal-header bg-danger text-white"><h5 class="modal-title">${title}</h5><button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button></div>
                <div class="modal-body">${message}</div>
                <div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn btn-danger" id="confirm-action-btn">Sí, Eliminar</button></div>
            </div></div></div>`;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const confirmModalEl = document.getElementById(modalId);
        const confirmModal = new bootstrap.Modal(confirmModalEl);
        confirmModalEl.querySelector('#confirm-action-btn').onclick = () => { onConfirm(); confirmModal.hide(); };
        confirmModalEl.addEventListener('hidden.bs.modal', () => confirmModalEl.remove());
        confirmModal.show();
    };

    // --- RENDER PRINCIPAL ---
    const render = async (mainContent) => {
        const viewHTML = `
            <div class="card">
                <div class="card-header"><h5 class="mb-0">Filtros de Búsqueda de Pedidos</h5></div>
                <div class="card-body">
                    <form id="filtros-pedidos-form" class="row g-3 align-items-end">
                        <div class="col-md-3"><label for="filtro-cliente-id" class="form-label">ID Cliente</label><input type="number" class="form-control" id="filtro-cliente-id" placeholder="Ej: 1"></div>
                        <div class="col-md-3"><label for="filtro-empleado-id" class="form-label">ID Empleado</label><input type="number" class="form-control" id="filtro-empleado-id" placeholder="Ej: 3"></div>
                        <div class="col-md-3"><label for="filtro-estado" class="form-label">Estado</label><select id="filtro-estado" class="form-select"><option value="">Todos</option><option value="recibido">Recibido</option><option value="en_preparacion">En Preparación</option><option value="listo">Listo</option><option value="entregado">Entregado</option><option value="cancelado">Cancelado</option></select></div>
                        <div class="col-md-3"><label for="filtro-fecha-inicio" class="form-label">Fecha Desde</label><input type="date" class="form-control" id="filtro-fecha-inicio"></div>
                        <div class="col-md-3"><label for="filtro-fecha-fin" class="form-label">Fecha Hasta</label><input type="date" class="form-control" id="filtro-fecha-fin"></div>
                        <div class="col-md-3"><button type="submit" class="btn btn-primary w-100">Filtrar</button></div>
                        <div class="col-md-3"><button type="reset" class="btn btn-secondary w-100" id="btn-limpiar-filtros">Limpiar</button></div>
                    </form>
                </div>
            </div>
            <div class="card mt-4">
                <div class="card-header d-flex justify-content-between align-items-center">
                    <h5 class="mb-0">Resultados de Pedidos</h5>
                    <div>
                        <button class="btn btn-info me-2" id="btn-gestionar-mesas"><i class="bi bi-table"></i> Gestionar Mesas</button>
                        <button class="btn btn-success" id="btn-nuevo-pedido"><i class="bi bi-plus-circle"></i> Nuevo Pedido</button>
                    </div>
                </div>
                <div class="card-body">
                    <div id="tabla-pedidos-container" class="table-responsive"></div>
                    <nav id="paginacion-container" class="mt-3"></nav>
                </div>
            </div>
        `;
        mainContent.innerHTML = viewHTML;
        
        await preloadAllProducts();
        await buscarPedidos();
        attachEventListeners(mainContent);
    };
    
    // --- LÓGICA DE DATOS Y RENDERIZADO DE PEDIDOS ---
    const preloadAllProducts = async () => {
        if (allProductsForMenu.length > 0) return;
        try {
            const response = await fetch('../../../controller/PedidoAPIController.php?action=get_menu_products');
            const result = await response.json();
            if (result.success) allProductsForMenu = result.data;
            else console.error("API no pudo precargar los productos:", result.message);
        } catch (error) { console.error("Error de red al precargar productos:", error); }
    };
    
    const buscarPedidos = async () => {
        const container = document.getElementById('tabla-pedidos-container');
        container.innerHTML = '<div class="text-center p-5"><div class="spinner-border text-warning"></div></div>';
        const filtros = {
            cliente_id: document.getElementById('filtro-cliente-id').value,
            empleado_id: document.getElementById('filtro-empleado-id').value,
            estado_pedido: document.getElementById('filtro-estado').value,
            fecha_inicio: document.getElementById('filtro-fecha-inicio').value,
            fecha_fin: document.getElementById('filtro-fecha-fin').value,
        };
        const queryParams = new URLSearchParams();
        for (const key in filtros) { if (filtros[key]) queryParams.append(key, filtros[key]); }
        try {
            const response = await fetch(`../../../controller/PedidoAPIController.php?action=admin_buscar_pedidos&${queryParams.toString()}`);
            if (!response.ok) throw new Error('Error en la respuesta de la API.');
            const result = await response.json();
            if (result.success) {
                todosLosPedidos = result.data;
                currentPage = 1;
                renderTablaPedidos();
                renderPaginacion();
            } else { throw new Error(result.message || 'No se pudieron buscar los pedidos.'); }
        } catch (error) { container.innerHTML = `<p class="text-danger text-center">${error.message}</p>`; }
    };

    const renderTablaPedidos = () => {
        const container = document.getElementById('tabla-pedidos-container');
        const start = (currentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        const pedidosPaginados = todosLosPedidos.slice(start, end);
        if (todosLosPedidos.length === 0) {
            container.innerHTML = '<p class="text-center text-white-50">No se encontraron pedidos con los filtros seleccionados.</p>';
            return;
        }
        const filasHTML = pedidosPaginados.map(pedido => `
            <tr>
                <td>${pedido.pedido_id}</td>
                <td>${escapeHTML(pedido.nombre_cliente) || 'No Registrado'}</td>
                <td>${escapeHTML(pedido.nombre_empleado) || 'N/A'}</td>
                <td>${new Date(pedido.fecha_pedido).toLocaleString()}</td>
                <td><span class="badge bg-${getStatusColor(pedido.estado_pedido)}">${escapeHTML(pedido.estado_pedido)}</span></td>
                <td>S/ ${parseFloat(pedido.monto_total).toFixed(2)}</td>
                <td>${pedido.es_canje == 1 ? 'Sí' : 'No'}</td>
                <td>${escapeHTML(pedido.numero_mesa) || 'N/A'}</td>
                <td>
                    <button class="btn btn-sm btn-warning btn-edit-admin" data-id="${pedido.pedido_id}" title="Editar Pedido"><i class="bi bi-pencil-fill"></i></button>
                    <button class="btn btn-sm btn-danger btn-delete-admin" data-id="${pedido.pedido_id}" title="Eliminar Pedido"><i class="bi bi-trash-fill"></i></button>
                </td>
            </tr>`).join('');
        container.innerHTML = `<table class="table table-dark table-striped table-hover"><thead><tr><th>ID</th><th>Cliente</th><th>Empleado</th><th>Fecha</th><th>Estado</th><th>Monto</th><th>Canje</th><th>Mesa</th><th>Acciones</th></tr></thead><tbody>${filasHTML}</tbody></table>`;
    };

    const renderPaginacion = () => {
        const container = document.getElementById('paginacion-container');
        container.innerHTML = '';
        const totalPages = Math.ceil(todosLosPedidos.length / itemsPerPage);
        if (totalPages <= 1) return;
        let paginacionHTML = '<ul class="pagination justify-content-center">';
        for (let i = 1; i <= totalPages; i++) {
            paginacionHTML += `<li class="page-item ${i === currentPage ? 'active' : ''}"><a class="page-link" href="#" data-page="${i}">${i}</a></li>`;
        }
        paginacionHTML += '</ul>';
        container.innerHTML = paginacionHTML;
    };

    const getStatusColor = (status) => {
        return { recibido: 'info', en_preparacion: 'warning', listo: 'success', entregado: 'primary', cancelado: 'danger' }[status] || 'secondary';
    };

    const showPedidoModal = async (pedido = {}) => {
        const isNew = !pedido.pedido_id;
        const modalId = 'adminPedidoModal';
        if (!document.getElementById(modalId)) {
            const modalHTML = `<div class="modal fade" id="${modalId}" tabindex="-1"><div class="modal-dialog modal-xl"><div class="modal-content"><div class="modal-header"><h5 class="modal-title" id="${modalId}Label"></h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body" id="${modalId}Body"></div><div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button><button type="submit" form="admin-pedido-form" class="btn btn-primary" id="btn-guardar-pedido-admin">Guardar Cambios</button></div></div></div></div>`;
            document.body.insertAdjacentHTML('beforeend', modalHTML);
            const modalEl = document.getElementById(modalId);
            editModalInstance = new bootstrap.Modal(modalEl);
            modalEl.addEventListener('hidden.bs.modal', () => { if (triggerElement) triggerElement.focus(); });
        }
        const modalLabel = document.getElementById(`${modalId}Label`);
        const modalBody = document.getElementById(`${modalId}Body`);
        modalLabel.textContent = `Cargando...`;
        modalBody.innerHTML = '<div class="text-center p-5"><div class="spinner-border"></div></div>';
        editModalInstance.show();
        if (isNew) {
            renderModalContent();
        } else {
            try {
                const response = await fetch(`../../../controller/PedidoAPIController.php?action=admin_get_pedido_detallado&id=${pedido.pedido_id}`);
                const result = await response.json();
                if (result.success) renderModalContent(result.data.pedido, result.data.detalles);
                else throw new Error(result.message);
            } catch (error) { modalBody.innerHTML = `<p class="text-danger">${error.message}</p>`; }
        }
    };
    
    const renderModalContent = (pedido = {}, detalles = []) => {
        const modalId = 'adminPedidoModal';
        const modalLabel = document.getElementById(`${modalId}Label`);
        const modalBody = document.getElementById(`${modalId}Body`);
        const isNew = !pedido.pedido_id;
        modalLabel.textContent = isNew ? 'Crear Nuevo Pedido' : `Editando Pedido #${pedido.pedido_id}`;
        modalCart = detalles.map(d => ({ id: d.producto_id, nombre: d.nombre_producto, precio: parseFloat(d.precio_unitario), cantidad: d.cantidad }));
        const selectEstadoHTML = ['recibido', 'en_preparacion', 'listo', 'entregado', 'cancelado'].map(e => `<option value="${e}" ${e === (pedido.estado_pedido || 'recibido') ? 'selected' : ''}>${e.replace('_', ' ').replace(/^\w/, c => c.toUpperCase())}</option>`).join('');
        modalBody.innerHTML = `
            <form id="admin-pedido-form">
                <input type="hidden" id="modal-pedido-id" value="${pedido.pedido_id || ''}">
                <div class="row g-3">
                    <div class="col-md-3"><label>ID Cliente</label><input type="number" class="form-control" id="modal-cliente-id" value="${pedido.cliente_id || ''}"></div>
                    <div class="col-md-3"><label>ID Empleado</label><input type="number" class="form-control" id="modal-empleado-id" value="${pedido.empleado_id || ''}"></div>
                    <div class="col-md-3"><label>ID Mesa</label><input type="number" class="form-control" id="modal-mesa-id" value="${pedido.numero_mesa || pedido.mesa_id || ''}"></div>
                    <div class="col-md-3"><label>Estado</label><select id="modal-estado" class="form-select">${selectEstadoHTML}</select></div>
                    <div class="col-md-12"><label>Notas</label><textarea id="modal-notas" class="form-control" rows="1">${escapeHTML(pedido.notas || '')}</textarea></div><hr class="my-3">
                    <div class="col-md-7">
                        <h5>Productos en el Pedido</h5><ul class="list-group" id="modal-current-items" style="max-height: 250px; overflow-y: auto;"></ul>
                        <div class="text-end fs-5 fw-bold mt-2">Total (autocalculado): <span id="modal-total-price">S/ 0.00</span></div>
                    </div>
                    <div class="col-md-5">
                        <h5>Añadir Producto</h5><div class="input-group"><input type="text" class="form-control" id="search-product-modal" placeholder="Buscar..."></div>
                        <div id="search-results-modal" class="list-group mt-1" style="max-height: 200px; overflow-y: auto;"></div>
                    </div>
                </div>
            </form>`;
        renderModalCart();
        attachModalEventListeners();
    };

    const renderModalCart = () => {
        const list = document.getElementById('modal-current-items');
        const totalEl = document.getElementById('modal-total-price');
        if (!list || !totalEl) return;
        list.innerHTML = '';
        let total = 0;
        if (modalCart.length === 0) {
            list.innerHTML = '<li class="list-group-item text-white-50">Añada productos desde el buscador.</li>';
        } else {
            modalCart.forEach(item => {
                total += item.precio * item.cantidad;
                list.insertAdjacentHTML('beforeend', `<li class="list-group-item d-flex justify-content-between align-items-center"><div><span class="fw-bold">${escapeHTML(item.nombre)}</span><br><small>S/ ${item.precio.toFixed(2)}</small></div><div class="d-flex align-items-center"><button type="button" class="btn btn-sm btn-outline-secondary btn-modal-quantity" data-product-id="${item.id}" data-change="-1">-</button><span class="mx-2">${item.cantidad}</span><button type="button" class="btn btn-sm btn-outline-secondary btn-modal-quantity" data-product-id="${item.id}" data-change="1">+</button></div></li>`);
            });
        }
        totalEl.textContent = `S/ ${total.toFixed(2)}`;
    };

    const handleModalQuantityChange = (productId, change) => {
        const productIdAsNumber = parseInt(productId, 10);
        const cartItem = modalCart.find(item => item.id === productIdAsNumber);
        if (!cartItem) return;
        cartItem.cantidad += change;
        if (cartItem.cantidad <= 0) modalCart = modalCart.filter(item => item.id !== productIdAsNumber);
        renderModalCart();
    };

    const guardarCambiosPedido = async () => {
        const form = document.getElementById('admin-pedido-form');
        const pedidoId = form.querySelector('#modal-pedido-id').value;
        const isNew = !pedidoId;
        const submitButton = document.getElementById('btn-guardar-pedido-admin');
        submitButton.disabled = true;
        submitButton.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Guardando...';
        try {
            if (isNew) {
                const pedidoBaseBody = new URLSearchParams({ action: 'admin_create_pedido', cliente_id: form.querySelector('#modal-cliente-id').value, empleado_id: form.querySelector('#modal-empleado-id').value, mesa_id: form.querySelector('#modal-mesa-id').value, notas: form.querySelector('#modal-notas').value });
                const resPedidoBase = await fetch('../../../controller/PedidoAPIController.php', { method: 'POST', body: pedidoBaseBody });
                const resultPedidoBase = await resPedidoBase.json();
                if (!resultPedidoBase.success) throw new Error(resultPedidoBase.message || "No se pudo crear el registro del pedido.");
                const finalPedidoId = resultPedidoBase.pedido_id;
                const bodyProductos = new URLSearchParams({ action: 'emple_sync_pedido_detalles', pedido_id: finalPedidoId, productos: JSON.stringify(modalCart) });
                const resSync = await fetch('../../../controller/PedidoAPIController.php', { method: 'POST', body: bodyProductos });
                const resultSync = await resSync.json();
                if (!resultSync.success) throw new Error(resultSync.message || "Error al guardar los productos.");
                showToast(`Pedido #${finalPedidoId} creado exitosamente.`, 'success');
            } else {
                const bodyUpdate = new URLSearchParams({ action: 'admin_update_pedido', id: pedidoId, cliente_id: form.querySelector('#modal-cliente-id').value, empleado_id: form.querySelector('#modal-empleado-id').value, mesa_id: form.querySelector('#modal-mesa-id').value, estado_pedido: form.querySelector('#modal-estado').value, notas: form.querySelector('#modal-notas').value });
                const resUpdate = await fetch('../../../controller/PedidoAPIController.php', { method: 'POST', body: bodyUpdate });
                const resultUpdate = await resUpdate.json();
                if (!resultUpdate.success) throw new Error(resultUpdate.message || "Error al actualizar datos del pedido.");
                const bodyProductos = new URLSearchParams({ action: 'emple_sync_pedido_detalles', pedido_id: pedidoId, productos: JSON.stringify(modalCart) });
                const resSync = await fetch('../../../controller/PedidoAPIController.php', { method: 'POST', body: bodyProductos });
                const resultSync = await resSync.json();
                if (!resultSync.success) throw new Error(resultSync.message || "Error al guardar los productos.");
                showToast(`Pedido #${pedidoId} actualizado exitosamente.`, 'success');
            }
            editModalInstance.hide();
            await buscarPedidos();
        } catch(error) { showToast(error.message, 'danger'); } finally { submitButton.disabled = false; submitButton.innerHTML = 'Guardar Cambios'; }
    };
    
    const eliminarPedido = async (id) => {
        try {
            const body = new URLSearchParams({ action: 'admin_delete_pedido', id: id });
            const response = await fetch('../../../controller/PedidoAPIController.php', { method: 'POST', body });
            const result = await response.json();
            if (result.success) { showToast(result.message, 'success'); await buscarPedidos(); } 
            else { throw new Error(result.message); }
        } catch (error) { showToast(error.message, 'danger'); }
    };

    // ===================================================================
    // --- SECCIÓN DE LÓGICA PARA GESTIONAR MESAS ---
    // ===================================================================
    const showMesasModal = async () => {
        const modalId = 'adminMesasModal';
        if (!document.getElementById(modalId)) {
            const modalHTML = `<div class="modal fade" id="${modalId}" tabindex="-1"><div class="modal-dialog modal-lg modal-dialog-centered"><div class="modal-content"><div class="modal-header"><h5 class="modal-title">Gestionar Mesas</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body" id="${modalId}Body"></div></div></div></div>`;
            document.body.insertAdjacentHTML('beforeend', modalHTML);
            mesasModalInstance = new bootstrap.Modal(document.getElementById(modalId));
        }
        document.getElementById(`${modalId}Body`).innerHTML = '<div class="text-center p-5"><div class="spinner-border"></div></div>';
        mesasModalInstance.show();
        try {
            const response = await fetch('../../../controller/MesaAPIController.php?action=admin_get_mesas');
            const result = await response.json();
            if (result.success) { mesas = result.data; renderMesasContent(); } 
            else { throw new Error(result.message); }
        } catch (error) { document.getElementById(`${modalId}Body`).innerHTML = `<p class="text-danger">${error.message}</p>`; }
    };

    const renderMesasContent = (mesaParaEditar = null) => {
        const modalBody = document.getElementById('adminMesasModalBody');
        editingMesaId = mesaParaEditar ? mesaParaEditar.mesa_id : null;
        const filasHTML = mesas.map(mesa => `
            <tr>
                <td>${mesa.mesa_id}</td>
                <td>${escapeHTML(mesa.numero_mesa)}</td>
                <td>${escapeHTML(mesa.descripcion)}</td>
                <td><span class="badge bg-${mesa.esta_activa == 1 ? 'success' : 'secondary'}">${mesa.esta_activa == 1 ? 'Activa' : 'Inactiva'}</span></td>
                <td>
                    <div class="btn-group">
                        <button class="btn btn-sm btn-warning btn-edit-mesa" data-id="${mesa.mesa_id}"><i class="bi bi-pencil-fill"></i></button>
                        <button class="btn btn-sm ${mesa.esta_activa == 1 ? 'btn-danger' : 'btn-success'} btn-toggle-mesa" data-id="${mesa.mesa_id}">
                            <i class="bi ${mesa.esta_activa == 1 ? 'bi-toggle-off' : 'bi-toggle-on'}"></i>
                        </button>
                    </div>
                </td>
            </tr>`).join('');
        const formHTML = `
            <h6 class="mt-4">${editingMesaId ? `Editando Mesa #${editingMesaId}` : 'Añadir Nueva Mesa'}</h6>
            <form id="mesa-form" class="row g-2 align-items-end">
                <input type="hidden" name="id" value="${editingMesaId || ''}">
                <div class="col-sm-3"><label>Número</label><input type="number" name="numero_mesa" class="form-control" value="${escapeHTML(mesaParaEditar?.numero_mesa || '')}" required></div>
                <div class="col-sm-6"><label>Descripción</label><input type="text" name="descripcion" class="form-control" value="${escapeHTML(mesaParaEditar?.descripcion || '')}"></div>
                <div class="col-sm-3"><button type="submit" class="btn btn-primary w-100">${editingMesaId ? 'Actualizar' : 'Añadir'}</button></div>
            </form>`;
        modalBody.innerHTML = `
            <div class="table-responsive" style="max-height: 300px;">
                <table class="table table-sm table-dark table-striped table-hover">
                    <thead><tr><th>ID</th><th>Número</th><th>Descripción</th><th>Estado</th><th>Acciones</th></tr></thead>
                    <tbody>${filasHTML}</tbody>
                </table>
            </div>
            ${formHTML}`;
        modalBody.querySelector('#mesa-form').addEventListener('submit', guardarMesa);
    };

    const guardarMesa = async (e) => {
        e.preventDefault();
        const form = e.target;
        const id = form.querySelector('input[name="id"]').value;
        const action = id ? 'admin_update_mesa' : 'admin_create_mesa';
        const body = new URLSearchParams(new FormData(form));
        body.append('action', action);
        try {
            const response = await fetch('../../../controller/MesaAPIController.php', { method: 'POST', body });
            const result = await response.json();
            if (result.success) { showToast(result.message, 'success'); await showMesasModal(); } 
            else { throw new Error(result.message); }
        } catch (error) { showToast(error.message, 'danger'); }
    };
    
    const toggleStatusMesa = async (id) => {
        try {
            const body = new URLSearchParams({ action: 'admin_toggle_status_mesa', id: id });
            const response = await fetch('../../../controller/MesaAPIController.php', { method: 'POST', body });
            const result = await response.json();
            if (result.success) { showToast(result.message, 'success'); await showMesasModal(); } 
            else { throw new Error(result.message); }
        } catch (error) { showToast(error.message, 'danger'); }
    };

    // --- LÓGICA DE EVENTOS ---
    const attachEventListeners = (mainContent) => {
        const form = document.getElementById('filtros-pedidos-form');
        form.addEventListener('submit', (e) => { e.preventDefault(); buscarPedidos(); });
        form.querySelector('#btn-limpiar-filtros').addEventListener('click', () => { form.reset(); buscarPedidos(); });
        document.getElementById('paginacion-container').addEventListener('click', (e) => { if(e.target.tagName === 'A') { e.preventDefault(); currentPage = parseInt(e.target.dataset.page, 10); renderTablaPedidos(); renderPaginacion(); }});
        document.getElementById('btn-nuevo-pedido').addEventListener('click', () => showPedidoModal());
        document.getElementById('btn-gestionar-mesas').addEventListener('click', showMesasModal);
        document.getElementById('tabla-pedidos-container').addEventListener('click', (e) => {
            const btnEditar = e.target.closest('.btn-edit-admin');
            const btnEliminar = e.target.closest('.btn-delete-admin');
            if (btnEditar) { triggerElement = btnEditar; const pedidoId = btnEditar.dataset.id; const pedido = todosLosPedidos.find(p => p.pedido_id == pedidoId); if (pedido) showPedidoModal(pedido); }
            if (btnEliminar) { const pedidoId = btnEliminar.dataset.id; showConfirmModal('Confirmar Eliminación', `<p>¿Estás seguro de que quieres <strong>eliminar permanentemente</strong> el Pedido #${pedidoId}?</p><p class="text-danger mt-3"><i class="bi bi-exclamation-triangle-fill"></i> <strong>Advertencia:</strong> Esta acción no se puede deshacer.</p><small class="text-white-50">Nota: La eliminación podría fallar si el pedido está referenciado en otras tablas (ej. transacciones de puntos).</small>`, () => eliminarPedido(pedidoId)); }
        });

        document.body.addEventListener('click', (e) => {
            if (e.target.closest('#adminMesasModalBody')) {
                const editBtn = e.target.closest('.btn-edit-mesa');
                if (editBtn) { const mesa = mesas.find(m => m.mesa_id == editBtn.dataset.id); if (mesa) renderMesasContent(mesa); }
                const toggleBtn = e.target.closest('.btn-toggle-mesa');
                if (toggleBtn) { toggleStatusMesa(toggleBtn.dataset.id); }
            }
        });
        
        document.body.addEventListener('submit', async (e) => {
            if (e.target.id === 'admin-pedido-form') { e.preventDefault(); await guardarCambiosPedido(); }
        });
    };
    
    const attachModalEventListeners = () => {
        const modalBody = document.getElementById('adminPedidoModalBody');
        const searchInput = modalBody.querySelector('#search-product-modal');
        const searchResults = modalBody.querySelector('#search-results-modal');
        const currentItemsList = modalBody.querySelector('#modal-current-items');
        searchInput.addEventListener('input', () => { const term = searchInput.value.toLowerCase(); if (term.length < 2) { searchResults.innerHTML = ''; return; } const filtered = allProductsForMenu.filter(p => p.nombre_producto.toLowerCase().includes(term)); searchResults.innerHTML = filtered.map(p => `<a href="#" class="list-group-item list-group-item-action py-1" data-product-id="${p.producto_id}" data-product-name="${p.nombre_producto}" data-product-price="${p.precio}">${p.nombre_producto} - S/ ${p.precio}</a>`).join(''); });
        searchResults.addEventListener('click', e => { e.preventDefault(); const link = e.target.closest('a'); if (link) { const productId = parseInt(link.dataset.productId, 10); const product = { id: productId, nombre: link.dataset.productName, precio: parseFloat(link.dataset.productPrice) }; const existingItem = modalCart.find(item => item.id === productId); if (existingItem) { existingItem.cantidad++; } else { modalCart.push({ ...product, cantidad: 1 }); } renderModalCart(); searchInput.value = ''; searchResults.innerHTML = ''; } });
        currentItemsList.addEventListener('click', e => { const quantityBtn = e.target.closest('.btn-modal-quantity'); if (quantityBtn) { const productId = quantityBtn.dataset.productId; const change = parseInt(quantityBtn.dataset.change, 10); handleModalQuantityChange(productId, change); } });
    };
    
    window.AppViews = window.AppViews || {};
    window.AppViews.pedidos_admin = { render };

})(window);