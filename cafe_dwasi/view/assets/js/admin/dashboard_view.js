// view/assets/js/admin/dashboard_view.js
// Módulo responsable de renderizar la vista de "Visión General"

(function(window) {
    let salesChartInstance = null; // Para guardar la instancia del gráfico

    /**
     * Dibuja o actualiza el gráfico de ventas.
     */
    const createSalesChart = (salesData) => {
        const ctx = document.getElementById('salesChart');
        if (!ctx) return;
        if (salesChartInstance) salesChartInstance.destroy();

        const labels = salesData.map(d => new Date(d.fecha + 'T00:00:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' }));
        const data = salesData.map(d => d.total);
        
        salesChartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Ventas (S/)',
                    data: data,
                    borderColor: '#ffc107',
                    backgroundColor: 'rgba(255, 193, 7, 0.2)',
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, ticks: { color: '#e0e0e0' } },
                    x: { ticks: { color: '#e0e0e0' } }
                },
                plugins: { legend: { labels: { color: '#e0e0e0' } } }
            }
        });
    };

    /**
     * Función principal que obtiene datos de la API y construye el HTML de la vista.
     * @param {HTMLElement} mainContent - El elemento <main> donde se dibujará el contenido.
     */
    const render = async (mainContent) => {
        try {
            const response = await fetch('../../../controller/ReporteAPIController.php?action=get_summary');
            const result = await response.json();

            if (!result.success) throw new Error(result.message || 'No se pudieron cargar los datos.');
            
            const data = result.data;
            
            const dashboardHTML = `
                <div class="row">
                    <!-- Tarjeta Ventas del Día -->
                    <div class="col-xl-3 col-md-6 mb-4">
                        <div class="card text-white h-100" style="background-color: #0d6efd;">
                            <div class="card-body">
                                <h5 class="card-title">Ventas del Día</h5>
                                <p class="card-text fs-4 fw-bold">S/ ${parseFloat(data.ventas_dia || 0).toFixed(2)}</p>
                            </div>
                        </div>
                    </div>
                    <!-- Tarjeta Pedidos Hoy -->
                    <div class="col-xl-3 col-md-6 mb-4">
                        <div class="card text-white h-100" style="background-color: #198754;">
                            <div class="card-body">
                                <h5 class="card-title">Pedidos Hoy</h5>
                                <p class="card-text fs-4 fw-bold">${data.pedidos_dia || 0}</p>
                            </div>
                        </div>
                    </div>
                    <!-- Tarjeta Nuevos Clientes -->
                    <div class="col-xl-3 col-md-6 mb-4">
                        <div class="card text-dark h-100" style="background-color: #ffc107;">
                            <div class="card-body">
                                <h5 class="card-title">Nuevos Clientes</h5>
                                <p class="card-text fs-4 fw-bold">${data.nuevos_clientes_dia || 0}</p>
                            </div>
                        </div>
                    </div>
                </div>
                <!-- Gráfico de Ventas -->
                <div class="card mt-4 text-white" style="background-color: #242424;">
                    <div class="card-header">Ventas de los Últimos 7 Días</div>
                    <div class="card-body" style="height: 350px;">
                        <canvas id="salesChart"></canvas>
                    </div>
                </div>
            `;
            mainContent.innerHTML = dashboardHTML;
            createSalesChart(data.ventas_semana);

        } catch (error) {
            mainContent.innerHTML = `<p class="text-danger text-center mt-5"><strong>Error al cargar la Visión General:</strong> ${error.message}</p>`;
        }
    };

    // "Exportamos" la función render al objeto global 'window' para que
    // dashboard_main.js pueda encontrarla y llamarla.
    window.AppViews = window.AppViews || {};
    window.AppViews.dashboard = { render };

})(window);