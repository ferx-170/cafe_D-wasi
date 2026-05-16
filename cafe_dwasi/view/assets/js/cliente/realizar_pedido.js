/**
 * ===================================================================
 * realizar_pedido.js
 * -------------------------------------------------------------------
 * Módulo de vista para que el cliente realice su propio pedido.
 * Incluye la funcionalidad completa para canjear puntos de lealtad,
 * filtros por categoría y mejoras visuales en el carrito.
 * ===================================================================
 */

(function(window) {
    // --- ESTADO GLOBAL DEL MÓDULO ---
    let allProducts = [];
    let allCategories = []; // Añadido para los filtros
    let cart = [];
    let clientePuntos = 0;
    let tasaCanje = 0.1;

    // --- FUNCIÓN PRINCIPAL DE RENDERIZADO ---
    const render = async (mainContent) => {
        const clienteId = sessionStorage.getItem('userId');
        try {
            const response = await fetch(`../../../controller/ClienteAPIController.php?action=get_cliente_by_id&id=${clienteId}`);
            const result = await response.json();
            if (result.success) {
                clientePuntos = parseInt(result.data.puntos, 10) || 0;
            }
        } catch (e) { console.error("No se pudieron cargar los puntos del cliente"); }

        const viewStyles = `
            .menu-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 1rem; max-height: 65vh; overflow-y: auto; padding-right: 10px; }
            .product-card-small { cursor: pointer; transition: all 0.2s ease; border: 1px solid var(--bs-border-color); }
            .product-card-small:hover { transform: translateY(-5px); box-shadow: 0 4px 15px rgba(255, 193, 7, 0.2); border-color: var(--bs-warning); }
            .product-card-small img { height: 100px; object-fit: cover; }
            .product-card-small .card-body { padding: 0.75rem; }
            .product-card-small .card-title { font-size: 0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            #cart-icon { transition: transform 0.3s ease; }
            #cart-icon.animate { transform: scale(1.3) rotate(10deg); color: var(--bs-warning); }
            .descuento-activo { color: var(--bs-yellow) !important; font-weight: bold; }
            .category-filter-btn { margin: 0 4px 8px; }
        `;
        
        const viewHTML = `
            <style>${viewStyles}</style>
            <div class="row g-4">
                <div class="col-lg-7">
                    <div class="card h-100">
                        <div class="card-header"><h5 class="mb-0"><i class="bi bi-cup-hot-fill me-2"></i>Nuestro Menú</h5></div>
                        <div class="card-body">
                            <input type="text" id="search-product-cliente" class="form-control mb-3" placeholder="Buscar un producto...">
                            <div id="category-filters-cliente" class="mb-3"></div>
                            <div id="menu-container-cliente" class="menu-grid"><div class="w-100 text-center p-5"><div class="spinner-border text-warning"></div></div></div>
                        </div>
                    </div>
                </div>
                <div class="col-lg-5">
                    <div class="card h-100 sticky-top" style="top: 20px;"><div class="card-header"><h5 class="mb-0"><i class="bi bi-cart-check-fill me-2" id="cart-icon"></i>Mi Pedido</h5></div><div class="card-body d-flex flex-column"><div id="cart-items-cliente" class="flex-grow-1" style="overflow-y: auto; max-height: 35vh;"><p class="text-white-50 text-center mt-4">Tu carrito está vacío.</p></div><div class="mt-auto pt-2">
                        <div class="d-flex justify-content-between align-items-center fs-5"><span>Subtotal:</span><strong id="cart-subtotal-cliente">S/ 0.00</strong></div>
                        <div class="d-flex justify-content-between align-items-center fs-5" id="descuento-container"><span>Descuento por Puntos:</span><strong id="cart-descuento-cliente">- S/ 0.00</strong></div>
                        <hr class="my-2"><div class="d-flex justify-content-between align-items-center fs-4"><strong>Total:</strong><strong id="cart-total-cliente">S/ 0.00</strong></div>
                        <form id="client-order-form" class="mt-3">
                            <div class="mb-2"><label for="client-mesa-numero" class="form-label">Mi número de Mesa</label><input type="number" id="client-mesa-numero" class="form-control" placeholder="Ingresa el número de tu mesa" required></div>
                            <div class="mb-2"><label for="client-puntos-canje" class="form-label">Usar Puntos (Tienes: <strong id="puntos-disponibles">${clientePuntos}</strong>)</label><div class="input-group"><input type="number" id="client-puntos-canje" class="form-control" placeholder="0" min="0" max="${clientePuntos}" ${clientePuntos > 0 ? '' : 'disabled'}><button class="btn btn-outline-secondary" type="button" id="max-puntos-btn" ${clientePuntos > 0 ? '' : 'disabled'}>MAX</button></div></div>
                            <div class="mb-2"><label for="client-order-notes" class="form-label">Notas</label><textarea id="client-order-notes" class="form-control" rows="2"></textarea></div>
                            <button type="submit" class="btn btn-success w-100 btn-lg mt-3"><i class="bi bi-send-fill me-2"></i>Realizar Pedido</button>
                        </form>
                    </div></div></div>
                </div>
            </div>`;
        mainContent.innerHTML = viewHTML;
        await loadProducts();
        attachEventListeners();
    };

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
            document.getElementById('menu-container-cliente').innerHTML = `<p class="text-danger text-center p-3">${error.message}</p>`;
        }
    };

    const renderCategoryFilters = () => {
        const filtersContainer = document.getElementById('category-filters-cliente');
        let filtersHTML = `<button class="btn btn-sm btn-warning category-filter-btn active" data-category="all">Todos</button>`;
        allCategories.forEach(cat => {
            filtersHTML += `<button class="btn btn-sm btn-outline-warning category-filter-btn" data-category="${cat}">${cat}</button>`;
        });
        filtersContainer.innerHTML = filtersHTML;
    };

    const renderMenu = () => {
        const menuContainer = document.getElementById('menu-container-cliente');
        const searchTerm = document.getElementById('search-product-cliente').value.toLowerCase();
        const activeCategory = document.querySelector('#category-filters-cliente .active')?.dataset.category || 'all';
        const filteredProducts = allProducts.filter(p => {
            const matchesSearch = p.nombre_producto.toLowerCase().includes(searchTerm);
            const matchesCategory = activeCategory === 'all' || p.nombre_categoria === activeCategory;
            return matchesSearch && matchesCategory;
        });
        menuContainer.innerHTML = '';
        if (filteredProducts.length === 0) {
            menuContainer.innerHTML = '<p class="text-white-50 text-center">No se encontraron productos.</p>';
            return;
        }
        filteredProducts.forEach(product => {
            let imageUrl = '', rutaDesdeBD = product.url_imagen || '', placeholderUrl = `../../../views/assets/imagenes/placeholder.png`;
            if (rutaDesdeBD.startsWith('http://') || rutaDesdeBD.startsWith('https://')) imageUrl = rutaDesdeBD;
            else imageUrl = `../../../views/assets/imagenes/${rutaDesdeBD.replace('images/', '')}`;
            menuContainer.insertAdjacentHTML('beforeend', `<div class="card product-card-small bg-dark" data-product-id="${product.producto_id}"><img src="${imageUrl}" class="card-img-top" alt="${product.nombre_producto}" onerror="this.onerror=null;this.src='${placeholderUrl}';"><div class="card-body"><h6 class="card-title mb-1">${product.nombre_producto}</h6><p class="card-text fw-bold text-warning">S/ ${parseFloat(product.precio).toFixed(2)}</p></div></div>`);
        });
    };

    const addToCart = (productId, clickedCard) => {
        const productToAdd = allProducts.find(p => p.producto_id == productId);
        if (!productToAdd) return;
        flyToCartAnimation(clickedCard);
        const existingCartItem = cart.find(item => item.id == productId);
        if (existingCartItem) existingCartItem.cantidad++;
        else cart.push({ id: productToAdd.producto_id, nombre: productToAdd.nombre_producto, precio: parseFloat(productToAdd.precio), cantidad: 1 });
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
        if (cartItem.cantidad <= 0) cart = cart.filter(item => item.id != productId);
        renderCart();
    };

    const renderCart = () => {
        const cartItemsContainer = document.getElementById('cart-items-cliente');
        const subtotalEl = document.getElementById('cart-subtotal-cliente');
        const descuentoEl = document.getElementById('cart-descuento-cliente');
        const totalEl = document.getElementById('cart-total-cliente');
        const puntosInput = document.getElementById('client-puntos-canje');
        const descuentoContainer = document.getElementById('descuento-container');
        cartItemsContainer.innerHTML = '';
        let subtotal = cart.reduce((sum, item) => sum + (item.precio * item.cantidad), 0);
        let puntosUsados = parseInt(puntosInput.value, 10) || 0;
        const maxPuntosPorCosto = Math.floor(subtotal / tasaCanje);
        const puntosMax = Math.min(clientePuntos, maxPuntosPorCosto);
        puntosInput.max = puntosMax;
        if (puntosUsados > puntosMax) { puntosUsados = puntosMax; puntosInput.value = puntosUsados; }
        let descuento = puntosUsados * tasaCanje;
        let total = subtotal - descuento;
        subtotalEl.textContent = `S/ ${subtotal.toFixed(2)}`;
        descuentoEl.textContent = `- S/ ${descuento.toFixed(2)}`;
        totalEl.textContent = `S/ ${total.toFixed(2)}`;
        if (descuento > 0) descuentoContainer.classList.add('descuento-activo');
        else descuentoContainer.classList.remove('descuento-activo');
        if (cart.length === 0) {
            cartItemsContainer.innerHTML = '<p class="text-white-50 text-center mt-4">Tu carrito está vacío.</p>';
        } else {
            cart.forEach(item => {
                cartItemsContainer.insertAdjacentHTML('beforeend', `<div class="cart-item d-flex justify-content-between align-items-center mb-2"><div><span class="fw-bold">${item.nombre}</span><br><small class="text-white-50">S/ ${item.precio.toFixed(2)} x ${item.cantidad}</small></div><div class="d-flex align-items-center"><button class="btn btn-sm btn-outline-secondary btn-quantity-minus" data-product-id="${item.id}">-</button><button class="btn btn-sm btn-outline-secondary btn-quantity-plus ms-2" data-product-id="${item.id}">+</button></div></div>`);
            });
        }
    };
    
    const attachEventListeners = () => {
        const menuContainer = document.getElementById('menu-container-cliente');
        const cartItemsContainer = document.getElementById('cart-items-cliente');
        const searchInput = document.getElementById('search-product-cliente');
        const orderForm = document.getElementById('client-order-form');
        const puntosInput = document.getElementById('client-puntos-canje');
        const maxPuntosBtn = document.getElementById('max-puntos-btn');
        const categoryFilters = document.getElementById('category-filters-cliente');

        menuContainer.addEventListener('click', (e) => { const card = e.target.closest('.product-card-small'); if (card) addToCart(card.dataset.productId, card); });
        cartItemsContainer.addEventListener('click', (e) => { const productId = e.target.dataset.productId; if (e.target.classList.contains('btn-quantity-plus')) updateCartItemQuantity(productId, 1); if (e.target.classList.contains('btn-quantity-minus')) updateCartItemQuantity(productId, -1); });
        searchInput.addEventListener('input', renderMenu);
        puntosInput.addEventListener('input', renderCart);
        maxPuntosBtn.addEventListener('click', () => { puntosInput.value = puntosInput.max; renderCart(); });
        
        categoryFilters.addEventListener('click', (e) => {
            if (e.target.classList.contains('category-filter-btn')) {
                categoryFilters.querySelector('.active').classList.remove('active');
                e.target.classList.add('active');
                renderMenu();
            }
        });

        orderForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const clienteId = sessionStorage.getItem('userId');
            if (!clienteId) { showToast('Error de sesión.', 'danger'); return; }
            if (cart.length === 0) { showToast('Tu carrito está vacío.', 'danger'); return; }
            const mesaId = document.getElementById('client-mesa-numero').value;
            if (!mesaId) { showToast('Por favor, ingresa tu número de mesa.', 'danger'); return; }
            const submitButton = orderForm.querySelector('button[type="submit"]');
            submitButton.disabled = true;
            submitButton.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Enviando...';
            const puntosACanjear = parseInt(puntosInput.value, 10) || 0;
            const body = new FormData();
            body.append('action', 'clien_create_pedido'); body.append('cliente_id', clienteId); body.append('mesa_id', mesaId); body.append('notas', document.getElementById('client-order-notes').value); body.append('productos', JSON.stringify(cart)); body.append('puntos_canje', puntosACanjear);
            try {
                const response = await fetch('../../../controller/PedidoClienteAPIController.php', { method: 'POST', body: body });
                const result = await response.json();
                if (result.success) {
                    showToast(result.message || '¡Pedido realizado con éxito!', 'success');
                    cart = []; orderForm.reset(); renderCart();
                    const historialLink = document.querySelector('.sidebar-nav a[data-view="historial_pedidos"]');
                    if (historialLink) historialLink.click();
                } else { throw new Error(result.message || 'Error desconocido.'); }
            } catch (error) {
                showToast(`Error: ${error.message}`, 'danger');
            } finally {
                submitButton.disabled = false;
                submitButton.innerHTML = '<i class="bi bi-send-fill me-2"></i>Realizar Mi Pedido';
            }
        });
    };

    window.AppViews = window.AppViews || {};
    window.AppViews.realizar_pedido = { render };
})(window);