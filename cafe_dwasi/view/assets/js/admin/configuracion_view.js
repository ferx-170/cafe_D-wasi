/**
 * ===================================================================
 * configuracion_view.js (Versión Final con Correcciones de UI)
 * -------------------------------------------------------------------
 * - Formatea correctamente el horario en formato JSON.
 * - Rediseña la tarjeta de Tasa de Puntos para mayor claridad.
 * ===================================================================
 */
(function(window) {
    let initialConfig = {};

    const render = async (mainContent) => {
        const viewHTML = `
            <div class="row g-4" id="config-form-container">
                <!-- El contenido se cargará aquí -->
            </div>
            <div class="mt-4 text-end">
                <button class="btn btn-primary btn-lg" id="btn-guardar-config" disabled>
                    <i class="bi bi-check-circle-fill me-2"></i>Guardar Cambios
                </button>
            </div>
        `;
        mainContent.innerHTML = viewHTML;
        await loadAndRenderConfig();
    };

    const loadAndRenderConfig = async () => {
        const container = document.getElementById('config-form-container');
        container.innerHTML = '<div class="text-center p-5 col-12"><div class="spinner-border text-warning"></div></div>';
        try {
            const response = await fetch('../../../controller/ConfiguracionAPIController.php?action=admin_get_all_configs');
            const result = await response.json();
            if (result.success) {
                initialConfig = result.data.reduce((obj, item) => {
                    obj[item.clave_configuracion] = item.valor_configuracion;
                    return obj;
                }, {});
                renderConfigCards(container);
                attachEventListeners();
            } else { throw new Error(result.message); }
        } catch (error) { container.innerHTML = `<p class="text-danger">${error.message}</p>`; }
    };

    const renderConfigCards = (container) => {
        // --- CORRECCIÓN 1: Formateo del Horario ---
        let horarioValue = initialConfig.horario_negocio || '{}';
        try {
            // Intentamos parsear y embellecer el JSON
            const parsedJson = JSON.parse(horarioValue);
            horarioValue = JSON.stringify(parsedJson, null, 2); // 2 espacios de indentación
        } catch (e) {
            // Si no es un JSON válido, lo mostramos tal cual para que el admin lo corrija
            console.warn("El valor del horario no es un JSON válido:", horarioValue);
        }

        // --- CORRECCIÓN 2: Lógica y Diseño de la Tasa de Puntos ---
        // En tu DB, 'tasa_puntos' es el valor de 1 punto en soles (ej. 0.1)
        const valorPorPunto = initialConfig.tasa_puntos || '0.1';

        container.innerHTML = `
            <!-- Tarjeta de Horario (con <textarea>) -->
            <div class="col-md-6 col-lg-4">
                <div class="card setting-card h-100">
                    <div class="card-body text-center d-flex flex-column">
                        <i class="bi bi-clock-history setting-icon"></i>
                        <h5 class="card-title mt-3">Horario de Atención</h5>
                        <p class="card-text text-white-50 small">Define los días y horas en que el sistema permite tomar pedidos. Debe ser un formato JSON válido.</p>
                        <textarea class="form-control flex-grow-1" name="horario_negocio" rows="4">${horarioValue}</textarea>
                    </div>
                </div>
            </div>

            <!-- Tarjeta de Tiempo de Sesión (sin cambios) -->
            <div class="col-md-6 col-lg-4">
                <div class="card setting-card h-100">
                    <div class="card-body text-center">
                        <i class="bi bi-hourglass-split setting-icon"></i>
                        <h5 class="card-title mt-3">Tiempo de Inactividad</h5>
                        <p class="card-text text-white-50 small">Minutos de inactividad antes de que una sesión se cierre automáticamente.</p>
                        <div class="input-group">
                            <input type="number" class="form-control text-center" name="tiempo_sesion" value="${initialConfig.tiempo_sesion || '30'}" min="5">
                            <span class="input-group-text">minutos</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Tarjeta de Tasa de Puntos (Rediseñada) -->
            <div class="col-md-6 col-lg-4">
                <div class="card setting-card h-100">
                    <div class="card-body text-center">
                        <i class="bi bi-gem setting-icon"></i>
                        <h5 class="card-title mt-3">Valor de Puntos</h5>
                        <p class="card-text text-white-50 small">Define el valor de 1 punto en Soles. Se usa para calcular tanto la ganancia como el canje.</p>
                        <div class="input-group">
                             <span class="input-group-text">1 Punto = S/</span>
                            <input type="number" class="form-control text-center" name="tasa_puntos" value="${valorPorPunto}" step="0.01" min="0">
                        </div>
                    </div>
                </div>
            </div>
        `;
    };
    
    // --- LÓGICA DE GUARDADO (con validador de JSON) ---
    const handleFormSubmit = async () => {
        const saveButton = document.getElementById('btn-guardar-config');
        saveButton.disabled = true;
        saveButton.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Guardando...';
        
        const formContainer = document.getElementById('config-form-container');
        const inputs = formContainer.querySelectorAll('input, textarea');
        
        // Validación del campo de horario
        const horarioTextarea = formContainer.querySelector('textarea[name="horario_negocio"]');
        try {
            JSON.parse(horarioTextarea.value);
        } catch (e) {
            showToast('El formato del Horario de Atención no es un JSON válido. Por favor, corríjalo.', 'danger');
            saveButton.disabled = false;
            saveButton.innerHTML = '<i class="bi bi-check-circle-fill me-2"></i>Guardar Cambios';
            return;
        }

        const body = new URLSearchParams({ action: 'admin_update_configs' });
        inputs.forEach(input => {
            body.append(input.name, input.value);
        });

        try {
            const response = await fetch('../../../controller/ConfiguracionAPIController.php', { method: 'POST', body });
            const result = await response.json();
            if (result.success) {
                showToast('Configuraciones guardadas con éxito.', 'success');
                inputs.forEach(input => { initialConfig[input.name] = input.value; });
                saveButton.disabled = true; // El botón se deshabilita de nuevo porque los valores "iniciales" ahora son los nuevos
            } else { throw new Error(result.message); }
        } catch (error) {
            showToast(`Error al guardar: ${error.message}`, 'danger');
        } finally {
            saveButton.innerHTML = '<i class="bi bi-check-circle-fill me-2"></i>Guardar Cambios';
        }
    };
    
    // --- Listener de Eventos (sin cambios) ---
    const attachEventListeners = () => {
        const formContainer = document.getElementById('config-form-container');
        const saveButton = document.getElementById('btn-guardar-config');
        formContainer.addEventListener('input', () => {
            let hasChanged = false;
            formContainer.querySelectorAll('input, textarea').forEach(input => {
                // Para el textarea, comparamos los objetos JSON parseados, no el string
                if (input.name === 'horario_negocio') {
                    try {
                        if (JSON.stringify(JSON.parse(input.value)) !== JSON.stringify(JSON.parse(initialConfig[input.name]))) {
                            hasChanged = true;
                        }
                    } catch(e) { hasChanged = true; } // Si uno no es JSON válido, hay un cambio.
                } else {
                    if (input.value !== initialConfig[input.name]) {
                        hasChanged = true;
                    }
                }
            });
            saveButton.disabled = !hasChanged;
        });
        saveButton.addEventListener('click', handleFormSubmit);
    };

    window.AppViews = window.AppViews || {};
    window.AppViews.configuracion = { render };
})(window);