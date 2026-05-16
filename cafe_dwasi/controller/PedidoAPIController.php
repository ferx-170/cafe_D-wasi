<?php
// controller/PedidoAPIController.php

header('Content-Type: application/json; charset=utf-8');
session_start();

// --- INCLUSIÓN DE ARCHIVOS ESENCIALES ---
// Se incluyen TODOS los modelos que este controlador podría necesitar en cualquiera de sus acciones.
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../model/PedidoModel.php';
require_once __DIR__ . '/../model/DetallePedidoModel.php';
require_once __DIR__ . '/../model/ClienteModel.php';
require_once __DIR__ . '/../model/TransaccionPuntosModel.php';
require_once __DIR__ . '/../model/ConfiguracionModel.php';
require_once __DIR__ . '/../config/session_handler.php';


if (!$pdo) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Error crítico de conexión a la base de datos.']);
    exit();
}

$action = $_POST['action'] ?? $_GET['action'] ?? '';

// --- GUARDIÁN DE SEGURIDAD ---
// Solo la acción para obtener el menú es pública. Todas las demás requieren sesión.
if ($action !== 'get_menu_products') {
    if (!isset($_SESSION['user_id']) || !in_array($_SESSION['user_role'], ['empleado', 'admin'])) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Acceso denegado. Se requiere iniciar sesión como empleado o administrador.']);
        exit();
    }
}

$response = ['success' => false, 'message' => 'Acción no reconocida.'];

