/**
 * ===================================================================
 * gestion_pedidos.js
 * -------------------------------------------------------------------
 * Módulo de vista para la gestión de pedidos con dos vistas:
 * 1. Tablero Kanban para pedidos activos (con Drag & Drop).
 * 2. Tabla con el historial de pedidos del día.
 * 3. Modal completo para ver, editar e imprimir pedidos.
 * ===================================================================
 */

(function(window) {
    // --- ESTADO GLOBAL ---
    let activeOrders = [], dailyHistory = [], allProductsForMenu = [];
    let historyLoaded = false, editModalInstance = null, modalCart = [], autoRefreshInterval = null, triggerElement = null;

    // --- FUNCIONES AUXILIARES ---
    const cleanup = () => {
        if (autoRefreshInterval) {
            clearInterval(autoRefreshInterval);
            autoRefreshInterval = null;
        }
        const modals = document.querySelectorAll('.modal-backdrop, #editOrderModal');
        modals.forEach(el => el.remove());
        // Limpiamos también los estilos de impresión por si acaso
        const printStyles = document.getElementById('comanda-print-styles');
        if (printStyles) printStyles.remove();
    };

    const escapeHTML = (str) => {
        const p = document.createElement('p');
        p.textContent = str;
        return p.innerHTML;
    };

    const injectPrintStyles = () => {
        if (document.getElementById('comanda-print-styles')) return;

        const style = document.createElement('style');
        style.id = 'comanda-print-styles';
        style.innerHTML = `
            @media print {
                body * {
                    visibility: hidden;
                }
                .comanda-print-area, .comanda-print-area * {
                    visibility: visible;
                }
                .comanda-print-area {
                    position: absolute;
                    left: 0;
                    top: 0;
                    width: 100%;
                    font-family: 'Courier New', Courier, monospace;
                    font-size: 10pt;
                    color: #000;
                    background: #fff;
                    padding: 10px;
                }
                .comanda-header { text-align: center; margin-bottom: 15px; }
                .comanda-header h3 { margin: 0; font-size: 16pt; }
                .comanda-header p { margin: 0; font-size: 9pt; }
                .comanda-info { font-size: 9pt; margin-bottom: 10px; border-top: 1px dashed #000; border-bottom: 1px dashed #000; padding: 5px 0;}
                .comanda-info .info-line { display: flex; justify-content: space-between; }
                .comanda-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
                .comanda-table th, .comanda-table td { padding: 2px; }
                .comanda-table thead { border-bottom: 1px dashed #000; }
                .comanda-table .col-cant { text-align: left; width: 15%; }
                .comanda-table .col-desc { text-align: left; }
                .comanda-table .col-pu, .comanda-table .col-total { text-align: right; width: 20%; }
                .comanda-total { text-align: right; font-size: 14pt; font-weight: bold; margin-top: 10px; }
            }
        `;
        document.head.appendChild(style);
    };

    // --- RENDER PRINCIPAL ---
    const render = async (mainContent) => {
        if (autoRefreshInterval) clearInterval(autoRefreshInterval);
        
        const viewHTML = `
            <div class="d-flex justify-content-between align-items-center mb-3">
                <h2 id="main-content-title" class="d-none d-lg-block">Gestión de Pedidos</h2>
                <button id="refresh-orders-btn" class="btn btn-sm btn-outline-secondary" title="Recargar datos"><i class="bi bi-arrow-clockwise"></i> Recargar</button>
            </div>
            
            <ul class="nav nav-tabs mb-3" id="vistaPrincipalTab" role="tablist">
                <li class="nav-item" role="presentation">
                    <button class="nav-link active" id="activos-main-tab" data-bs-toggle="tab" data-bs-target="#activos-main-pane" type="button">Pedidos Activos</button>
                </li>
                <li class="nav-item" role="presentation">
                    <button class="nav-link" id="historial-main-tab" data-bs-toggle="tab" data-bs-target="#historial-main-pane" type="button">Historial del Día</button>
                </li>
            </ul>

            <div class="tab-content" id="vistaPrincipalTabContent">
                <div class="tab-pane fade show active" id="activos-main-pane" role="tabpanel">
                    <div class="kanban-board">
                        <div class="kanban-column">
                            <h5 class="kanban-column-title text-info">RECIBIDO</h5>
                            <div id="col-recibido" class="list-group" data-state="recibido"></div>
                        </div>
                        <div class="kanban-column">
                            <h5 class="kanban-column-title text-warning">EN PREPARACIÓN</h5>
                            <div id="col-en_preparacion" class="list-group" data-state="en_preparacion"></div>
                        </div>
                        <div class="kanban-column">
                            <h5 class="kanban-column-title text-success">LISTO</h5>
                            <div id="col-listo" class="list-group" data-state="listo"></div>
                        </div>
                    </div>
                </div>
                <div class="tab-pane fade" id="historial-main-pane" role="tabpanel">
                    <div id="history-container"></div>
                </div>
            </div>
        `;
        mainContent.innerHTML = viewHTML;
        
        injectPrintStyles();
        await loadActiveOrders();
        await preloadAllProducts();
        initDragAndDrop();
        attachEventListeners();
        
        autoRefreshInterval = setInterval(loadActiveOrders, 30000);
    };
    
    // --- LÓGICA DE CARGA DE DATOS ---
    const preloadAllProducts = async () => {
        if (allProductsForMenu.length > 0) return;
        try {
            const response = await fetch('../../../controller/PedidoAPIController.php?action=get_menu_products');
            const result = await response.json();
            if (result.success) {
                allProductsForMenu = result.data;
            }
        } catch (error) { console.error("No se pudieron precargar los productos para el modal:", error); }
    };
    
    const loadActiveOrders = async () => {
        try {
            const response = await fetch('../../../controller/PedidoAPIController.php?action=emple_get_pedidos_activos');
            if (!response.ok) throw new Error('No se pudo conectar con la API.');
            const result = await response.json();
            if (result.success) {
                activeOrders = result.data;
                renderKanbanBoard();
            } else { throw new Error(result.message || 'Error al obtener los datos.'); }
        } catch (error) {
            console.error('Error cargando pedidos activos:', error);
            const kanbanBoard = document.querySelector('.kanban-board');
            if (kanbanBoard) kanbanBoard.innerHTML = `<p class="text-danger text-center col-12">${error.message}</p>`;
        }
    };

    const loadDailyHistory = async () => {
        if (historyLoaded) return;
        const container = document.getElementById('history-container');
        container.innerHTML = '<div class="text-center"><div class="spinner-border spinner-border-sm"></div></div>';
        try {
            const response = await fetch('../../../controller/PedidoAPIController.php?action=emple_get_pedidos_del_dia');
            const result = await response.json();
            if (result.success) {
                dailyHistory = result.data;
                renderHistoryTable();
                historyLoaded = true;
            } else { throw new Error(result.message); }
        } catch (error) { container.innerHTML = `<p class="text-danger">${error.message}</p>`; }
    };

    // --- LÓGICA DE RENDERIZADO DE INTERFAZ ---
    const renderKanbanBoard = () => {
        const cols = {
            recibido: document.getElementById('col-recibido'),
            en_preparacion: document.getElementById('col-en_preparacion'),
            listo: document.getElementById('col-listo')
        };
        Object.values(cols).forEach(col => { if(col) col.innerHTML = ''; });

        activeOrders.forEach(order => {
            if (cols[order.estado_pedido]) {
                cols[order.estado_pedido].insertAdjacentHTML('beforeend', createOrderCardHTML(order));
            }
        });
        Object.values(cols).forEach(col => {
            if (col && col.innerHTML === '') col.innerHTML = '<p class="text-white-50 small text-center mt-3">Sin pedidos</p>';
        });
    };

    const createOrderCardHTML = (order) => {
        return `
            <div class="card order-card order-card-${order.estado_pedido}" data-order-id="${order.pedido_id}">
                <div class="card-header d-flex justify-content-between">
                    <strong>Pedido #${order.pedido_id}</strong>
                    <span class="badge bg-secondary">Mesa ${order.numero_mesa || 'N/A'}</span>
                </div>
                <div class="card-body py-2">
                    <small class="text-white-50"><strong>Productos:</strong> ${order.productos_resumen || 'Sin productos'}</small>
                    ${order.notas ? `<hr class="my-1"><small class="text-warning fst-italic"><strong>Notas:</strong> ${order.notas}</small>` : ''}
                </div>
                <div class="card-footer d-flex justify-content-between align-items-center">
                    <div class="btn-group">
                        <button class="btn btn-info btn-sm btn-view-edit" title="Ver / Editar Pedido"><i class="bi bi-pencil-square"></i></button>
                        <button class="btn btn-danger btn-sm btn-cancel-order" title="Cancelar Pedido"><i class="bi bi-trash"></i></button>
                    </div>
                    <span class="fs-5 fw-bold text-end">S/ ${parseFloat(order.monto_total).toFixed(2)}</span>
                </div>
            </div>
        `;
    };

    const renderHistoryTable = () => {
        const container = document.getElementById('history-container');
        if (dailyHistory.length === 0) {
            container.innerHTML = '<p class="text-white-50">No hay pedidos registrados hoy.</p>';
            return;
        }
        const tableRows = dailyHistory.map(order => `
            <tr>
                <td>#${order.pedido_id}</td>
                <td><span class="badge bg-${getStatusColor(order.estado_pedido)}">${order.estado_pedido.replace(/_/g, ' ').toUpperCase()}</span></td>
                <td>Mesa ${order.numero_mesa || 'N/A'}</td>
                <td>S/ ${parseFloat(order.monto_total).toFixed(2)}</td>
                <td>${new Date(order.fecha_pedido).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
            </tr>`).join('');
        container.innerHTML = `<table class="table table-dark table-striped table-hover history-table"><thead><tr><th>ID</th><th>Estado</th><th>Mesa</th><th>Total</th><th>Hora</th></tr></thead><tbody>${tableRows}</tbody></table>`;
    };

    const getStatusColor = (status) => {
        return { recibido: 'info', en_preparacion: 'warning', listo: 'success', entregado: 'primary', cancelado: 'danger' }[status] || 'secondary';
    };
    
    // --- LÓGICA DE INTERACCIÓN ---
    const initDragAndDrop = () => {
        document.querySelectorAll('.list-group').forEach(column => {
            new Sortable(column, {
                group: 'pedidos', animation: 150, ghostClass: 'sortable-ghost', dragClass: 'sortable-drag',
                onEnd: (evt) => updateOrderStatus(evt.item.dataset.orderId, evt.to.dataset.state)
            });
        });
    };

    const updateOrderStatus = async (orderId, newState) => {
        try {
            const body = new URLSearchParams({ action: 'emple_update_estado', pedido_id: orderId, nuevo_estado: newState });
            const response = await fetch('../../../controller/PedidoAPIController.php', { method: 'POST', body });
            const result = await response.json();
            if (result.success) {
                showToast(`Pedido #${orderId} actualizado.`, 'success');
                const order = activeOrders.find(o => o.pedido_id == orderId);
                if (order) {
                    if (newState === 'entregado' || newState === 'cancelado') {
                        activeOrders = activeOrders.filter(o => o.pedido_id != orderId);
                    } else {
                        order.estado_pedido = newState;
                    }
                    renderKanbanBoard();
                }
            } else { throw new Error(result.message); }
        } catch (error) {
            showToast(`Error: ${error.message}`, 'danger');
            loadActiveOrders();
        }
    };
    
    const attachEventListeners = () => {
        const mainContentEl = document.querySelector('#main-content');
        if (!mainContentEl) return;

        mainContentEl.querySelector('#refresh-orders-btn').addEventListener('click', () => {
            if (mainContentEl.querySelector('#activos-main-pane.active')) {
                loadActiveOrders();
            } else {
                historyLoaded = false;
                loadDailyHistory();
            }
        });
        
        const historialTab = mainContentEl.querySelector('#historial-main-tab');
        if (historialTab) {
            historialTab.addEventListener('shown.bs.tab', loadDailyHistory);
        }

        const kanbanBoard = mainContentEl.querySelector('.kanban-board');
        if (kanbanBoard) {
            kanbanBoard.addEventListener('click', e => {
                const editBtn = e.target.closest('.btn-view-edit');
                const cancelBtn = e.target.closest('.btn-cancel-order');
                if (editBtn) {
                    triggerElement = editBtn;
                    showEditModal(editBtn.closest('.order-card').dataset.orderId);
                }
                if (cancelBtn) {
                    const orderId = cancelBtn.closest('.order-card').dataset.orderId;
                    if (confirm(`¿Seguro que quieres cancelar el Pedido #${orderId}?`)) {
                        updateOrderStatus(orderId, 'cancelado');
                    }
                }
            });
        }
    };

    // --- LÓGICA DE IMPRESIÓN ---
    const printComanda = async (orderId) => {
        try {
            // La llamada a la API no cambia, pero ahora la respuesta será más completa
            const response = await fetch(`../../../controller/PedidoAPIController.php?action=admin_get_pedido_detallado&id=${orderId}`);
            const result = await response.json();
            if (!result.success) throw new Error(result.message);
            
            const { pedido, detalles } = result.data;

            const printArea = document.createElement('div');
            printArea.className = 'comanda-print-area';

            const itemsHTML = detalles.map(item => `
                <tr>
                    <td class="col-cant">[${item.cantidad}]</td>
                    <td class="col-desc">${escapeHTML(item.nombre_producto)}</td>
                    <td class="col-pu">${parseFloat(item.precio_unitario).toFixed(2)}</td>
                    <td class="col-total">${(item.cantidad * item.precio_unitario).toFixed(2)}</td>
                </tr>
            `).join('');

            // --- LÍNEA CORREGIDA ---
            // Usamos 'pedido.nombre_empleado' que ahora viene de la API.
            // Si es un pedido hecho por un cliente, 'pedido.empleado_id' será NULL,
            // el JOIN no encontrará coincidencia y 'nombre_empleado' será NULL,
            // por lo que se mostrará 'N/A' correctamente.
            printArea.innerHTML = `
                <div class="comanda-header">
                    <h3>D'WASI</h3>
                    <p>CAFE - TOSTADURIA</p>
                    <p>Peruvian Coffee</p>
                </div>
                <div class="comanda-info">
                    <div class="info-line">
                        <span>Mesa: ${pedido.numero_mesa || 'N/A'}</span>
                        <span>Mozo: ${escapeHTML(pedido.nombre_empleado) || 'N/A'}</span>
                    </div>
                    <div class="info-line">
                        <span>Fecha y Hora: ${new Date(pedido.fecha_pedido).toLocaleString('es-PE')}</span>
                    </div>
                </div>
                <table class="comanda-table">
                    <thead>
                        <tr>
                            <th class="col-cant">[Cant.]</th><th class="col-desc">Descripción</th>
                            <th class="col-pu">P.U.</th><th class="col-total">Total</th>
                        </tr>
                    </thead>
                    <tbody>${itemsHTML}</tbody>
                </table>
                <div class="comanda-total">
                    TOTAL S/. ${parseFloat(pedido.monto_total).toFixed(2)}
                </div>
            `;
            
            document.body.appendChild(printArea);
            window.print();
            printArea.remove();

        } catch (error) {
            showToast(`Error al generar la comanda: ${error.message}`, 'danger');
        }
    };

    // --- LÓGICA DEL MODAL ---
    const showEditModal = async (orderId) => {
        if (!document.getElementById('editOrderModal')) {
            const modalHTML = `
                <div class="modal fade" id="editOrderModal" tabindex="-1">
                    <div class="modal-dialog modal-lg">
                        <div class="modal-content">
                            <div class="modal-header">
                                <h5 class="modal-title" id="editOrderModalLabel"></h5>
                                <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                            </div>
                            <div class="modal-body"></div>
                            <div class="modal-footer justify-content-between">
                                <div>
                                    <button type="button" class="btn btn-secondary" id="btn-imprimir-comanda">
                                        <i class="bi bi-printer-fill"></i> Imprimir Comanda
                                    </button>
                                </div>
                                <div>
                                    <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cerrar</button>
                                    <button type="button" class="btn btn-primary" id="save-modal-changes-btn-empleado">Guardar Cambios</button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>`;
            document.body.insertAdjacentHTML('beforeend', modalHTML);
            const modalEl = document.getElementById('editOrderModal');
            editModalInstance = new bootstrap.Modal(modalEl);
            modalEl.addEventListener('hidden.bs.modal', () => { if (triggerElement) triggerElement.focus(); });
        }
        
        const modalTitle = document.querySelector('#editOrderModalLabel');
        const modalBody = document.querySelector('#editOrderModal .modal-body');
        modalTitle.textContent = `Cargando Pedido #${orderId}...`;
        modalBody.innerHTML = '<div class="text-center"><div class="spinner-border"></div></div>';
        editModalInstance.show();

        try {
            const response = await fetch(`../../../controller/PedidoAPIController.php?action=admin_get_pedido_detallado&id=${orderId}`);
            const result = await response.json();
            if (result.success) {
                renderEditModalContent(result.data);
            } else { throw new Error(result.message); }
        } catch (error) { modalBody.innerHTML = `<p class="text-danger">${error.message}</p>`; }
    };

    const renderEditModalContent = (data) => {
        const { pedido, detalles } = data;
        const modalTitle = document.querySelector('#editOrderModalLabel');
        const modalBody = document.querySelector('#editOrderModal .modal-body');
        const saveButton = document.getElementById('save-modal-changes-btn-empleado');
        const isEditable = pedido.estado_pedido === 'recibido';
        
        modalTitle.textContent = `Editando Pedido #${pedido.pedido_id} - Mesa ${pedido.numero_mesa || 'N/A'}`;
        
        modalCart = detalles.map(d => ({ id: d.producto_id, nombre: d.nombre_producto, precio: parseFloat(d.precio_unitario), cantidad: d.cantidad }));

        modalBody.innerHTML = `
            <div class="row g-4">
                <div class="col-md-7">
                    <h5>Productos del Pedido</h5>
                    <ul class="list-group" id="modal-current-items-empleado" style="max-height: 250px; overflow-y: auto;"></ul>
                    <div class="text-end fs-5 fw-bold mt-2">Total: <span id="modal-total-price-empleado">S/ 0.00</span></div>
                </div>
                <div class="col-md-5">
                    <h5>Añadir Producto</h5>
                    <div class="input-group"><input type="text" class="form-control" id="search-product-modal-empleado" placeholder="Buscar..." ${isEditable ? '' : 'disabled'}></div>
                    <div id="search-results-modal-empleado" class="list-group mt-1" style="max-height: 200px; overflow-y: auto;"></div>
                    <hr>
                    <h5>Cambiar Estado</h5>
                    <select class="form-select" id="select-status-modal-empleado">
                        <option value="recibido" ${pedido.estado_pedido === 'recibido' ? 'selected' : ''}>Recibido</option>
                        <option value="en_preparacion" ${pedido.estado_pedido === 'en_preparacion' ? 'selected' : ''}>En Preparación</option>
                        <option value="listo" ${pedido.estado_pedido === 'listo' ? 'selected' : ''}>Listo</option>
                        <option value="entregado" ${pedido.estado_pedido === 'entregado' ? 'selected' : ''}>Entregado</option>
                    </select>
                </div>
            </div>`;
            
        saveButton.style.display = isEditable ? 'block' : 'none';
        
        renderModalCart();
        attachModalEventListeners(pedido.pedido_id, saveButton);
    };

    const renderModalCart = () => {
        const list = document.getElementById('modal-current-items-empleado');
        const totalEl = document.getElementById('modal-total-price-empleado');
        const searchInput = document.getElementById('search-product-modal-empleado');
        const isEditable = searchInput ? !searchInput.disabled : false;
        
        list.innerHTML = '';
        let total = 0;
        
        if (modalCart.length === 0) {
            list.innerHTML = '<li class="list-group-item text-white-50">No hay productos en este pedido.</li>';
        } else {
            modalCart.forEach(item => {
                total += item.precio * item.cantidad;
                list.insertAdjacentHTML('beforeend', `
                    <li class="list-group-item d-flex justify-content-between align-items-center">
                        <div><span class="fw-bold">${item.nombre}</span><br><small class="text-white-50">S/ ${item.precio.toFixed(2)}</small></div>
                        <div class="d-flex align-items-center">
                            <button type="button" class="btn btn-sm btn-outline-secondary btn-modal-quantity" data-product-id="${item.id}" data-change="-1" ${isEditable ? '' : 'disabled'}>-</button>
                            <span class="mx-2">${item.cantidad}</span>
                            <button type="button" class="btn btn-sm btn-outline-secondary btn-modal-quantity" data-product-id="${item.id}" data-change="1" ${isEditable ? '' : 'disabled'}>+</button>
                        </div>
                    </li>`);
            });
        }
        totalEl.textContent = `S/ ${total.toFixed(2)}`;
    };

    const handleModalQuantityChange = (productId, change) => {
        const productIdAsNumber = parseInt(productId, 10);
        const cartItem = modalCart.find(item => item.id === productIdAsNumber);
        if (!cartItem) return;
        cartItem.cantidad += change;
        if (cartItem.cantidad <= 0) {
            modalCart = modalCart.filter(item => item.id !== productIdAsNumber);
        }
        renderModalCart();
    };

    const attachModalEventListeners = (pedidoId, saveButton) => {
        const modalBody = document.querySelector('#editOrderModal .modal-body');
        const searchInput = modalBody.querySelector('#search-product-modal-empleado');
        const searchResults = modalBody.querySelector('#search-results-modal-empleado');
        const currentItemsList = modalBody.querySelector('#modal-current-items-empleado');
        const statusSelect = modalBody.querySelector('#select-status-modal-empleado');
        const printButton = document.getElementById('btn-imprimir-comanda');

        searchInput.addEventListener('input', () => {
            const term = searchInput.value.toLowerCase();
            if (term.length < 2) { searchResults.innerHTML = ''; return; }
            const filtered = allProductsForMenu.filter(p => p.nombre_producto.toLowerCase().includes(term));
            searchResults.innerHTML = filtered.map(p => `<a href="#" class="list-group-item list-group-item-action py-1" data-product-id="${p.producto_id}" data-product-name="${p.nombre_producto}" data-product-price="${p.precio}">${p.nombre_producto} - S/ ${p.precio}</a>`).join('');
        });
        
        searchResults.addEventListener('click', e => {
            e.preventDefault();
            const link = e.target.closest('a');
            if (link) {
                const productId = parseInt(link.dataset.productId, 10);
                const product = { id: productId, nombre: link.dataset.productName, precio: parseFloat(link.dataset.productPrice) };
                const existingItem = modalCart.find(item => item.id === productId);
                if (existingItem) { existingItem.cantidad++; } else { modalCart.push({ ...product, cantidad: 1 }); }
                renderModalCart();
                searchInput.value = '';
                searchResults.innerHTML = '';
            }
        });

        currentItemsList.addEventListener('click', e => {
            const quantityBtn = e.target.closest('.btn-modal-quantity');
            if (quantityBtn) {
                const productId = quantityBtn.dataset.productId;
                const change = parseInt(quantityBtn.dataset.change, 10);
                handleModalQuantityChange(productId, change);
            }
        });

        saveButton.onclick = async () => {
            saveButton.disabled = true;
            saveButton.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Guardando...';
            try {
                const body = new URLSearchParams({
                    action: 'emple_sync_pedido_detalles',
                    pedido_id: pedidoId,
                    productos: JSON.stringify(modalCart)
                });
                const response = await fetch('../../../controller/PedidoAPIController.php', { method: 'POST', body });
                const result = await response.json();
                if (result.success) {
                    showToast('Productos actualizados.', 'success');
                    loadActiveOrders();
                } else { throw new Error(result.message); }
            } catch (error) { showToast(error.message, 'danger'); }
            finally {
                saveButton.disabled = false;
                saveButton.innerHTML = 'Guardar Cambios';
            }
        };

        statusSelect.addEventListener('change', async () => {
            await updateOrderStatus(pedidoId, statusSelect.value);
            editModalInstance.hide();
        });

        printButton.addEventListener('click', () => {
            printComanda(pedidoId);
        });
    };

    // --- EXPOSICIÓN DEL MÓDULO ---
    window.AppViews = window.AppViews || {};
    window.AppViews.gestion_pedidos = {
        render,
        cleanup
    };
})(window);