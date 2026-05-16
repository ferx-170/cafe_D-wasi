/**
 * ===================================================================
 * historial_pedidos.js
 * -------------------------------------------------------------------
 * Módulo de vista para "Mis Pedidos" del cliente. (Versión Final Completa)
 * 
 * Funciones:
 * 1. Muestra los pedidos activos del cliente en formato de tarjetas.
 * 2. Muestra el historial completo de pedidos en una tabla.
 * 3. Permite al cliente editar sus pedidos si están en estado 'recibido' a través de un modal.
 * 4. El modal de edición permite cambiar mesa y cantidad de productos (+/-).
 * 5. Implementa un botón de refresco y una actualización automática simulada.
 * ===================================================================
 */

(function(window) {
    // --- ESTADO GLOBAL DEL MÓDULO ---
    let activeOrders = [];
    let fullHistory = [];
    let allProductsForMenu = [];
    let historyLoaded = false;
    let editModalInstance = null;
    let modalCart = [];
    let autoRefreshInterval = null;
    let triggerElement = null;

    // --- FUNCIÓN PRINCIPAL DE RENDERIZADO DE LA VISTA ---
    const render = async (mainContent) => {
        if (autoRefreshInterval) clearInterval(autoRefreshInterval);

        const viewStyles = `
            .pedidos-activos-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 1.5rem; }
            .order-card-cliente { background-color: var(--bs-dark-bg-subtle); border: 1px solid var(--bs-border-color); border-left-width: 5px; }
            .order-card-recibido { border-left-color: #0dcaf0; }
            .order-card-en_preparacion { border-left-color: #ffc107; }
            .order-card-listo { border-left-color: #198754; }
            .history-table { background-color: var(--bs-dark-bg-subtle); }
            .nav-tabs .nav-link { color: var(--bs-secondary-color); }
            .nav-tabs .nav-link.active { color: var(--bs-light); background-color: rgba(255,255,255,0.1); border-color: #444 #444 var(--bs-dark-bg-subtle); }
        `;
        
        const viewHTML = `
            <style>${viewStyles}</style>
            <div class="d-flex justify-content-between align-items-center mb-3">
                <h2 id="main-content-title">Mis Pedidos</h2>
                <button id="refresh-orders-btn-cliente" class="btn btn-sm btn-outline-secondary" title="Recargar datos"><i class="bi bi-arrow-clockwise"></i> Refrescar</button>
            </div>
            <ul class="nav nav-tabs mb-3" id="historialTab" role="tablist">
                <li class="nav-item" role="presentation"><button class="nav-link active" id="activos-cliente-tab" data-bs-toggle="tab" data-bs-target="#activos-cliente-pane" type="button">Pedidos Activos</button></li>
                <li class="nav-item" role="presentation"><button class="nav-link" id="historial-cliente-tab" data-bs-toggle="tab" data-bs-target="#historial-cliente-pane" type="button">Historial Completo</button></li>
            </ul>
            <div class="tab-content" id="historialTabContent">
                <div class="tab-pane fade show active" id="activos-cliente-pane" role="tabpanel"><div id="active-orders-container" class="pedidos-activos-grid"></div></div>
                <div class="tab-pane fade" id="historial-cliente-pane" role="tabpanel"><div id="full-history-container"></div></div>
            </div>
        `;
        mainContent.innerHTML = viewHTML;
        
        await loadActiveOrders();
        await preloadAllProducts();
        attachEventListeners();
        
        autoRefreshInterval = setInterval(loadActiveOrders, 30000);
    };
    
    // --- LÓGICA DE CARGA DE DATOS ---
    const preloadAllProducts = async () => {
        if (allProductsForMenu.length > 0) return;
        try {
            const response = await fetch('../../../controller/PedidoAPIController.php?action=get_menu_products');
            const result = await response.json();
            if (result.success) allProductsForMenu = result.data;
        } catch (error) { console.error("No se pudieron precargar los productos:", error); }
    };
    
    const loadActiveOrders = async () => {
        try {
            const clienteId = sessionStorage.getItem('userId');
            const response = await fetch(`../../../controller/PedidoClienteAPIController.php?action=clien_get_pedidos_activos&id=${clienteId}`);
            if (!response.ok) throw new Error('No se pudo conectar con la API.');
            const result = await response.json();
            if (result.success) {
                activeOrders = result.data;
                renderActiveOrders();
            } else { throw new Error(result.message || 'Error al obtener tus pedidos.'); }
        } catch (error) {
            console.error('Error cargando pedidos activos:', error);
            const container = document.getElementById('active-orders-container');
            if (container) container.innerHTML = `<p class="text-danger text-center col-12">${error.message}</p>`;
        }
    };
    
    const loadFullHistory = async () => {
        if (historyLoaded) return;
        const container = document.getElementById('full-history-container');
        container.innerHTML = '<div class="text-center"><div class="spinner-border spinner-border-sm"></div></div>';
        try {
            const clienteId = sessionStorage.getItem('userId');
            const response = await fetch(`../../../controller/PedidoClienteAPIController.php?action=clien_get_historial_completo&id=${clienteId}`);
            const result = await response.json();
            if (result.success) {
                fullHistory = result.data;
                renderHistoryTable();
                historyLoaded = true;
            } else { throw new Error(result.message); }
        } catch (error) { container.innerHTML = `<p class="text-danger">${error.message}</p>`; }
    };
    
    // --- LÓGICA DE RENDERIZADO DE INTERFAZ ---
    const renderActiveOrders = () => {
        const container = document.getElementById('active-orders-container');
        if (!container) return;
        if (activeOrders.length === 0) {
            container.innerHTML = '<div class="text-center p-5 text-white-50">No tienes pedidos activos en este momento.</div>';
            return;
        }
        container.innerHTML = activeOrders.map(order => createOrderCardHTML(order)).join('');
    };
    
    const createOrderCardHTML = (order) => {
        const isEditable = order.estado_pedido === 'recibido';
        return `
            <div class="card order-card-cliente order-card-${order.estado_pedido}" data-order-id="${order.pedido_id}">
                <div class="card-header d-flex justify-content-between">
                    <strong>Pedido #${order.pedido_id}</strong>
                    <span class="badge bg-${getStatusColor(order.estado_pedido)}">${order.estado_pedido.replace('_',' ').toUpperCase()}</span>
                </div>
                <div class="card-body">
                    <p class="mb-1"><small><strong>Mesa:</strong> ${order.numero_mesa || 'No especificada'}</small></p>
                    <p class="mb-1"><small><strong>Productos:</strong> ${order.productos_resumen || 'Sin productos'}</small></p>
                    <p class="fw-bold fs-5 text-end mt-2 mb-0">S/ ${parseFloat(order.monto_total).toFixed(2)}</p>
                </div>
                <div class="card-footer text-end">
                    <button class="btn btn-info btn-sm btn-edit-pedido-cliente" ${isEditable ? '' : 'disabled'} title="${isEditable ? 'Editar pedido' : 'Ya no se puede editar'}">
                        <i class="bi bi-pencil-fill"></i> Editar
                    </button>
                </div>
            </div>`;
    };

    const renderHistoryTable = () => {
        const container = document.getElementById('full-history-container');
        if (fullHistory.length === 0) {
            container.innerHTML = '<p class="text-white-50">Aún no tienes un historial de pedidos.</p>';
            return;
        }
        const tableRows = fullHistory.map(order => `
            <tr>
                <td>#${order.pedido_id}</td>
                <td><span class="badge bg-${getStatusColor(order.estado_pedido)}">${order.estado_pedido.replace(/_/g, ' ').toUpperCase()}</span></td>
                <td>S/ ${parseFloat(order.monto_total).toFixed(2)}</td>
                <td>${new Date(order.fecha_pedido).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</td>
            </tr>`).join('');
        container.innerHTML = `<table class="table table-dark table-striped table-hover history-table"><thead><tr><th>ID</th><th>Estado</th><th>Total</th><th>Fecha</th></tr></thead><tbody>${tableRows}</tbody></table>`;
    };

    const getStatusColor = (status) => {
        return { recibido: 'info', en_preparacion: 'warning', listo: 'success', entregado: 'primary', cancelado: 'danger' }[status] || 'secondary';
    };
    
    // --- LÓGICA DE EVENTOS Y MODAL ---
    const attachEventListeners = () => {
        const mainContentEl = document.getElementById('main-content');
        if (!mainContentEl) return;
        
        mainContentEl.querySelector('#refresh-orders-btn-cliente').addEventListener('click', loadActiveOrders);
        mainContentEl.querySelector('#historial-cliente-tab').addEventListener('shown.bs.tab', loadFullHistory);
        
        mainContentEl.querySelector('#active-orders-container').addEventListener('click', e => {
            const editBtn = e.target.closest('.btn-edit-pedido-cliente');
            if (editBtn) {
                triggerElement = editBtn;
                const orderId = editBtn.closest('.order-card-cliente').dataset.orderId;
                showEditModal(orderId);
            }
        });
        
        const observer = new MutationObserver(() => {
            if (!document.getElementById('historialTab')) {
                if (autoRefreshInterval) clearInterval(autoRefreshInterval);
                observer.disconnect();
            }
        });
        observer.observe(mainContentEl, { childList: true });
    };

    const showEditModal = async (orderId) => {
        if (!document.getElementById('editOrderModal')) {
            const modalHTML = `<div class="modal fade" id="editOrderModal" tabindex="-1"><div class="modal-dialog modal-lg"><div class="modal-content"><div class="modal-header"><h5 class="modal-title" id="editOrderModalLabel"></h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body"></div><div class="modal-footer justify-content-between"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button><button type="button" class="btn btn-primary" id="save-modal-changes-btn">Guardar Cambios</button></div></div></div></div>`;
            document.body.insertAdjacentHTML('beforeend', modalHTML);
            const modalEl = document.getElementById('editOrderModal');
            editModalInstance = new bootstrap.Modal(modalEl);
            modalEl.addEventListener('hidden.bs.modal', () => {
                if (triggerElement) triggerElement.focus();
            });
        }
        
        const modalTitle = document.querySelector('#editOrderModalLabel');
        const modalBody = document.querySelector('#editOrderModal .modal-body');
        modalTitle.textContent = `Cargando Pedido #${orderId}...`;
        modalBody.innerHTML = '<div class="text-center"><div class="spinner-border"></div></div>';
        editModalInstance.show();

        try {
            const response = await fetch(`../../../controller/PedidoClienteAPIController.php?action=clien_get_pedido_detallado&pedido_id=${orderId}`);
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
        const saveButton = document.getElementById('save-modal-changes-btn');
        const isEditable = pedido.estado_pedido === 'recibido';
        
        modalTitle.textContent = `Editando Pedido #${pedido.pedido_id} - Mesa ${pedido.numero_mesa || 'N/A'}`;
        
        modalCart = detalles.map(d => ({ id: d.producto_id, nombre: d.nombre_producto, precio: parseFloat(d.precio_unitario), cantidad: d.cantidad }));

        modalBody.innerHTML = `
            <div class="row g-4">
                <div class="col-md-7">
                    <h5>Productos del Pedido</h5>
                    <ul class="list-group" id="modal-current-items"></ul>
                    <div class="text-end fs-5 fw-bold mt-2">Total: <span id="modal-total-price">S/ 0.00</span></div>
                </div>
                <div class="col-md-5">
                    <h5>Editar Mesa</h5>
                    <input type="number" id="modal-mesa-numero" class="form-control mb-3" value="${pedido.numero_mesa || ''}" ${isEditable ? '' : 'disabled'}>
                    <h5>Añadir Producto</h5>
                    <div class="input-group"><input type="text" class="form-control" id="search-product-modal" placeholder="Buscar..." ${isEditable ? '' : 'disabled'}></div>
                    <div id="search-results-modal" class="list-group mt-1" style="max-height: 200px; overflow-y: auto;"></div>
                </div>
            </div>`;
            
        saveButton.style.display = isEditable ? 'block' : 'none';
        
        renderModalCart();
        attachModalEventListeners(pedido.pedido_id, saveButton);
    };

    const renderModalCart = () => {
        const list = document.getElementById('modal-current-items');
        const totalEl = document.getElementById('modal-total-price');
        const isEditable = document.getElementById('search-product-modal')?.disabled === false;
        
        list.innerHTML = '';
        let total = 0;
        
        if (modalCart.length === 0) {
            list.innerHTML = '<li class="list-group-item text-white-50">No hay productos en este pedido.</li>';
        } else {
            modalCart.forEach(item => {
                total += item.precio * item.cantidad;
                list.insertAdjacentHTML('beforeend', `
                    <li class="list-group-item d-flex justify-content-between align-items-center">
                        <div>
                            <span class="fw-bold">${item.nombre}</span><br>
                            <small class="text-white-50">S/ ${item.precio.toFixed(2)}</small>
                        </div>
                        <div class="d-flex align-items-center">
                            <button class="btn btn-sm btn-outline-secondary btn-modal-quantity" data-product-id="${item.id}" data-change="-1" ${isEditable ? '' : 'disabled'}>-</button>
                            <span class="mx-2">${item.cantidad}</span>
                            <button class="btn btn-sm btn-outline-secondary btn-modal-quantity" data-product-id="${item.id}" data-change="1" ${isEditable ? '' : 'disabled'}>+</button>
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
        const searchInput = modalBody.querySelector('#search-product-modal');
        const searchResults = modalBody.querySelector('#search-results-modal');
        const currentItemsList = modalBody.querySelector('#modal-current-items');

        // Listener para la búsqueda de productos
        searchInput.addEventListener('input', () => {
            const term = searchInput.value.toLowerCase();
            if (term.length < 2) {
                searchResults.innerHTML = '';
                return;
            }
            const filtered = allProductsForMenu.filter(p => p.nombre_producto.toLowerCase().includes(term));
            searchResults.innerHTML = filtered.map(p => `<a href="#" class="list-group-item list-group-item-action py-1" data-product-id="${p.producto_id}" data-product-name="${p.nombre_producto}" data-product-price="${p.precio}">${p.nombre_producto} - S/ ${p.precio}</a>`).join('');
        });
        
        // Listener para añadir un producto desde los resultados de búsqueda
        searchResults.addEventListener('click', e => {
            e.preventDefault();
            const link = e.target.closest('a');
            if (link) {
                const productId = parseInt(link.dataset.productId, 10);
                const product = { id: productId, nombre: link.dataset.productName, precio: parseFloat(link.dataset.productPrice) };
                
                const existingItem = modalCart.find(item => item.id === productId);
                if (existingItem) {
                    existingItem.cantidad++;
                } else {
                    modalCart.push({ ...product, cantidad: 1 });
                }
                
                renderModalCart();
                searchInput.value = '';
                searchResults.innerHTML = '';
            }
        });

        // Listener delegado para los botones de cantidad (+/-) en el carrito del modal
        currentItemsList.addEventListener('click', e => {
            const quantityBtn = e.target.closest('.btn-modal-quantity');
            if (quantityBtn) {
                const productId = quantityBtn.dataset.productId;
                const change = parseInt(quantityBtn.dataset.change, 10);
                handleModalQuantityChange(productId, change);
            }
        });

        // Listener para el botón de "Guardar Cambios"
        saveButton.onclick = async () => {
            const nuevaMesa = document.getElementById('modal-mesa-numero').value;
            
            saveButton.disabled = true;
            saveButton.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Guardando...';

            // Preparamos el cuerpo de la petición con todos los datos
            const body = new URLSearchParams({
                action: 'clien_update_full_pedido', // La nueva acción "todo en uno"
                pedido_id: pedidoId,
                mesa_id: nuevaMesa,
                productos: JSON.stringify(modalCart) // El estado final del carrito del modal
            });

            try {
                // Hacemos una única y simple llamada a la API
                const response = await fetch('../../../controller/PedidoClienteAPIController.php', {
                    method: 'POST',
                    body: body
                });
                const result = await response.json();
                
                if (result.success) {
                    // Si todo fue bien, mostramos el mensaje de éxito
                    showToast(result.message, 'success');
                    editModalInstance.hide();
                    loadActiveOrders(); // Recargamos la vista principal para ver los cambios
                } else {
                    // Si la API devuelve un error, lo lanzamos para que lo capture el catch
                    throw new Error(result.message || 'Error desconocido al guardar el pedido.');
                }
            } catch (error) {
                // Mostramos el mensaje de error en rojo
                showToast(error.message, 'danger');
            } finally {
                // Volvemos a habilitar el botón, haya habido éxito o error
                saveButton.disabled = false;
                saveButton.innerHTML = 'Guardar Cambios';
            }
        };
    };

    // --- REGISTRO DEL MÓDULO ---
    window.AppViews = window.AppViews || {};
    window.AppViews.historial_pedidos = { render };
})(window);