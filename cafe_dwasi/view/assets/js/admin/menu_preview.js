/**
 * ===================================================================
 * menu_preview_view.js (Versión Final Autocontenida)
 * -------------------------------------------------------------------
 * Muestra una réplica exacta y funcional del menú público.
 * Contiene todo su propio HTML, CSS y JS para evitar conflictos.
 * ===================================================================
 */

(function(window) {
    let allProducts = [];
    let groupedMenuData = [];
    let productModalInstance = null;

    const renderMenu = (filter = '') => {
        const menuContainer = document.getElementById('menu-container-preview');
        const searchTerm = filter.toLowerCase();
        if (!menuContainer) return;
        
        menuContainer.innerHTML = '';

        groupedMenuData.forEach(categoria => {
            const filteredProducts = categoria.productos.filter(p => p.nombre_producto.toLowerCase().includes(searchTerm));
            if (filteredProducts.length > 0) {
                const categoriaTitulo = document.createElement('h2');
                // La clase ya existe en el CSS nuevo, no se necesita cambiar
                categoriaTitulo.className = 'categoria-titulo';
                categoriaTitulo.textContent = categoria.nombre_categoria;
                menuContainer.appendChild(categoriaTitulo);

                // --- CAMBIO CLAVE: Usar la estructura de .row en lugar de .product-grid ---
                const productRow = document.createElement('div');
                productRow.className = 'row'; // Usamos la clase 'row' del nuevo CSS

                filteredProducts.forEach(producto => {
                    // --- CAMBIO CLAVE: Generar la nueva estructura de tarjeta ---
                    const productColumn = document.createElement('div');
                    productColumn.className = 'product-column'; // Cada producto va en su columna

                    const card = document.createElement('div');
                    card.className = 'product-card'; // La tarjeta principal
                    card.dataset.id = producto.producto_id;
                    
                    // Se genera el HTML interno de la tarjeta para que coincida con el nuevo diseño
                    card.innerHTML = `
                        <div class="card-body">
                            <h5 class="card-title">${producto.nombre_producto}</h5>
                            <p class="card-text">${producto.descripcion || ''}</p>
                            <div class="card-price">S/ ${parseFloat(producto.precio).toFixed(2)}</div>
                        </div>
                    `;
                    
                    productColumn.appendChild(card);
                    productRow.appendChild(productColumn);
                });
                menuContainer.appendChild(productRow);
            }
        });
        if (menuContainer.innerHTML === '') {
            menuContainer.innerHTML = '<p class="text-center text-white-50 fs-4 mt-5">No se encontraron productos.</p>';
        }
    };

    const showModal = (productId) => {
        const product = allProducts.find(p => p.producto_id == productId);
        if (product) {
            let imageUrl = '', rutaDesdeBD = product.url_imagen || '', placeholderUrl = `../../../views/assets/imagenes/placeholder.png`;
            if (rutaDesdeBD.startsWith('http')) imageUrl = rutaDesdeBD;
            else imageUrl = `../../../views/assets/imagenes/${rutaDesdeBD.replace('images/', '')}`;
            
            document.getElementById('productModalLabelPreview').textContent = product.nombre_producto;
            document.getElementById('modal-product-image-preview').src = imageUrl;
            document.getElementById('modal-product-image-preview').onerror = function() { this.src = placeholderUrl; };
            document.getElementById('modal-product-description-preview').textContent = product.descripcion || 'Descripción no disponible.';
            document.getElementById('modal-product-price-preview').textContent = `S/ ${parseFloat(product.precio).toFixed(2)}`;
            productModalInstance.show();
        }
    };

    // --- PUNTO DE ENTRADA DEL MÓDULO ---
    const render = async (mainContent) => {
        // --- 1. SECCIÓN DE CSS (Incrustada) ---
        // --- CSS COMPLETAMENTE REEMPLAZADO POR EL DEL MENÚ PÚBLICO ---
        const viewStyles = `
            .menu-preview-wrapper {
                --cafe-bg: #1a1a1a;
                --cafe-card: #2c2c2c;
                --cafe-text: #e0e0e0;
                --cafe-accent: #D4A276;
                --cafe-border: #444;
                background-color: var(--cafe-bg);
                color: var(--cafe-text);
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                height: 100%;
                overflow-y: auto;
            }
            .menu-preview-wrapper .navbar-menu { background-color: rgba(18, 18, 18, 0.85); backdrop-filter: blur(10px); border-bottom: 1px solid var(--cafe-border); }
            .menu-preview-wrapper .search-container .form-control { background-color: var(--cafe-bg); border-color: var(--cafe-border); color: var(--cafe-text); }
            .menu-preview-wrapper .search-container .form-control:focus { background-color: var(--cafe-bg); border-color: var(--cafe-accent); box-shadow: 0 0 0 0.25rem rgba(212, 162, 118, 0.25); }
            .menu-preview-wrapper .categoria-titulo { color: var(--cafe-accent); border-bottom: 2px solid var(--cafe-border); padding-bottom: 0.5rem; margin-top: 3rem; margin-bottom: 2rem; font-size: clamp(1.4rem, 4vw, 2rem); font-weight: 300; letter-spacing: 2px; text-transform: uppercase; }
            .menu-preview-wrapper .product-card { background-color: var(--cafe-card); border: 1px solid var(--cafe-border); border-radius: 8px; cursor: pointer; position: relative; transition: transform 0.2s ease-out; display: flex; flex-direction: column; height: 100%; }
            .menu-preview-wrapper .product-card:hover { transform: translateY(-6px); }
            .menu-preview-wrapper .product-card .card-body { padding: 0.8rem; display: flex; flex-direction: column; flex-grow: 1; }
            .menu-preview-wrapper .product-card .card-title { font-weight: 500; flex-grow: 1; color: var(--cafe-text); }
            .menu-preview-wrapper .product-card .card-text { color: #a0a0a0; line-height: 1.3; font-size: 0.9rem; }
            .menu-preview-wrapper .product-card .card-price { color: var(--cafe-accent); font-weight: 600; text-align: right; margin-top: 0.5rem; }
            .menu-preview-wrapper .modal-content-preview .modal-content { background-color: var(--cafe-card); border: 1px solid var(--cafe-border); color: var(--cafe-text); }
            .menu-preview-wrapper .modal-content-preview .modal-image { width: 100%; height: 250px; object-fit: cover; border-radius: 0.375rem; }
            .menu-preview-wrapper .modal-content-preview #modal-product-price-preview { font-size: 1.75rem; font-weight: bold; color: var(--cafe-accent); }
            .menu-preview-wrapper .modal-content-preview .btn-close { filter: invert(1) grayscale(100%) brightness(200%); }
            .menu-preview-wrapper .row { display: flex; flex-wrap: wrap; margin: 0 -8px; }
            .menu-preview-wrapper .product-column { padding: 0 8px; margin-bottom: 16px; width: 50%; }
            @media (min-width: 576px) { .menu-preview-wrapper .product-column { width: 33.3333%; } }
            @media (min-width: 992px) { .menu-preview-wrapper .product-column { width: 25%; } }
        `;

        // --- 2. SECCIÓN DE HTML (Incrustada) ---
        // Se mantiene la misma estructura base para el contenedor y el modal.
        const viewHTML = `
            <style>${viewStyles}</style>
            <div class="menu-preview-wrapper p-3">
                <nav class="navbar navbar-menu mb-4">
                    <div class="container-fluid d-flex justify-content-end">
                        <div class="search-container position-relative">
                            <input class="form-control" type="search" id="search-input-preview" placeholder="Buscar producto...">
                        </div>
                    </div>
                </nav>
                <main class="container-fluid">
                    <div id="menu-container-preview"></div>
                </main>
            </div>
            <div class="modal fade modal-content-preview" id="productDetailModalPreview" tabindex="-1">
                 <div class="modal-dialog modal-dialog-centered modal-lg"><div class="modal-content"><div class="modal-body p-0"><div class="row g-0"><div class="col-md-5"><img id="modal-product-image-preview" class="w-100 h-100 object-fit-cover modal-image"></div><div class="col-md-7 d-flex flex-column p-4 p-lg-5"><div class="d-flex justify-content-between align-items-start"><h1 class="modal-title fs-4 me-3" id="productModalLabelPreview"></h1><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><p id="modal-product-description-preview" class="text-white-50 my-3 flex-grow-1"></p><div class="text-end"><span id="modal-product-price-preview" class="fs-2 fw-bold"></span></div></div></div></div></div></div>
            </div>
        `;
        mainContent.innerHTML = viewHTML;

        // --- 3. LÓGICA DE EJECUCIÓN ---
        productModalInstance = new bootstrap.Modal(document.getElementById('productDetailModalPreview'));
        const menuContainer = document.getElementById('menu-container-preview');
        try {
            menuContainer.innerHTML = '<div class="text-center p-5"><div class="spinner-border text-warning"></div></div>';
            const response = await fetch('../../../controller/MenuAPIController.php?action=listarPublico');
            const result = await response.json();
            if (result.success) {
                groupedMenuData = result.data;
                allProducts = result.data.flatMap(cat => cat.productos);
                renderMenu();
            } else { throw new Error(result.message); }
        } catch (error) {
            menuContainer.innerHTML = `<p class="text-danger text-center">${error.message}</p>`;
        }
        document.getElementById('search-input-preview').addEventListener('input', (e) => renderMenu(e.target.value));
        menuContainer.addEventListener('click', (e) => {
            const card = e.target.closest('.product-card');
            if (card) showModal(card.dataset.id);
        });
    };

    // --- REGISTRO DEL MÓDULO ---
    window.AppViews = window.AppViews || {};
    window.AppViews.menu_preview = { render };
})(window);