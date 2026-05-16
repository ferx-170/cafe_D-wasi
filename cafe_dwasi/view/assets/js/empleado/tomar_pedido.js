/**
 * ===================================================================
 * tomar_pedido.js
 * -------------------------------------------------------------------
 * Módulo de vista para la interfaz de "Tomar Pedido".
 * - Carga y muestra el menú de productos.
 * - Incluye filtros dinámicos por categoría.
 * - Gestiona un carrito de compras y envía el pedido.
 * - Incluye animación al añadir al carrito.
 * ===================================================================
 */

(function(window) {
    // --- ESTADO GLOBAL ---
    let allProducts = [];
    let allCategories = [];
    let cart = [];

    // --- FUNCIÓN PRINCIPAL DE RENDERIZADO ---
    const render = async (mainContent) => {
        const viewStyles = `
            .menu-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 1rem; max-height: 65vh; overflow-y: auto; padding-right: 10px; }
            .product-card-small { cursor: pointer; transition: all 0.2s ease; border: 1px solid var(--bs-border-color); }
            .product-card-small:hover { transform: translateY(-5px); box-shadow: 0 4px 15px rgba(255, 193, 7, 0.2); border-color: var(--bs-warning); }
            .product-card-small.added { animation: pulse 0.5s; }
            .product-card-small img { height: 100px; object-fit: cover; }
            .product-card-small .card-body { padding: 0.75rem; }
            .product-card-small .card-title { font-size: 0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            #cart-icon { transition: transform 0.3s ease; }
            #cart-icon.animate { transform: scale(1.3) rotate(10deg); color: var(--bs-warning); }
            .category-filter-btn { margin: 0 4px 8px; }
            @keyframes pulse { 0% { transform: scale(1); } 50% { transform: scale(1.05); } 100% { transform: scale(1); } }
        `;
        
        const viewHTML = `
            <style>${viewStyles}</style>
            <div class="row g-4">
                <div class="col-lg-7">
                    <div class="card h-100">
                        <div class="card-header"><h5 class="mb-0"><i class="bi bi-journal-richtext me-2"></i>Menú</h5></div>
                        <div class="card-body">
                            <input type="text" id="search-product" class="form-control mb-3" placeholder="Buscar producto por nombre...">
                            <!-- Contenedor para los botones de filtro de categoría -->
                            <div id="category-filters" class="mb-3"></div>
                            <div id="menu-container" class="menu-grid"><div class="w-100 text-center p-5"><div class="spinner-border text-warning"></div></div></div>
                        </div>
                    </div>
                </div>
                <div class="col-lg-5">
                    <div class="card h-100 sticky-top" style="top: 20px;">
                        <div class="card-header"><h5 class="mb-0"><i class="bi bi-cart-fill me-2" id="cart-icon"></i>Carrito</h5></div>
                        <div class="card-body d-flex flex-column"><div id="cart-items" class="flex-grow-1" style="overflow-y: auto; max-height: 45vh;"><p class="text-white-50 text-center mt-4">Añade productos desde el menú.</p></div>
                        <div class="mt-auto pt-3"><hr class="my-2"><div class="d-flex justify-content-between align-items-center fs-4"><strong>Total:</strong><strong id="cart-total">S/ 0.00</strong></div><form id="order-form" class="mt-3"><input type="number" id="mesa-numero" class="form-control mb-2" placeholder="N° de Mesa" required><textarea id="order-notes" class="form-control" rows="2" placeholder="Notas del pedido (opcional)"></textarea><button type="submit" class="btn btn-success w-100 btn-lg mt-3"><i class="bi bi-check-circle-fill me-2"></i>Crear Pedido</button></form></div></div>
                    </div>
                </div>
            </div>`;
        mainContent.innerHTML = viewHTML;

        await loadProducts();
        attachEventListeners();
    };

    // --- LÓGICA DE PRODUCTOS Y CATEGORÍAS ---
    const loadProducts = async () => {
        try {
            const response = await fetch('../../../controller/PedidoAPIController.php?action=get_menu_products');
            if (!response.ok) throw new Error('No se pudo cargar el menú.');
            const result = await response.json();
            if (result.success && Array.isArray(result.data)) {
                allProducts = result.data;
                allCategories = [...new Set(allProducts.map(p => p.nombre_categoria))].sort();
                renderCategoryFilters();
                renderMenu();
            } else { throw new Error(result.message || 'La API no devolvió un menú válido.'); }
        } catch (error) {
            document.getElementById('menu-container').innerHTML = `<p class="text-danger text-center p-3">${error.message}</p>`;
        }
    };

    const renderCategoryFilters = () => {
        const filtersContainer = document.getElementById('category-filters');
        let filtersHTML = `<button class="btn btn-sm btn-warning category-filter-btn active" data-category="all">Todos</button>`;
        allCategories.forEach(cat => {
            filtersHTML += `<button class="btn btn-sm btn-outline-warning category-filter-btn" data-category="${cat}">${cat}</button>`;
        });
        filtersContainer.innerHTML = filtersHTML;
    };

    const renderMenu = () => {
        const menuContainer = document.getElementById('menu-container');
        const searchTerm = document.getElementById('search-product').value.toLowerCase();
        const activeCategory = document.querySelector('.category-filter-btn.active')?.dataset.category || 'all';

        const filteredProducts = allProducts.filter(p => {
            const matchesSearch = p.nombre_producto.toLowerCase().includes(searchTerm);
            const matchesCategory = activeCategory === 'all' || p.nombre_categoria === activeCategory;
            return matchesSearch && matchesCategory;
        });

        menuContainer.innerHTML = '';
        if (filteredProducts.length === 0) {
            menuContainer.innerHTML = '<p class="text-white-50 text-center">No se encontraron productos con los filtros seleccionados.</p>';
            return;
        }

        filteredProducts.forEach(product => {
            let imageUrl = '';
            const rutaDesdeBD = product.url_imagen || '';
            const placeholderUrl = `../../../views/assets/imagenes/placeholder.png`;
            if (rutaDesdeBD.startsWith('http://') || rutaDesdeBD.startsWith('https://')) {
                imageUrl = rutaDesdeBD;
            } else {
                const nombreArchivo = rutaDesdeBD.replace('images/', '');
                imageUrl = `../../../views/assets/imagenes/${nombreArchivo}`;
            }
            const productCardHTML = `
                <div class="card product-card-small bg-dark" data-product-id="${product.producto_id}">
                    <img src="${imageUrl}" class="card-img-top" alt="${product.nombre_producto}" onerror="this.onerror=null;this.src='${placeholderUrl}';">
                    <div class="card-body">
                        <h6 class="card-title mb-1">${product.nombre_producto}</h6>
                        <p class="card-text fw-bold text-warning">S/ ${parseFloat(product.precio).toFixed(2)}</p>
                    </div>
                </div>`;
            menuContainer.insertAdjacentHTML('beforeend', productCardHTML);
        });
    };

    // --- LÓGICA DEL CARRITO CON ANIMACIÓN ---
    const addToCart = (productId, clickedCard) => {
        const productToAdd = allProducts.find(p => p.producto_id == productId);
        if (!productToAdd) return;
        flyToCartAnimation(clickedCard);
        const existingCartItem = cart.find(item => item.id == productId);
        if (existingCartItem) {
            existingCartItem.cantidad++;
        } else {
            cart.push({ id: productToAdd.producto_id, nombre: productToAdd.nombre_producto, precio: parseFloat(productToAdd.precio), cantidad: 1 });
        }
        setTimeout(renderCart, 200);
    };
    
    const flyToCartAnimation = (startElement) => {
        const flyingProduct = startElement.cloneNode(true);
        const startRect = startElement.getBoundingClientRect();
        const cartIcon = document.getElementById('cart-icon');
        const endRect = cartIcon.getBoundingClientRect();
        flyingProduct.className = 'flying-product';
        document.body.appendChild(flyingProduct);
        flyingProduct.style.left = `${startRect.left}px`;
        flyingProduct.style.top = `${startRect.top}px`;
        flyingProduct.style.width = `${startRect.width}px`;
        flyingProduct.style.height = `${startRect.height}px`;
        flyingProduct.offsetHeight; 
        flyingProduct.style.left = `${endRect.left + (endRect.width / 2)}px`;
        flyingProduct.style.top = `${endRect.top + (endRect.height / 2)}px`;
        flyingProduct.style.width = '20px';
        flyingProduct.style.height = '20px';
        flyingProduct.style.opacity = '0';
        cartIcon.classList.add('animate');
        setTimeout(() => { flyingProduct.remove(); cartIcon.classList.remove('animate'); }, 600);
    };

    const updateCartItemQuantity = (productId, change) => {
        const cartItem = cart.find(item => item.id == productId);
        if (!cartItem) return;
        cartItem.cantidad += change;
        if (cartItem.cantidad <= 0) {
            cart = cart.filter(item => item.id != productId);
        }
        renderCart();
    };

    const renderCart = () => {
        const cartItemsContainer = document.getElementById('cart-items');
        const cartTotalEl = document.getElementById('cart-total');
        cartItemsContainer.innerHTML = '';
        let total = 0;
        if (cart.length === 0) {
            cartItemsContainer.innerHTML = '<p class="text-white-50 text-center mt-4">Añade productos desde el menú.</p>';
            cartTotalEl.textContent = 'S/ 0.00';
            return;
        }
        cart.forEach(item => {
            total += item.precio * item.cantidad;
            const itemHTML = `
                <div class="cart-item d-flex justify-content-between align-items-center mb-2">
                    <div><span class="fw-bold">${item.nombre}</span><br><small class="text-white-50">S/ ${item.precio.toFixed(2)} x ${item.cantidad}</small></div>
                    <div class="d-flex align-items-center"><button class="btn btn-sm btn-outline-secondary btn-quantity-minus" data-product-id="${item.id}">-</button><button class="btn btn-sm btn-outline-secondary btn-quantity-plus ms-2" data-product-id="${item.id}">+</button></div>
                </div>`;
            cartItemsContainer.insertAdjacentHTML('beforeend', itemHTML);
        });
        cartTotalEl.textContent = `S/ ${total.toFixed(2)}`;
    };
    
    // --- LÓGICA DE EVENTOS ---
    const attachEventListeners = () => {
        const menuContainer = document.getElementById('menu-container');
        const cartItemsContainer = document.getElementById('cart-items');
        const searchInput = document.getElementById('search-product');
        const orderForm = document.getElementById('order-form');
        const categoryFilters = document.getElementById('category-filters');

        searchInput.addEventListener('input', renderMenu);

        categoryFilters.addEventListener('click', (e) => {
            if (e.target.classList.contains('category-filter-btn')) {
                categoryFilters.querySelector('.active').classList.remove('active');
                e.target.classList.add('active');
                renderMenu();
            }
        });
        
        menuContainer.addEventListener('click', (e) => {
            const card = e.target.closest('.product-card-small');
            if (card) addToCart(card.dataset.productId, card);
        });
        
        cartItemsContainer.addEventListener('click', (e) => {
            const productId = e.target.dataset.productId;
            if (e.target.classList.contains('btn-quantity-plus')) updateCartItemQuantity(productId, 1);
            if (e.target.classList.contains('btn-quantity-minus')) updateCartItemQuantity(productId, -1);
        });

        orderForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (cart.length === 0) { showToast('El carrito está vacío.', 'danger'); return; }
            const submitButton = orderForm.querySelector('button[type="submit"]');
            submitButton.disabled = true;
            submitButton.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Creando...';
            const body = new URLSearchParams();
            body.append('action', 'emple_create_pedido');
            body.append('mesa_id', document.getElementById('mesa-numero').value);
            body.append('notas', document.getElementById('order-notes').value);
            body.append('productos', JSON.stringify(cart));
            try {
                const response = await fetch('../../../controller/PedidoAPIController.php', { method: 'POST', body: body });
                const result = await response.json();
                if (result.success) {
                    showToast(result.message || 'Pedido creado con éxito.', 'success');
                    cart = [];
                    renderCart();
                    orderForm.reset();
                    const gestionPedidosLink = document.querySelector('.sidebar-nav a[data-view="gestion_pedidos"]');
                    if (gestionPedidosLink) gestionPedidosLink.click();
                } else { throw new Error(result.message || 'Error desconocido al crear el pedido.'); }
            } catch (error) {
                showToast(`Error: ${error.message}`, 'danger');
            } finally {
                submitButton.disabled = false;
                submitButton.innerHTML = '<i class="bi bi-check-circle-fill me-2"></i>Crear Pedido';
            }
        });
    };

    // --- REGISTRO DEL MÓDULO ---
    window.AppViews = window.AppViews || {};
    window.AppViews.tomar_pedido = { render };
})(window);