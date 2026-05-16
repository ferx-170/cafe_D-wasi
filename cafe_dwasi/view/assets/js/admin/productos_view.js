(function(window) {
    // --- ESTADO GLOBAL ---
    let productos = [], categorias = [], editingId = null, currentStatusFilter = '1', triggerElement = null;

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

    const showConfirmModal = (title, message, onConfirm, color = 'danger') => {
        const modalId = 'adminConfirmModal';
        if (document.getElementById(modalId)) document.getElementById(modalId).remove();
        const modalHTML = `
            <div class="modal fade" id="${modalId}" tabindex="-1">
                <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
                    <div class="modal-header bg-${color} text-white"><h5 class="modal-title">${title}</h5><button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button></div>
                    <div class="modal-body">${message}</div>
                    <div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn btn-${color}" id="confirm-action-btn">Confirmar</button></div>
                </div></div>
            </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const confirmModalEl = document.getElementById(modalId);
        const confirmModal = new bootstrap.Modal(confirmModalEl);
        confirmModalEl.querySelector('#confirm-action-btn').onclick = () => { onConfirm(); confirmModal.hide(); };
        confirmModalEl.addEventListener('hidden.bs.modal', () => { if (triggerElement) triggerElement.focus(); confirmModalEl.remove(); });
        confirmModal.show();
    };

    const showErrorModal = (title, message) => {
        const modalId = 'adminErrorModal';
        if (document.getElementById(modalId)) document.getElementById(modalId).remove();
        const modalHTML = `
            <div class="modal fade" id="${modalId}" tabindex="-1">
                <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
                    <div class="modal-header bg-warning text-dark"><h5 class="modal-title">${title}</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
                    <div class="modal-body">${message}</div>
                    <div class="modal-footer"><button type="button" class="btn btn-primary" data-bs-dismiss="modal">Entendido</button></div>
                </div></div>
            </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const errorModalEl = document.getElementById(modalId);
        const errorModal = new bootstrap.Modal(errorModalEl);
        errorModalEl.addEventListener('hidden.bs.modal', () => { if (triggerElement) triggerElement.focus(); errorModalEl.remove(); });
        errorModal.show();
    };

    // --- LÓGICA DE DATOS ---
    const fetchAndReloadAllData = async () => {
        try {
            const [productosRes, categoriasRes] = await Promise.all([
                fetch('../../../controller/ProductoAPIController.php?action=get_productos'),
                fetch('../../../controller/CategoriaAPIController.php?action=get_categorias')
            ]);
            if (!productosRes.ok || !categoriasRes.ok) throw new Error('Error al conectar con la API.');
            const [productosResult, categoriasResult] = await Promise.all([productosRes.json(), categoriasRes.json()]);
            if (!productosResult.success || !categoriasResult.success) throw new Error(productosResult.message || categoriasResult.message);
            productos = productosResult.data;
            categorias = categoriasResult.data;
            renderProductos();
        } catch (error) { showToast(error.message, 'danger'); }
    };

    // --- LÓGICA DE ELIMINACIÓN ---
    const deleteProduct = async (id) => {
        try {
            const body = new URLSearchParams({ action: 'delete_producto', id: id });
            const response = await fetch('../../../controller/ProductoAPIController.php', { method: 'POST', body });
            const result = await response.json();
            if (response.ok && result.success) {
                showToast(result.message, 'success');
                await fetchAndReloadAllData();
            } else {
                showErrorModal('Eliminación Bloqueada', `<p>${result.message}</p><hr><p class="mb-0"><strong>Recomendación:</strong> Desactive el producto desde "Editar".</p>`);
            }
        } catch (error) { showToast(`Ocurrió un error inesperado al eliminar.`, 'danger'); }
    };
    
    // --- LÓGICA DE RENDERIZADO ---
    const renderProductos = () => {
        const containerActivos = document.getElementById('productos-container');
        const containerInactivos = document.getElementById('productos-container-inactive');
        const searchTerm = document.getElementById('search-input').value.toLowerCase();
        const categoryFilter = document.getElementById('category-filter').value;
        if (!containerActivos || !containerInactivos) return;
        containerActivos.innerHTML = '';
        containerInactivos.innerHTML = '';
        const productosFiltrados = productos.filter(p => p.nombre_producto.toLowerCase().includes(searchTerm) && (categoryFilter === '' || p.categoria_id == categoryFilter));
        let activosHTML = '', inactivosHTML = '';
        productosFiltrados.forEach(p => {
            let imageUrl = String(p.url_imagen || '').startsWith('http') ? p.url_imagen : `../../../views/assets/imagenes/${String(p.url_imagen || '').replace('images/','')}`;
            const fallbackImageUrl = `../../../views/assets/imagenes/placeholder.png`;
            const cardHTML = `<div class="col"><div class="card h-100 product-card"><img src="${imageUrl}" class="card-img-top" alt="${escapeHTML(p.nombre_producto)}" onerror="this.onerror=null; this.src='${fallbackImageUrl}';"><div class="card-body d-flex flex-column"><h5 class="card-title">${escapeHTML(p.nombre_producto)}</h5><p class="card-text text-white-50 small">${escapeHTML(p.nombre_categoria)}</p><p class="card-text price mt-auto text-end fs-5 fw-bold">S/ ${parseFloat(p.precio).toFixed(2)}</p></div><div class="card-footer d-flex justify-content-between align-items-center"><span class="badge ${p.esta_disponible == 1 ? 'bg-success' : 'bg-secondary'}">${p.esta_disponible == 1 ? 'Disponible' : 'No Disponible'}</span><div><button class="btn btn-sm btn-warning btn-edit" data-id="${p.producto_id}" title="Editar"><i class="bi bi-pencil-fill"></i></button><button class="btn btn-sm btn-danger btn-delete" data-id="${p.producto_id}" title="Eliminar"><i class="bi bi-trash-fill"></i></button></div></div></div></div>`;
            if (p.esta_disponible == 1) activosHTML += cardHTML; else inactivosHTML += cardHTML;
        });
        containerActivos.innerHTML = activosHTML || '<p class="text-center text-white-50 col-12">No hay productos disponibles con los filtros actuales.</p>';
        containerInactivos.innerHTML = inactivosHTML || '<p class="text-center text-white-50 col-12">No hay productos no disponibles con los filtros actuales.</p>';
    };

    const showProductModal = (producto = {}) => {
        editingId = producto.producto_id || null;
        document.getElementById('modal-title').textContent = editingId ? 'Editar Producto' : 'Nuevo Producto';
        const form = document.getElementById('product-form');
        form.reset();
        form.querySelector('#producto-id').value = editingId || '';
        form.querySelector('#producto-nombre').value = producto.nombre_producto || '';
        form.querySelector('#producto-descripcion').value = producto.descripcion || '';
        form.querySelector('#producto-precio').value = producto.precio || '';
        form.querySelector('#producto-categoria').value = producto.categoria_id || '';
        form.querySelector('#producto-imagen').value = producto.url_imagen || '';
        form.querySelector('#producto-puntos').value = producto.costo_puntos || '';
        form.querySelector('#producto-disponible').checked = (producto.esta_disponible == 1 || producto.esta_disponible === undefined);
        new bootstrap.Modal(document.getElementById('product-modal')).show();
    };
    
    // --- ASIGNACIÓN DE EVENT LISTENERS (SEPARADA) ---
    const attachEventListeners = (mainContent) => {
        document.getElementById('search-input').addEventListener('input', renderProductos);
        document.getElementById('category-filter').addEventListener('change', renderProductos);
        document.getElementById('btn-new-producto').addEventListener('click', (e) => {
            triggerElement = e.currentTarget;
            showProductModal();
        });
        
        document.querySelectorAll('#product-status-filter .nav-link').forEach(button => {
            button.addEventListener('click', () => {
                document.querySelector('#product-status-filter .nav-link.active').classList.remove('active');
                button.classList.add('active');
                currentStatusFilter = button.getAttribute('data-status');
                if (currentStatusFilter === '1') {
                    document.getElementById('active-panel').style.display = 'block';
                    document.getElementById('inactive-panel').style.display = 'none';
                } else {
                    document.getElementById('active-panel').style.display = 'none';
                    document.getElementById('inactive-panel').style.display = 'block';
                }
            });
        });
        
        document.getElementById('inactive-panel').style.display = 'none';

        mainContent.addEventListener('click', (e) => {
            const editButton = e.target.closest('.btn-edit');
            if (editButton) {
                triggerElement = editButton;
                const id = editButton.dataset.id;
                const producto = productos.find(p => p.producto_id == id);
                if (producto) showProductModal(producto);
            }
            
            const deleteButton = e.target.closest('.btn-delete');
            if (deleteButton) {
                triggerElement = deleteButton;
                const id = deleteButton.dataset.id;
                const producto = productos.find(p => p.producto_id == id);
                if (!producto) return;
                showConfirmModal('Confirmar Eliminación Permanente', `¿Seguro que quieres <strong>eliminar</strong> el producto "${escapeHTML(producto.nombre_producto)}"?`, () => deleteProduct(id));
            }
        });
        
        document.getElementById('product-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (!form.checkValidity()) { e.stopPropagation(); form.classList.add('was-validated'); return; }

            const body = new URLSearchParams();
            body.append('nombre', form.querySelector('#producto-nombre').value);
            body.append('descripcion', form.querySelector('#producto-descripcion').value);
            body.append('precio', form.querySelector('#producto-precio').value);
            body.append('categoria_id', form.querySelector('#producto-categoria').value);
            body.append('url_imagen', form.querySelector('#producto-imagen').value);
            const costoPuntosInput = form.querySelector('#producto-puntos').value;
            body.append('costo_puntos', costoPuntosInput === '' ? '' : (parseInt(costoPuntosInput, 10) || 0));
            body.append('esta_disponible', form.querySelector('#producto-disponible').checked ? '1' : '0');
            body.append('action', editingId ? 'update_producto' : 'create_producto');
            if (editingId) body.append('id', editingId);

            try {
                const response = await fetch('../../../controller/ProductoAPIController.php', { method: 'POST', body });
                const result = await response.json();
                if (result.success) {
                    showToast(result.message || 'Operación exitosa.', 'success');
                    bootstrap.Modal.getInstance(document.getElementById('product-modal')).hide();
                    await fetchAndReloadAllData();
                } else { throw new Error(result.message); }
            } catch (error) { showToast(`Error al guardar: ${error.message}`, 'danger'); }
        });
    };

    // --- FUNCIÓN PRINCIPAL Y DE RENDERIZADO DE LA VISTA ---
    const render = async (mainContent) => {
        mainContent.innerHTML = '<div class="d-flex justify-content-center align-items-center p-5"><div class="spinner-border text-warning" role="status"><span class="visually-hidden">Cargando...</span></div></div>';
        try {
            const [productosRes, categoriasRes] = await Promise.all([
                fetch('../../../controller/ProductoAPIController.php?action=get_productos'),
                fetch('../../../controller/CategoriaAPIController.php?action=get_categorias')
            ]);
            if (!productosRes.ok) throw new Error(`Controlador de productos no encontrado (404)`);
            if (!categoriasRes.ok) throw new Error(`Controlador de categorías no encontrado (404)`);
            const [productosResult, categoriasResult] = await Promise.all([productosRes.json(), categoriasRes.json()]);
            if (!productosResult.success || !categoriasResult.success) throw new Error('No se pudo cargar la vista.');
            productos = productosResult.data;
            categorias = categoriasResult.data;
        } catch (error) { mainContent.innerHTML = `<p class="alert alert-danger text-center mt-5">${error.message}</p>`; return; }

        const categoriaOptions = categorias.map(c => `<option value="${c.categoria_id}">${escapeHTML(c.nombre_categoria)}</option>`).join('');
        const viewHTML = `
            <div class="row mb-4 align-items-center"><div class="col-md-5"><input type="search" id="search-input" class="form-control" placeholder="Buscar por nombre..."></div><div class="col-md-4"><select id="category-filter" class="form-select"><option value="">Todas las categorías</option>${categoriaOptions}</select></div><div class="col-md-3 text-end"><button class="btn btn-primary" id="btn-new-producto"><i class="bi bi-plus-circle-fill"></i> Añadir Producto</button></div></div>
            <ul class="nav nav-pills mb-3" id="product-status-filter"><li class="nav-item"><button class="nav-link active" data-status="1">Disponibles</button></li><li class="nav-item"><button class="nav-link" data-status="0">No Disponibles</button></li></ul>
            <div class="tab-content">
                <div class="tab-pane fade show active" id="active-panel" style="display: block;"><div id="productos-container" class="row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-4 g-4"></div></div>
                <div class="tab-pane fade show active" id="inactive-panel" style="display: none;"><div id="productos-container-inactive" class="row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-4 g-4"></div></div>
            </div>
            <div class="modal fade" id="product-modal" tabindex="-1"><div class="modal-dialog"><div class="modal-content"><div class="modal-header"><h5 class="modal-title" id="modal-title"></h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body"><form id="product-form" novalidate><input type="hidden" id="producto-id"><div class="mb-3"><label>Nombre</label><input type="text" id="producto-nombre" class="form-control" required></div><div class="mb-3"><label>Descripción</label><textarea id="producto-descripcion" class="form-control" rows="3"></textarea></div><div class="row"><div class="col-md-6 mb-3"><label>Precio (S/)</label><input type="number" id="producto-precio" class="form-control" step="0.10" required></div><div class="col-md-6 mb-3"><label>Categoría</label><select id="producto-categoria" class="form-select" required><option value="">Seleccionar...</option>${categoriaOptions}</select></div></div><div class="row"><div class="col-md-6 mb-3"><label>Ruta Imagen</label><input type="text" id="producto-imagen" class="form-control"></div><div class="col-md-6 mb-3"><label>Puntos (opcional)</label><input type="number" id="producto-puntos" class="form-control" min="0"></div></div><div class="form-check form-switch mb-3"><input class="form-check-input" type="checkbox" id="producto-disponible" checked><label class="form-check-label">Disponible</label></div><button type="submit" class="btn btn-success w-100">Guardar</button></form></div></div></div></div>`;
        mainContent.innerHTML = viewHTML;

        // Renderizamos y luego asignamos los listeners UNA SOLA VEZ
        renderProductos();
        attachEventListeners(mainContent);
    };

    window.AppViews = window.AppViews || {};
    window.AppViews.productos = { render };
    
})(window);