try {
    // Se instancian todos los modelos al principio para que estén disponibles en el switch.
    $pedidoModel = new PedidoModel($pdo);
    $detallePedidoModel = new DetallePedidoModel($pdo);
    $clienteModel = new ClienteModel($pdo);
    $transaccionPuntosModel = new TransaccionPuntosModel($pdo);
    $configModel = new ConfiguracionModel($pdo);

    switch ($action) {
        case 'get_menu_products':
            $productos = $pedidoModel->get_all_active_products_for_menu();
            if ($productos !== false) {
                $response = ['success' => true, 'data' => $productos];
            } else {
                $response['message'] = 'No se pudieron cargar los productos del menú.';
            }
            break;

         case 'emple_create_pedido':
             /**
             * Verifica si la cafetería está abierta antes de procesar el pedido.
             */
            // Es necesario instanciar ConfiguracionModel para leer la configuración.
            // Asegúrate de tener el require_once para este modelo al principio del archivo.
            $configModel = new ConfiguracionModel($pdo); 
            $horarioJson = $configModel->getValor('horario_negocio');
            $horarioData = json_decode($horarioJson, true);
            
            date_default_timezone_set('America/Lima');
            $diaSemana = strtolower(date('l'));
            $horaActual = date('H:i');
            
            $abierto = false;
            $rangoHorario = $horarioData['lunes_domingo'] ?? $horarioData[$diaSemana] ?? null;

            if ($rangoHorario) {
                list($horaApertura, $horaCierre) = explode('-', $rangoHorario);
                if ($horaActual >= trim($horaApertura) && $horaActual < trim($horaCierre)) {
                    $abierto = true;
                }
            }

            if (!$abierto) {
                http_response_code(409); // Conflict
                $response['message'] = 'No se pueden crear pedidos fuera del horario de atención.';
                break;
            }
            
            /**
             * -----------------------------------------------------------------
             * BLOQUE 2: LÓGICA ORIGINAL DE CREACIÓN DE PEDIDO
             * -----------------------------------------------------------------
             * Este bloque de código se mantiene exactamente como lo tenías.
             */
            $empleadoId = $_SESSION['user_id'];
            $mesaId = $_POST['mesa_id'] ?? null;
            $notas = $_POST['notas'] ?? '';
            $productosJson = $_POST['productos'] ?? '[]';
            $productos = json_decode($productosJson, true);

            if (empty($mesaId) || empty($productos)) {
                $response['message'] = 'Faltan datos obligatorios: mesa y productos.';
                break;
            }

            // Llamamos a la función con todos los parámetros necesarios.
            // Para un empleado, el clienteId es NULL y esCanje es siempre FALSE.
            $pedidoId = $pedidoModel->emple_create_pedido($empleadoId, $mesaId, $notas, null, false);

            if ($pedidoId) {
                $detallesAgregados = $detallePedidoModel->emple_add_detalles_a_pedido($pedidoId, $productos);
                if ($detallesAgregados) {
                    $pedidoModel->system_update_monto_total($pedidoId);
                    $response['success'] = true;
                    $response['message'] = 'Pedido creado exitosamente.';
                    $response['pedido_id'] = $pedidoId;
                } else {
                    $response['message'] = 'Error al guardar los productos del pedido.';
                }
            } else {
                $response['message'] = 'Error al crear el registro del pedido.';
            }
            break;

        case 'emple_get_pedidos_activos':
            $pedidos = $pedidoModel->emple_get_all_pedidos_con_detalles();
            if ($pedidos !== false) {
                $response = ['success' => true, 'data' => $pedidos];
            } else {
                $response['message'] = 'Error al obtener los pedidos.';
            }
            break;

        case 'emple_update_estado':
            $pedidoId = $_POST['pedido_id'] ?? null;
            $nuevoEstado = $_POST['nuevo_estado'] ?? '';

            if (!$pedidoId || !$nuevoEstado) {
                http_response_code(400);
                $response['message'] = 'Faltan datos: ID del pedido y nuevo estado.';
                break;
            }
            if ($pedidoModel->emple_update_estado_pedido($pedidoId, $nuevoEstado)) {
                $response = ['success' => true, 'message' => 'Estado del pedido actualizado.'];
            } else {
                $response['message'] = 'Error al actualizar el estado.';
            }
            break;

        case 'emple_edit_pedido_productos':
            // ... (Esta acción sigue siendo válida, aunque el modal usa una lógica más granular)
            $pedidoId = $_POST['pedido_id'] ?? null;
            $productosJson = $_POST['productos'] ?? '[]';
            $productos = json_decode($productosJson, true);
            
            if (!$pedidoId || empty($productos)) {
                http_response_code(400);
                $response['message'] = 'Faltan datos: ID del pedido y lista de productos.';
                break;
            }
            
            $pedidoActual = $pedidoModel->get_pedido_by_id($pedidoId);
            if (!$pedidoActual) {
                http_response_code(404);
                $response['message'] = 'El pedido no existe.';
                break;
            }
            if ($pedidoActual['estado_pedido'] !== 'recibido') {
                http_response_code(409);
                $response['message'] = 'No se puede editar un pedido que ya está en preparación.';
                break;
            }

            if ($detallePedidoModel->emple_delete_all_detalles_from_pedido($pedidoId)) {
                if ($detallePedidoModel->emple_add_detalles_a_pedido($pedidoId, $productos)) {
                    $pedidoModel->system_update_monto_total($pedidoId);
                    $response = ['success' => true, 'message' => 'Pedido actualizado correctamente.'];
                } else {
                    $response['message'] = 'Error al añadir los nuevos productos.';
                }
            } else {
                $response['message'] = 'Error al limpiar los productos anteriores del pedido.';
            }
            break;

        case 'emple_get_pedido_detallado':
            $pedidoId = $_GET['pedido_id'] ?? null;
            if (!$pedidoId) {
                http_response_code(400);
                $response['message'] = 'ID del pedido no proporcionado.';
                break;
            }
            $pedidoDetallado = $pedidoModel->emple_get_pedido_con_productos_individuales($pedidoId);
            if ($pedidoDetallado) {
                $response = ['success' => true, 'data' => $pedidoDetallado];
            } else {
                http_response_code(404);
                $response['message'] = 'Pedido no encontrado.';
            }
            break;

         case 'emple_sync_pedido_detalles':
            // Guardia de seguridad para esta acción específica
            if (!isset($_SESSION['user_role']) || !in_array($_SESSION['user_role'], ['admin', 'empleado'])) {
                http_response_code(403); $response['message'] = 'Acceso denegado.'; break;
            }
            
            $pedidoId = $_POST['pedido_id'] ?? null;
            $productosJson = $_POST['productos'] ?? '[]';
            $productos = json_decode($productosJson, true);
            if (!$pedidoId) { http_response_code(400); $response['message'] = 'ID de pedido no proporcionado.'; break; }

            // --- INICIAMOS TRANSACCIÓN ---
            $pdo->beginTransaction();

            // 1. Obtener datos del pedido antes de modificar, incluyendo el cliente_id
            $pedidoOriginal = $pedidoModel->get_pedido_by_id($pedidoId);
            $clienteId = $pedidoOriginal['cliente_id'];
            $puntosOriginales = (int)$pedidoOriginal['puntos_ganados'];
            
            // 2. Sincronizar los productos
            $detallePedidoModel->emple_delete_all_detalles_from_pedido($pedidoId);
            $productosSincronizados = empty($productos) ? true : $detallePedidoModel->emple_add_detalles_a_pedido($pedidoId, $productos);
            if (!$productosSincronizados) { $pdo->rollBack(); $response['message'] = 'Error al guardar los nuevos productos.'; break; }

            // 3. Recalcular el monto total
            $pedidoModel->system_update_monto_total($pedidoId);
            
            // 4. Lógica de Puntos (SOLO SI EL PEDIDO ESTÁ ASOCIADO A UN CLIENTE)
            if ($clienteId) {
                // Obtenemos el nuevo monto total
                $pedidoActualizado = $pedidoModel->get_pedido_by_id($pedidoId);
                $nuevoMontoTotal = (float)$pedidoActualizado['monto_total'];

                // Obtenemos la tasa de puntos
                $tasa_puntos = (float)$configModel->getValor('tasa_puntos');
                if ($tasa_puntos <= 0) { throw new Exception("Tasa de puntos no configurada."); }

                // Calculamos los nuevos puntos y la diferencia con los originales
                $puntosNuevos = floor($nuevoMontoTotal * $tasa_puntos);
                $diferenciaPuntos = $puntosNuevos - $puntosOriginales;

                // Si hay una diferencia, ajustamos
                if ($diferenciaPuntos != 0) {
                    $clienteModel->clien_ajustar_puntos($clienteId, $diferenciaPuntos);
                    $transaccionPuntosModel->registrar_transaccion($clienteId, $pedidoId, 'ajuste', $diferenciaPuntos, "Ajuste por edición de pedido #$pedidoId");
                }
                // Actualizamos el campo puntos_ganados en el pedido
                $pdo->exec("UPDATE pedidos SET puntos_ganados = $puntosNuevos WHERE pedido_id = $pedidoId");
            }
            
            // Si todo fue exitoso, confirmar la transacción
            $pdo->commit();
            $response = ['success' => true, 'message' => 'Detalles del pedido actualizados correctamente.'];
            break;
            
            // CORRECCIÓN: Se usa el $productoModel que ya está instanciado.
            $producto = $productoModel->getById($productoId);

            if (!$pedidoId || !$producto) {
                http_response_code(400);
                $response['message'] = 'Datos inválidos (ID de pedido o producto no encontrado).';
                break;
            }

            if ($detallePedidoModel->emple_add_producto_a_pedido_existente($pedidoId, $productoId, 1, $producto['precio'])) {
                 $pedidoModel->system_update_monto_total($pedidoId);
                 $response = ['success' => true, 'message' => 'Producto añadido correctamente.'];
            } else {
                 $response['message'] = 'No se pudo añadir el producto al pedido.';
            }
            break;


        case 'emple_get_pedidos_del_dia':
            $pedidos = $pedidoModel->emple_get_pedidos_del_dia();
            if ($pedidos !== false) {
                $response = ['success' => true, 'data' => $pedidos];
            } else {
                $response['message'] = 'Error al obtener el historial de pedidos del día.';
            }
            break;
        
         // ===================================================================
        // ACCIONES PARA EL PANEL DE ADMINISTRADOR
        // ===================================================================
        case 'admin_buscar_pedidos':
            // Guardia de seguridad específica para esta acción
            if (!isset($_SESSION['user_role']) || $_SESSION['user_role'] !== 'admin') {
                http_response_code(403);
                $response['message'] = 'Acceso denegado. Se requiere rol de administrador.';
                break;
            }

            // Recogemos los filtros desde la petición GET
            $filtros = [
                'cliente_id' => $_GET['cliente_id'] ?? null,
                'empleado_id' => $_GET['empleado_id'] ?? null,
                'estado_pedido' => $_GET['estado_pedido'] ?? null,
                'fecha_inicio' => $_GET['fecha_inicio'] ?? null,
                'fecha_fin' => $_GET['fecha_fin'] ?? null
            ];
            
            // Limpiamos los filtros vacíos para no enviarlos a la consulta
            $filtros = array_filter($filtros);

            $pedidos = $pedidoModel->admin_buscar_pedidos($filtros);

            if ($pedidos !== false) {
                $response = ['success' => true, 'data' => $pedidos];
            } else {
                $response['message'] = 'Error al buscar los pedidos.';
            }
            break;
            
        case 'admin_delete_pedido':
            if (!isset($_SESSION['user_role']) || $_SESSION['user_role'] !== 'admin') {
                http_response_code(403);
                $response['message'] = 'Acceso denegado.';
                break;
            }
            $pedidoId = $_POST['id'] ?? null;
            if (!$pedidoId) {
                http_response_code(400);
                $response['message'] = 'ID del pedido no proporcionado.';
                break;
            }
            if ($pedidoModel->admin_delete_pedido_permanente($pedidoId)) {
                $response = ['success' => true, 'message' => 'Pedido eliminado permanentemente.'];
            } else {
                $response['message'] = 'No se pudo eliminar el pedido.';
            }
            break;
        
           case 'admin_create_pedido':
            if (!isset($_SESSION['user_role']) || $_SESSION['user_role'] !== 'admin') {
                http_response_code(403); $response['message'] = 'Acceso denegado.'; break;
            }

            $data = [
                'cliente_id' => $_POST['cliente_id'] ?: null,
                'empleado_id' => $_POST['empleado_id'] ?: null,
                'estado_pedido' => 'recibido', // Un pedido nuevo siempre empieza como recibido
                'monto_total' => 0, // Se crea con monto 0, luego se actualiza
                'puntos_ganados' => 0,
                'es_canje' => 0,
                'mesa_id' => $_POST['mesa_id'] ?: null,
                'notas' => $_POST['notas'] ?? ''
            ];

            $pedidoId = $pedidoModel->admin_create_pedido($data);
            if ($pedidoId) {
                // Devolvemos el ID del nuevo pedido para que el frontend pueda seguir trabajando
                $response = ['success' => true, 'message' => 'Pedido base creado.', 'pedido_id' => $pedidoId];
            } else {
                $response['message'] = 'No se pudo crear el pedido base.';
            }
            break;

        case 'admin_update_pedido':
            if (!isset($_SESSION['user_role']) || $_SESSION['user_role'] !== 'admin') {
                http_response_code(403); $response['message'] = 'Acceso denegado.'; break;
            }
            
            $pedidoId = $_POST['id'] ?? null;
            if (!$pedidoId) {
                http_response_code(400); $response['message'] = 'ID del pedido no proporcionado.'; break;
            }
            
            // Recogemos todos los datos relevantes del formulario, incluyendo el estado
            $data = [
                'cliente_id' => $_POST['cliente_id'] ?? null,
                'empleado_id' => $_POST['empleado_id'] ?? null,
                'estado_pedido' => $_POST['estado_pedido'] ?? 'recibido',
                'mesa_id' => $_POST['mesa_id'] ?? null,
                'notas' => $_POST['notas'] ?? ''
            ];

            if ($pedidoModel->admin_update_pedido($pedidoId, $data)) {
                $response = ['success' => true, 'message' => 'Datos del pedido actualizados.'];
            } else {
                $response['message'] = 'No se pudo actualizar el pedido.';
            }
            break;
         case 'admin_get_pedido_detallado':
            // --- CORRECCIÓN AQUÍ ---
            // Ahora permitimos el acceso si el rol es 'admin' O 'empleado'.
            if (!isset($_SESSION['user_role']) || !in_array($_SESSION['user_role'], ['admin', 'empleado'])) {
                http_response_code(403);
                $response['message'] = 'Acceso denegado. Se requiere rol de administrador o empleado.';
                break;
            }
            
            $pedidoId = $_GET['id'] ?? null;
            if (!$pedidoId) {
                http_response_code(400);
                $response['message'] = 'ID de pedido no proporcionado.';
                break;
            }

            // La lógica para obtener los datos no cambia, ya es correcta.
            $pedidoDetallado = $pedidoModel->emple_get_pedido_con_productos_individuales($pedidoId);

            if ($pedidoDetallado) {
                $response = ['success' => true, 'data' => $pedidoDetallado];
            } else {
                http_response_code(404);
                $response['message'] = 'Pedido no encontrado.';
            }
            break;
            
        default:
             http_response_code(400);
             break;
    }
} catch (Exception $e) {
    http_response_code(500);
    $response['message'] = 'Error interno del servidor: ' . $e->getMessage();
    error_log('Error en PedidoAPIController: ' . $e->getMessage());
}

echo json_encode($response);
exit();