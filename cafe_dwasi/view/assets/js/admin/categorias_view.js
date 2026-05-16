(function(window) {
    let categorias = [];
    let editingCategoriaId = null;

    const escapeHTML = (str) => {
        if (str === null || str === undefined) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    };

    const showConfirmModal = (title, message, onConfirm) => {
        const oldModal = document.getElementById('customConfirmModal');
        if (oldModal) oldModal.remove();
        const modalHTML = `<div class="modal fade" id="customConfirmModal" tabindex="-1"><div class="modal-dialog modal-dialog-centered"><div class="modal-content"><div class="modal-header"><h5 class="modal-title">${title}</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body">${message}</div><div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn btn-danger" id="confirm-action-btn">Confirmar</button></div></div></div></div>`;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        const confirmModal = new bootstrap.Modal(document.getElementById('customConfirmModal'));
        const confirmBtn = document.getElementById('confirm-action-btn');
        const cleanup = () => {
            const modalEl = document.getElementById('customConfirmModal');
            if (modalEl) {
                modalEl.removeEventListener('hidden.bs.modal', cleanup);
                modalEl.remove();
            }
        };
        document.getElementById('customConfirmModal').addEventListener('hidden.bs.modal', cleanup);
        confirmBtn.onclick = () => {
            onConfirm();
            confirmModal.hide();
        };
        confirmModal.show();
    };

    const showToast = (message, type = 'success') => {
        const toastHTML = `
            <div class="toast align-items-center text-white ${type === 'success' ? 'bg-success' : 'bg-danger'} border-0" role="alert" aria-live="assertive" aria-atomic="true">
                <div class="d-flex">
                    <div class="toast-body">${message}</div>
                    <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
                </div>
            </div>
        `;
        const toastContainer = document.querySelector('.toast-container') || document.createElement('div');
        if (!document.querySelector('.toast-container')) {
            toastContainer.className = 'toast-container position-fixed top-0 end-0 p-3';
            document.body.appendChild(toastContainer);
        }
        toastContainer.insertAdjacentHTML('beforeend', toastHTML);
        const toast = new bootstrap.Toast(toastContainer.lastElementChild);
        toast.show();
        setTimeout(() => toast.hide(), 3000);
    };

    const renderCategorias = () => {
        const container = document.getElementById('categorias-container');
        if (!container) return;
        container.innerHTML = `
            <table class="table table-striped table-hover">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Nombre</th>
                        <th>Descripción</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody>
                </tbody>
            </table>`;

        const tbody = container.querySelector('tbody');
        const categoriasFiltradas = categorias.filter(c => true); // Sin filtros por ahora

        if (categoriasFiltradas.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center text-white-50">No se encontraron categorías.</td></tr>';
            return;
        }

        categoriasFiltradas.forEach(c => {
            const rowHTML = `
                <tr>
                    <td>${escapeHTML(c.categoria_id)}</td>
                    <td>${escapeHTML(c.nombre_categoria)}</td>
                    <td>${escapeHTML(c.descripcion || 'Sin descripción')}</td>
                    <td>
                        <button class="btn btn-sm btn-warning btn-edit-categoria" data-id="${c.categoria_id}" title="Editar"><i class="bi bi-pencil-fill"></i></button>
                        <button class="btn btn-sm btn-danger btn-delete-categoria" data-id="${c.categoria_id}" title="Eliminar"><i class="bi bi-trash-fill"></i></button>
                    </td>
                </tr>`;
            tbody.insertAdjacentHTML('beforeend', rowHTML);
        });
    };

    const showCategoriaModal = (categoria = {}) => {
        editingCategoriaId = categoria.categoria_id || null;
        document.getElementById('categoria-modal-title').textContent = editingCategoriaId ? 'Editar Categoría' : 'Nueva Categoría';
        const form = document.getElementById('categoria-form');
        form.querySelector('#categoria-id').value = editingCategoriaId || '';
        form.querySelector('#categoria-nombre').value = categoria.nombre_categoria || '';
        form.querySelector('#categoria-descripcion').value = categoria.descripcion || '';
        new bootstrap.Modal(document.getElementById('categoria-modal')).show();
    };

    const render = async (mainContent) => {
        let fetchAndRender;
        try {
            const response = await fetch('../../../controller/CategoriaAPIController.php?action=get_categorias');
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            const result = await response.json();
            if (result.success) {
                categorias = result.data;
            } else {
                throw new Error(result.message || 'No se pudieron cargar las categorías');
            }
        } catch (error) {
            mainContent.innerHTML = `<p class="text-danger text-center mt-5"><strong>Error:</strong> ${error.message}</p>`;
            return;
        }

        const viewHTML = `
            <div class="row mb-4 align-items-center">
                <div class="col-md-3 text-end"><button class="btn btn-primary" id="btn-new-categoria"><i class="bi bi-plus-circle-fill"></i> Añadir Categoría</button></div>
            </div>
            <div id="categorias-container"></div>
            <div class="modal fade" id="categoria-modal" tabindex="-1">
                <div class="modal-dialog"><div class="modal-content"><div class="modal-header"><h5 class="modal-title" id="categoria-modal-title"></h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body"><form id="categoria-form">
                    <input type="hidden" id="categoria-id">
                    <div class="mb-3"><label for="categoria-nombre" class="form-label">Nombre de la Categoría</label><input type="text" id="categoria-nombre" class="form-control" required></div>
                    <div class="mb-3"><label for="categoria-descripcion" class="form-label">Descripción (opcional)</label><textarea id="categoria-descripcion" class="form-control" rows="3"></textarea></div>
                    <button type="submit" class="btn btn-success w-100">Guardar Categoría</button>
                </form></div></div></div>
            </div>`;
        mainContent.innerHTML = viewHTML;

        fetchAndRender = async () => {
            try {
                const response = await fetch('../../../controller/CategoriaAPIController.php?action=get_categorias');
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
                const result = await response.json();
                if (result.success) {
                    categorias = result.data;
                    renderCategorias();
                } else throw new Error(result.message || 'No se pudieron recargar las categorías');
            } catch (error) {
                showToast(error.message, 'danger');
                console.error('Fetch error:', error, await response?.text?.());
            }
        };

        renderCategorias();
        document.getElementById('btn-new-categoria').addEventListener('click', () => showCategoriaModal());
        document.getElementById('categoria-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const body = new URLSearchParams();
            body.append('nombre', form.querySelector('#categoria-nombre').value);
            body.append('descripcion', form.querySelector('#categoria-descripcion').value);
            body.append('action', editingCategoriaId ? 'update_categoria' : 'create_categoria');
            if (editingCategoriaId) body.append('id', editingCategoriaId);

            try {
                console.log('Sending categoria data:', body.toString());
                const response = await fetch('../../../controller/CategoriaAPIController.php', { method: 'POST', body });
                const result = await response.json();
                console.log('Response:', result);
                if (result.success) {
                    showToast(result.message || 'Operación exitosa.', 'success');
                    bootstrap.Modal.getInstance(document.getElementById('categoria-modal')).hide();
                    await fetchAndRender();
                } else {
                    throw new Error(result.message);
                }
            } catch (error) {
                showToast(`Error al guardar categoría: ${error.message}`, 'danger');
                console.error('Error details:', error);
            }
        });

        document.getElementById('categorias-container').addEventListener('click', (e) => {
            const editButton = e.target.closest('.btn-edit-categoria');
            if (editButton) {
                const id = editButton.dataset.id;
                const categoria = categorias.find(c => c.categoria_id == id);
                if (categoria) showCategoriaModal(categoria);
            }

            const deleteButton = e.target.closest('.btn-delete-categoria');
            if (deleteButton) {
                const id = deleteButton.dataset.id;
                const categoria = categorias.find(c => c.categoria_id == id);
                if (!categoria) return;
                showConfirmModal(
                    'Eliminar Categoría',
                    `¿Estás seguro de que quieres <strong>eliminar</strong> la categoría "${escapeHTML(categoria.nombre_categoria)}"?<br><br><strong class="text-danger">Advertencia:</strong> Esta acción no se permitirá si la categoría está en uso por productos.`,
                    async () => {
                        const body = new URLSearchParams({ action: 'delete_categoria', id: id });
                        try {
                            const response = await fetch('../../../controller/CategoriaAPIController.php', { method: 'POST', body });
                            const result = await response.json();
                            if (result.success) {
                                showToast(result.message, 'success');
                                await fetchAndRender();
                            } else throw new Error(result.message);
                        } catch (error) {
                            showToast(error.message, 'danger');
                        }
                    }
                );
            }
        });
    };

    window.AppViews = window.AppViews || {};
    window.AppViews.categorias = { render };
})(window);