document.addEventListener('DOMContentLoaded', () => {
    let menuData = [];
    const menuContainer = document.getElementById('menu-container');
    const searchInput = document.getElementById('search-input');
    const productModal = new bootstrap.Modal(document.getElementById('productDetailModal'));

    const renderMenu = (filter = '') => {
        menuContainer.innerHTML = '';
        const searchTerm = filter.toLowerCase();

        menuData.forEach(categoria => {
            const filteredProducts = categoria.productos.filter(p =>
                p.esta_disponible === 1 &&
                p.nombre_producto.toLowerCase().includes(searchTerm)
            );

            if (filteredProducts.length > 0) {
                const categoriaTitulo = document.createElement('h2');
                categoriaTitulo.className = 'categoria-titulo';
                categoriaTitulo.textContent = categoria.nombre_categoria;
                menuContainer.appendChild(categoriaTitulo);

                const productGrid = document.createElement('div');
                productGrid.className = 'row';

                filteredProducts.forEach(producto => {
                    const col = document.createElement('div');

                    // *** ¡AQUÍ ESTÁ LA CLAVE DEL SISTEMA! ***
                    // Asignamos NUESTRA PROPIA clase, dándole el control total al CSS.
                    col.className = 'product-column';

                    col.innerHTML = `
                        <div class="card h-100 product-card" data-id="${producto.producto_id}" role="button" tabindex="0">
                            <div class="card-body">
                                <h5 class="card-title">${producto.nombre_producto}</h5>
                                <p class="card-text">${producto.descripcion || ''}</p>
                                <p class="card-price">S/ ${parseFloat(producto.precio).toFixed(2)}</p>
                            </div>
                        </div>
                    `;
                    productGrid.appendChild(col);
                });
                menuContainer.appendChild(productGrid);
            }
        });

        if (menuContainer.innerHTML === '' && searchTerm) {
            menuContainer.innerHTML = `<p class="text-center text-white-50 fs-4 mt-5">No se encontraron productos para "${searchTerm}".</p>`;
        } else if (menuContainer.innerHTML === '') {
            menuContainer.innerHTML = '<p class="text-center text-white-50 fs-4 mt-5">No hay productos disponibles.</p>';
        }
    };

    // El resto del JS para el modal, la carga de datos y los eventos es correcto y no necesita cambios.
    // ... (El código de showModal, el fetch, y los event listeners que ya tienes)
    const showModal = (productId) => {
        for (const categoria of menuData) {
            const product = categoria.productos.find(p => p.producto_id == productId);
            if (product) {
                let imageUrl;
                if (product.url_imagen && product.url_imagen.startsWith('http')) {
                    imageUrl = product.url_imagen;
                } else if (product.url_imagen) {
                    imageUrl = `../assets/images/${product.url_imagen}`;
                } else {
                    imageUrl = '../assets/images/default.jpg';
                }
                document.getElementById('productModalLabel').textContent = product.nombre_producto || 'Detalles del Producto';
                const modalImage = document.getElementById('modal-product-image');
                modalImage.src = imageUrl;
                modalImage.onerror = () => { modalImage.onerror = null; modalImage.src = '../assets/images/default.jpg'; };
                document.getElementById('modal-product-description').textContent = product.descripcion || 'Este producto no tiene una descripción detallada.';
                document.getElementById('modal-product-price').textContent = `S/ ${parseFloat(product.precio || 0).toFixed(2)}`;
                productModal.show();
                break;
            }
        }
    };
    menuContainer.addEventListener('click', (e) => { const card = e.target.closest('.product-card'); if (card) { showModal(card.getAttribute('data-id')); } });
    (async () => {
        menuContainer.innerHTML = '<div class="text-center mt-5"><div class="spinner-border text-light" role="status"><span class="visually-hidden">Cargando...</span></div></div>';
        try {
            const response = await fetch('../../controller/MenuAPIController.php?action=listarPublico');
            const result = await response.json();
            if (result.success) { menuData = result.data; renderMenu(); } else { menuContainer.innerHTML = `<p class="text-center text-danger fs-4 mt-5">${result.message || 'Error al cargar el menú.'}</p>`; }
        } catch (error) { menuContainer.innerHTML = '<p class="text-center text-danger fs-4 mt-5">No se pudo conectar con el servidor.</p>'; console.error('Error fetching menu:', error); }
    })();
    searchInput.addEventListener('input', (e) => renderMenu(e.target.value));
});