/**
 * ===================================================================
 * reportes.js (Versión Final Corregida y Mejorada)
 * -------------------------------------------------------------------
 * Módulo para la generación de reportes dinámicos.
 * - Carga de librerías segura que habilita botones al finalizar.
 * - Exportación a PDF de alta calidad con jsPDF y jsPDF-AutoTable.
 * - Arquitectura basada en configuración para fácil extensibilidad.
 * - Muestra KPIs, gráficos y tablas generados dinámicamente.
 * ===================================================================
 */
(function (window) {
    let reportData = [];
    let myChart = null;
    let areLibrariesLoaded = false;



    // --- FUNCIONES AUXILIARES ---
    const escapeHTML = (str) => {
        if (str === null || str === undefined) return '';
        const div = document.createElement('div');
        div.textContent = String(str);
        return div.innerHTML;
    };

    const showToast = (message, type = 'success', duration = 3000) => {
        const toastId = `toast-${Date.now()}`;
        const toastHTML = `
            <div id="${toastId}" class="toast align-items-center text-white ${type === 'danger' ? 'bg-danger' : 'bg-success'} border-0" role="alert" aria-live="assertive" aria-atomic="true">
                <div class="d-flex">
                    <div class="toast-body">${escapeHTML(message)}</div>
                    <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
                </div>
            </div>
        `;
        let toastContainer = document.querySelector('.toast-container');
        if (!toastContainer) {
            toastContainer = document.createElement('div');
            toastContainer.className = 'toast-container position-fixed top-0 end-0 p-3';
            document.body.appendChild(toastContainer);
        }
        toastContainer.insertAdjacentHTML('beforeend', toastHTML);
        const toastEl = document.getElementById(toastId);
        const toast = new bootstrap.Toast(toastEl, { delay: duration });
        toast.show();
        toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
    };

    const generateColors = (numColors) => {
        const colors = [];
        const baseColors = [
            'hsla(30, 82%, 55%, 0.8)', // Naranja/Marrón principal
            'hsla(205, 70%, 50%, 0.8)', // Azul
            'hsla(50, 80%, 55%, 0.8)', // Amarillo
            'hsla(120, 60%, 45%, 0.8)', // Verde
            'hsla(0, 70%, 60%, 0.8)',   // Rojo
            'hsla(260, 60%, 65%, 0.8)', // Púrpura
        ];
        for (let i = 0; i < numColors; i++) {
            colors.push(baseColors[i % baseColors.length]);
        }
        return colors;
    };

    // --- FUNCIÓN PRINCIPAL DE RENDERIZADO ---
    const render = (mainContent) => {
        const today = new Date().toISOString().split('T')[0];
        const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

        const viewHTML = `
            <div class="card">
                <div class="card-header"><h5 class="mb-0">Panel de Reportes</h5></div>
                <div class="card-body">
                    <div class="row g-3 align-items-end">
                        <div class="col-md-3"><label class="form-label">Tipo de Reporte</label><select id="report-type" class="form-select"></select></div>
                        <div class="col-md-2 date-filter"><label class="form-label">Desde</label><input type="date" id="start-date" class="form-control" value="${lastWeek}"></div>
                        <div class="col-md-2 date-filter"><label class="form-label">Hasta</label><input type="date" id="end-date" class="form-control" value="${today}"></div>
                        <div class="col-md-2 group-by-filter"><label class="form-label">Agrupar por</label><select id="group-by" class="form-select"><option value="day">Día</option><option value="week">Semana</option><option value="month">Mes</option><option value="year">Año</option></select></div>
                        <div class="col-md-3"><button id="generate-report" class="btn btn-primary w-100"><i class="bi bi-bar-chart-line-fill"></i> Generar Reporte</button></div>
                    </div>
                </div>
            </div>
            <div id="report-output" class="mt-4" style="display:none;">
                <div class="card"><div class="card-body">
                    <h3 id="report-title" class="mb-0"></h3>
                    <p id="report-subtitle" class="text-white-50"></p>
                    <div id="kpi-container" class="row g-3 mb-4"></div>
                    <div style="position: relative; height: 400px;"><canvas id="report-chart"></canvas></div>
                </div></div>
                <div class="card mt-4"><div class="card-body">
                    <h5>Datos Detallados</h5>
                    <div id="report-table" class="table-responsive"></div>
                    <div class="text-end mt-3">
                        <button id="download-pdf" class="btn btn-danger" disabled><i class="bi bi-file-earmark-pdf-fill"></i> Descargar PDF</button>
                        <button id="download-excel" class="btn btn-success" disabled><i class="bi bi-file-earmark-excel-fill"></i> Descargar Excel</button>
                    </div>
                </div></div>
            </div>`;
        mainContent.innerHTML = viewHTML;

        loadScriptsAndAttachListeners();
    };

    // --- LÓGICA DE CONFIGURACIÓN Y EVENTOS (CORREGIDA) ---
    const loadScriptsAndAttachListeners = () => {
        const pdfBtn = document.getElementById('download-pdf');
        const excelBtn = document.getElementById('download-excel');

        // Ponemos los botones en un estado de "cargando"
        pdfBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Cargando...';
        excelBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Cargando...';

        const loadScript = (id, src) => new Promise((resolve, reject) => {
            if (document.getElementById(id)) return resolve();
            const script = document.createElement('script');
            script.id = id;
            script.src = src;
            script.onload = resolve;
            script.onerror = () => reject(new Error(`No se pudo cargar: ${src}`));
            document.head.appendChild(script);
        });

        // Cargamos las librerías en secuencia para asegurar dependencias
        Promise.all([
            loadScript('chartjs', 'https://cdn.jsdelivr.net/npm/chart.js'),
            loadScript('xlsx', 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js')
        ]).then(() => loadScript('jspdf', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'))
            .then(() => loadScript('autotable', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.23/jspdf.plugin.autotable.min.js'))
            .then(() => {
                areLibrariesLoaded = true;
                pdfBtn.disabled = false;
                excelBtn.disabled = false;
                pdfBtn.innerHTML = '<i class="bi bi-file-earmark-pdf-fill"></i> PDF';
                excelBtn.innerHTML = '<i class="bi bi-file-earmark-excel-fill"></i> Excel';
                showToast('Librerías de reportes listas.', 'success');
            }).catch(error => {
                console.error(error);
                showToast(error.message, 'danger');
                pdfBtn.innerHTML = '<i class="bi bi-x-circle-fill"></i> Error PDF';
                excelBtn.innerHTML = '<i class="bi bi-x-circle-fill"></i> Error Excel';
            });

        const reportTypeSelect = document.getElementById('report-type');
        Object.keys(reportConfig).forEach(key => reportTypeSelect.add(new Option(reportConfig[key].title, key)));

        const updateFilterVisibility = () => {
            const config = reportConfig[reportTypeSelect.value];
            document.querySelectorAll('.date-filter').forEach(el => el.style.display = config.filters.includes('date') ? 'block' : 'none');
            document.querySelectorAll('.group-by-filter').forEach(el => el.style.display = config.filters.includes('group') ? 'block' : 'none');
        };

        reportTypeSelect.addEventListener('change', updateFilterVisibility);
        document.getElementById('generate-report').addEventListener('click', generateReport);
        pdfBtn.addEventListener('click', downloadPDF);
        excelBtn.addEventListener('click', downloadExcel);
        updateFilterVisibility();
    };
    const generateReport = async () => {
        const reportType = document.getElementById('report-type').value;
        const startDate = document.getElementById('start-date').value;
        const endDate = document.getElementById('end-date').value;
        const groupBy = document.getElementById('group-by').value;
        const config = reportConfig[reportType];

        document.getElementById('report-output').style.display = 'none';
        const generateBtn = document.getElementById('generate-report');
        generateBtn.disabled = true;
        generateBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Cargando...';

        try {
            let url = `../../../controller/ReporteAPIController.php?action=${reportType}&start_date=${startDate}&end_date=${endDate}`;
            if (config.filters.includes('group')) url += `&group_by=${groupBy}`;

            const response = await fetch(url);
            const result = await response.json();

            if (result.success) {
                reportData = result.data || [];
                if (reportData.length === 0 || (typeof reportData === 'object' && !Array.isArray(reportData) && Object.keys(reportData).length === 0)) {
                    showToast('No se encontraron datos para los filtros seleccionados.', 'danger');
                    return;
                }

                document.getElementById('report-title').textContent = config.title;
                document.getElementById('report-subtitle').textContent = `Datos del ${startDate} al ${endDate}`;

                renderKPIs(config);
                renderTable(config);
                renderChart(config);

                document.getElementById('report-output').style.display = 'block';
            } else {
                throw new Error(result.message || 'Error desconocido del servidor');
            }
        } catch (error) {
            showToast(`Error al generar reporte: ${error.message}`, 'danger', 5000);
            console.error(error);
        } finally {
            generateBtn.disabled = false;
            generateBtn.innerHTML = '<i class="bi bi-bar-chart-line-fill"></i> Generar Reporte';
        }
    };

    // --- LÓGICA DE RENDERIZADO DE COMPONENTES ---

    const renderKPIs = (config) => {
        const kpiContainer = document.getElementById('kpi-container');
        kpiContainer.innerHTML = '';
        const kpis = config.kpi_handler(reportData);
        kpis.forEach(kpi => {
            kpiContainer.innerHTML += `
                <div class="col">
                    <div class="card bg-dark text-white">
                        <div class="card-body text-center">
                            <h6 class="card-subtitle mb-2 text-white-50">${escapeHTML(kpi.label)}</h6>
                            <p class="card-text fs-4 fw-bold">${escapeHTML(kpi.value)}</p>
                        </div>
                    </div>
                </div>`;
        });
    };

    const renderTable = (config) => {
        const tableContainer = document.getElementById('report-table');
        const { headers, rows } = config.table_handler(reportData);

        let tableHTML = '<table class="table table-dark table-striped table-hover">';
        tableHTML += `<thead><tr>${headers.map(h => `<th>${escapeHTML(h)}</th>`).join('')}</tr></thead>`;
        tableHTML += '<tbody>';
        rows.forEach(row => {
            tableHTML += `<tr>${row.map(cell => `<td>${escapeHTML(cell)}</td>`).join('')}</tr>`;
        });
        tableHTML += '</tbody></table>';
        tableContainer.innerHTML = tableHTML;
    };

    const renderChart = (config) => {
        const ctx = document.getElementById('report-chart').getContext('2d');
        if (myChart) myChart.destroy();

        const chartData = config.chart_handler(reportData);
        const colors = generateColors(chartData.labels.length);

        myChart = new Chart(ctx, {
            type: chartData.type,
            data: {
                labels: chartData.labels,
                datasets: [{
                    label: chartData.datasetLabel,
                    data: chartData.data,
                    backgroundColor: colors,
                    borderColor: '#444',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: chartData.type === 'pie' || chartData.type === 'doughnut' ? 'right' : 'top',
                        labels: { color: '#fff' }
                    },
                    title: { display: false }
                },
                scales: (chartData.type === 'bar' || chartData.type === 'line') ? {
                    y: { beginAtZero: true, ticks: { color: '#fff' }, grid: { color: 'rgba(255,255,255,0.1)' } },
                    x: { ticks: { color: '#fff' }, grid: { color: 'rgba(255,255,255,0.1)' } }
                } : {}
            }
        });
    };

    // --- LÓGICA DE EXPORTACIÓN (CORREGIDA) ---
    // --- LÓGICA DE EXPORTACIÓN (CORREGIDA Y MÁS ROBUSTA) ---
    // --- LÓGICA DE EXPORTACIÓN (CORREGIDA Y MÁS ROBUSTA) ---
    const downloadPDF = () => {
        // 1. Verificación de librerías (CORREGIDA)
        // Confiamos en la bandera 'areLibrariesLoaded' que nos asegura que tanto jspdf como autotable cargaron.
        if (!areLibrariesLoaded || typeof window.jspdf === 'undefined') {
            return showToast('Las librerías para PDF no están disponibles. Intente de nuevo o refresque la página.', 'danger');
        }

        // 2. Verificación de datos
        if (!reportData || (Array.isArray(reportData) && reportData.length === 0) || (typeof reportData === 'object' && !Array.isArray(reportData) && Object.keys(reportData).length === 0)) {
            return showToast('No hay datos generados para exportar a PDF.', 'danger');
        }

        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'a4'
            });

            // --- Obtención de datos y configuración ---
            const reportType = document.getElementById('report-type').value;
            const config = reportConfig[reportType];
            const reportTitle = config.title;
            const reportSubtitle = document.getElementById('report-subtitle').textContent;
            const filename = `Reporte_${reportTitle.replace(/\s+/g, '_')}.pdf`;

            // --- Generación de datos para la tabla (usando el handler, lo cual es excelente) ---
            const { headers, rows } = config.table_handler(reportData);

            // --- Encabezado del Documento ---
            doc.setFontSize(18);
            doc.setTextColor('#1a252f');
            doc.text("Café D'Wasi - Reporte de Rendimiento", 14, 22);

            doc.setFontSize(14);
            doc.text(reportTitle, 14, 32);

            doc.setFontSize(10);
            doc.setTextColor(100);
            doc.text(reportSubtitle, 14, 38);
            doc.text(`Generado: ${new Date().toLocaleString('es-PE')}`, 14, 44);

            // --- Generación de la tabla con autoTable (esto está perfecto) ---
            doc.autoTable({
                head: [headers],
                body: rows,
                startY: 55,
                theme: 'grid',
                headStyles: {
                    fillColor: [44, 62, 80],
                    textColor: [255, 255, 255],
                    fontStyle: 'bold'
                },
                styles: {
                    fontSize: 9,
                    cellPadding: 2
                },
                alternateRowStyles: {
                    fillColor: [245, 245, 245]
                },
                margin: { top: 10, right: 14, bottom: 10, left: 14 },
                didDrawPage: function (data) {
                    let footerStr = "Página " + doc.internal.getNumberOfPages();
                    doc.setFontSize(8);
                    doc.setTextColor(100);
                    doc.text(footerStr, data.settings.margin.left, doc.internal.pageSize.height - 8);
                }
            });

            // --- Guardado del archivo ---
            doc.save(filename);
            showToast('PDF descargado correctamente.', 'success');

        } catch (error) {
            showToast(`Error al generar PDF: ${error.message}`, 'danger');
            console.error(error);
        }
    };
    const downloadExcel = () => {
        if (!areLibrariesLoaded || typeof window.XLSX === 'undefined') {
            return showToast('La librería para Excel no ha cargado. Intente de nuevo.', 'danger');
        }
        try {
            const reportTitle = document.getElementById('report-title').textContent;
            const reportSubtitle = document.getElementById('report-subtitle').textContent;
            const filename = `Reporte_${reportTitle.replace(/\s+/g, '_')}.xlsx`;

            const table = document.querySelector('#report-table table');
            if (!table) {
                showToast('No hay datos para exportar.', 'danger');
                return;
            }

            const wb = XLSX.utils.book_new();
            const ws_data = [
                [reportTitle],
                [reportSubtitle],
                [`Fecha de Generación: ${new Date().toLocaleString('es-PE')}`],
                [] // Empty row
            ];

            const tableSheet = XLSX.utils.table_to_sheet(table);
            const finalSheet = XLSX.utils.sheet_add_aoa(tableSheet, ws_data, { origin: 'A1' });

            XLSX.utils.book_append_sheet(wb, finalSheet, 'Reporte');
            XLSX.writeFile(wb, filename);
            showToast('Excel descargado correctamente.', 'success');
        } catch (error) {
            showToast(`Error al generar Excel: ${error.message}`, 'danger');
            console.error(error);
        }
    };

    // --- CONFIGURACIÓN CENTRAL DE REPORTES ---
    const reportConfig = {
        get_ventas_rango: {
            title: 'Ventas por Rango de Fechas',
            filters: ['date', 'group'],
            kpi_handler: (data) => {
                const totalVentas = data.reduce((sum, row) => sum + parseFloat(row.total_ventas || 0), 0);
                const totalPedidos = data.reduce((sum, row) => sum + parseInt(row.num_pedidos || 0), 0);
                const avgVenta = totalPedidos > 0 ? (totalVentas / totalPedidos) : 0;
                return [
                    { label: 'Ingresos Totales', value: `S/ ${totalVentas.toFixed(2)}` },
                    { label: 'Total de Pedidos', value: totalPedidos },
                    { label: 'Venta Promedio', value: `S/ ${avgVenta.toFixed(2)}` }
                ];
            },
            table_handler: (data) => ({
                headers: ['Período', 'Ingresos (S/)', 'N° Pedidos', 'Clientes Únicos'],
                rows: data.map(r => [r.periodo, parseFloat(r.total_ventas || 0).toFixed(2), r.num_pedidos, r.clientes_unicos || 'N/A'])
            }),
            chart_handler: (data) => ({
                type: 'bar',
                datasetLabel: 'Ventas (S/)',
                labels: data.map(r => r.periodo),
                data: data.map(r => parseFloat(r.total_ventas || 0))
            })
        },
        get_popularidad_productos: {
            title: 'Productos Más Vendidos',
            filters: ['date'],
            kpi_handler: (data) => {
                const topProduct = data.length > 0 ? data[0] : { nombre_producto: 'N/A', cantidad_total: 0 };
                const totalItems = data.reduce((sum, row) => sum + parseInt(row.cantidad_total || 0), 0);
                return [
                    { label: 'Producto Estrella', value: topProduct.nombre_producto },
                    { label: 'Unidades Vendidas (Top)', value: topProduct.cantidad_total },
                    { label: 'Total de Items Vendidos', value: totalItems }
                ];
            },
            table_handler: (data) => ({
                headers: ['Producto', 'Cantidad Vendida', 'Ingreso Total (S/)', 'Categoría', 'Disponible'],
                rows: data.map(r => [r.nombre_producto, r.cantidad_total, parseFloat(r.ingreso_total || 0).toFixed(2), r.categoria, r.esta_disponible ? 'Sí' : 'No'])
            }),
            chart_handler: (data) => ({
                type: 'doughnut',
                datasetLabel: 'Cantidad Vendida',
                labels: data.map(r => r.nombre_producto),
                data: data.map(r => parseInt(r.cantidad_total || 0))
            })
        },
         get_ventas_por_empleado: {
            title: 'Rendimiento por Empleado',
            filters: ['date'],
            kpi_handler: (data) => {
                const sortedData = [...data].sort((a, b) => parseFloat(b.total_ventas) - parseFloat(a.total_ventas));
                const topEmployee = sortedData.length > 0 ? sortedData[0] : { nombre_completo: 'N/A', total_ventas: 0 };
                return [
                    // Ahora esto funcionará porque 'nombre_completo' existe
                    { label: 'Mejor Rendimiento', value: topEmployee.nombre_completo },
                    { label: 'Ventas del Mejor', value: `S/ ${parseFloat(topEmployee.total_ventas || 0).toFixed(2)}` }
                ];
            },
            table_handler: (data) => ({
                headers: ['Empleado', 'Ingresos Generados (S/)', 'N° Pedidos', 'Rol'],
                // Ahora esto funcionará
                rows: data.map(r => [r.nombre_completo, parseFloat(r.total_ventas || 0).toFixed(2), r.num_pedidos, r.rol])
            }),
            chart_handler: (data) => ({
                type: 'bar',
                datasetLabel: 'Ventas (S/)',
                // Y esto también
                labels: data.map(r => r.nombre_completo),
                data: data.map(r => parseFloat(r.total_ventas || 0))
            })
        },
        get_pedidos_por_clientes: {
            title: 'Análisis de Clientes',
            filters: ['date'],
            kpi_handler: (data) => {
                const totalClientes = data.length;
                const totalPedidos = data.reduce((sum, cli) => sum + parseInt(cli.num_pedidos), 0);
                return [
                    { label: 'Clientes con Compras', value: totalClientes },
                    { label: 'Total Pedidos de Clientes', value: totalPedidos },
                    { label: 'Ticket Promedio por Cliente', value: `S/ ${(data.reduce((sum, cli) => sum + parseFloat(cli.total_gastado), 0) / totalClientes || 0).toFixed(2)}` }
                ];
            },
            table_handler: (data) => ({
                headers: ['Cliente', 'N° Pedidos', 'Total Gastado (S/)', 'Puntos Actuales'],
                rows: data.map(r => [r.nombre_completo, r.num_pedidos, parseFloat(r.total_gastado).toFixed(2), r.puntos])
            }),
            chart_handler: (data) => ({
                type: 'bar',
                indexAxis: 'y', // Barras horizontales
                datasetLabel: 'Total Gastado (S/)',
                labels: data.map(r => r.nombre_completo),
                data: data.map(r => parseFloat(r.total_gastado))
            })
        },
        get_reporte_costos_ganancias: {
            title: 'Análisis de Costos y Ganancias',
            filters: ['date'],
            kpi_handler: (data) => {
                const ingresos = parseFloat(data.ingresos || 0);
                const ganancia = parseFloat(data.ganancia || 0);
                const margen = ingresos > 0 ? (ganancia / ingresos * 100) : 0;
                return [
                    { label: 'Ingresos Totales', value: `S/ ${ingresos.toFixed(2)}` },
                    { label: 'Ganancia Neta', value: `S/ ${ganancia.toFixed(2)}` },
                    { label: 'Margen de Ganancia', value: `${margen.toFixed(2)}%` }
                ];
            },
            table_handler: (data) => ({
                headers: ['Concepto', 'Monto (S/)'],
                rows: [
                    ['Ingresos Totales', parseFloat(data.ingresos || 0).toFixed(2)],
                    ['Costos Estimados', parseFloat(data.costos_estimados || 0).toFixed(2)],
                    ['Ganancia Neta', parseFloat(data.ganancia || 0).toFixed(2)]
                ]
            }),
            chart_handler: (data) => ({
                type: 'pie',
                datasetLabel: 'Monto (S/)',
                labels: ['Ingresos', 'Costos', 'Ganancia'],
                data: [
                    parseFloat(data.ingresos || 0),
                    parseFloat(data.costos_estimados || 0),
                    parseFloat(data.ganancia || 0) > 0 ? parseFloat(data.ganancia || 0) : 0
                ]
            })
        },
        get_ventas_por_hora: {
            title: 'Análisis de Horas Pico',
            filters: ['date'],
            kpi_handler: (data) => {
                const sortedByVentas = [...data].sort((a, b) => b.total_ventas - a.total_ventas);
                const horaPico = sortedByVentas.length > 0 ? `${sortedByVentas[0].hora}:00 - ${parseInt(sortedByVentas[0].hora) + 1}:00` : 'N/A';
                const totalVentas = data.reduce((sum, row) => sum + parseFloat(row.total_ventas), 0);
                return [
                    { label: 'Hora de Mayor Venta', value: horaPico },
                    { label: 'Ventas en Hora Pico', value: `S/ ${sortedByVentas.length > 0 ? parseFloat(sortedByVentas[0].total_ventas).toFixed(2) : '0.00'}` },
                    { label: 'Total Ventas del Período', value: `S/ ${totalVentas.toFixed(2)}` }
                ];
            },
            table_handler: (data) => ({
                headers: ['Franja Horaria', 'N° Pedidos', 'Total Ventas (S/)'],
                rows: data.map(r => [`${r.hora}:00 - ${parseInt(r.hora) + 1}:00`, r.num_pedidos, parseFloat(r.total_ventas).toFixed(2)])
            }),
            chart_handler: (data) => ({
                type: 'line',
                datasetLabel: 'Ventas (S/)',
                labels: data.map(r => `${r.hora}:00`),
                data: data.map(r => parseFloat(r.total_ventas))
            })
        },
        get_resumen_puntos: {
            title: 'Resumen del Programa de Lealtad',
            filters: [],
            kpi_handler: (data) => {
                const acumulados = data.find(r => r.tipo_transaccion === 'acumulacion')?.total_puntos || 0;
                const canjeados = Math.abs(data.find(r => r.tipo_transaccion === 'canje')?.total_puntos || 0);
                return [
                    { label: 'Puntos Ganados por Clientes', value: acumulados },
                    { label: 'Puntos Canjeados por Clientes', value: canjeados },
                    { label: 'Balance Neto', value: `${acumulados - canjeados} Puntos` }
                ];
            },
            table_handler: (data) => ({
                headers: ['Tipo de Transacción', 'Cantidad de Operaciones', 'Total de Puntos'],
                rows: data.map(r => [r.tipo_transaccion.toUpperCase(), r.cantidad_transacciones, r.total_puntos])
            }),
            chart_handler: (data) => ({
                type: 'pie',
                datasetLabel: 'Total de Puntos',
                labels: data.map(r => r.tipo_transaccion.toUpperCase()),
                data: data.map(r => Math.abs(r.total_puntos))
            })
        }
    };

    // --- REGISTRO DEL MÓDULO ---
    window.AppViews = window.AppViews || {};
    window.AppViews.reportes = { render };
})(window);