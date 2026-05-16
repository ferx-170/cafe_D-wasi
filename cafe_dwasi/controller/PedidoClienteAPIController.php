<?php
// controller/PedidoClienteAPIController.php

header('Content-Type: application/json; charset=utf-8');
session_start();

// --- Dependencias ---
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../model/PedidoModel.php';
require_once __DIR__ . '/../model/DetallePedidoModel.php';
require_once __DIR__ . '/../model/ClienteModel.php';
require_once __DIR__ . '/../model/TransaccionPuntosModel.php';
require_once __DIR__ . '/../model/ConfiguracionModel.php';
require_once __DIR__ . '/../config/session_handler.php';


// --- Verificación de Conexión a la BD ---
if (!$pdo) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Error crítico de conexión a la base de datos.']);
    exit();
}

// --- GUARDIA DE SEGURIDAD GENERAL PARA ESTE CONTROLADOR ---
// Todas las acciones en este archivo requieren una sesión de cliente válida.
if (!isset($_SESSION['user_id']) || $_SESSION['user_role'] !== 'cliente') {
    http_response_code(403); // Código de 'Prohibido'
    echo json_encode(['success' => false, 'message' => 'Acceso denegado. Debes iniciar sesión como cliente.']);
    exit();
}

// --- Lógica del Controlador ---
$action = $_POST['action'] ?? $_GET['action'] ?? '';
$response = ['success' => false, 'message' => 'Acción no válida o no proporcionada.'];
$clienteId = $_SESSION['user_id']; // ID del cliente autenticado

try {
    // Instanciación de todos los modelos necesarios
    $pedidoModel = new PedidoModel($pdo);
    $detallePedidoModel = new DetallePedidoModel($pdo);
    $clienteModel = new ClienteModel($pdo);
    $transaccionPuntosModel = new TransaccionPuntosModel($pdo);
    $configModel = new ConfiguracionModel($pdo);

    switch ($action) {

       case 'clien_create_pedido':
            /**
             * -----------------------------------------------------------------
             * BLOQUE 1: VALIDACIÓN DE HORARIO DE ATENCIÓN
             * -----------------------------------------------------------------
             * Verifica si la cafetería está abierta según la configuración
             * antes de procesar cualquier otra lógica.
             */
            $horarioJson = $configModel->getValor('horario_negocio');
            $horarioData = json_decode($horarioJson, true);
            
            // Establecer la zona horaria de Perú para asegurar la hora correcta.
            date_default_timezone_set('America/Lima');
            $diaSemana = strtolower(date('l')); // ej. 'monday'
            $horaActual = date('H:i');
            
            $abierto = false;
            // Primero, busca un rango general como "lunes_domingo"
            $rangoHorario = $horarioData['lunes_domingo'] ?? null;
            // Si no lo encuentra, busca una clave para el día específico de la semana
            if (!$rangoHorario) {
                $rangoHorario = $horarioData[$diaSemana] ?? null;
            }

            if ($rangoHorario) {
                list($horaApertura, $horaCierre) = explode('-', $rangoHorario);
                // Comprueba si la hora actual está dentro del rango permitido.
                if ($horaActual >= trim($horaApertura) && $horaActual < trim($horaCierre)) {
                    $abierto = true;
                }
            }

            if (!$abierto) {
                http_response_code(409); // 409 Conflict: La solicitud no se puede completar en el estado actual.
                $response['message'] = 'Lo sentimos, la cafetería se encuentra cerrada en este momento.';
                break; // Detiene la ejecución del caso.
            }

            /**
             * -----------------------------------------------------------------
             * BLOQUE 2: INICIO DE TRANSACCIÓN Y VALIDACIÓN DE DATOS
             * -----------------------------------------------------------------
             * Inicia una transacción para garantizar la integridad de los datos.
             * Valida que el cliente tenga suficientes puntos si intenta canjear.
             */
            $pdo->beginTransaction();

            $puntos_a_canjear = (int)($_POST['puntos_canje'] ?? 0);
            $clienteData = $clienteModel->getById($clienteId);

            if ($puntos_a_canjear < 0 || ($puntos_a_canjear > 0 && $puntos_a_canjear > $clienteData['puntos'])) {
                $pdo->rollBack(); // Deshacemos la transacción antes de salir
                http_response_code(400); // 400 Bad Request: Datos incorrectos del cliente.
                $response['message'] = 'No tienes suficientes puntos para realizar este canje.';
                break;
            }
            
            /**
             * -----------------------------------------------------------------
             * BLOQUE 3: CREACIÓN Y CÁLCULO DEL PEDIDO INICIAL
             * -----------------------------------------------------------------
             * Recoge los datos del pedido y lo inserta en la base de datos.
             * Añade los productos y calcula el monto total original.
             */
            $mesaId = $_POST['mesa_id'] ?? null;
            $notas = $_POST['notas'] ?? '';
            $productosJson = $_POST['productos'] ?? '[]';
            $productos = json_decode($productosJson, true);
            $es_canje = $puntos_a_canjear > 0;

            $pedidoId = $pedidoModel->emple_create_pedido(null, $mesaId, $notas, $clienteId, $es_canje);
            if (!$pedidoId) {
                $pdo->rollBack();
                $response['message'] = 'Error al crear el registro del pedido.';
                break;
            }

            $detallePedidoModel->emple_add_detalles_a_pedido($pedidoId, $productos);
            $pedidoModel->system_update_monto_total($pedidoId);
            
            $pedidoActualizado = $pedidoModel->get_pedido_by_id($pedidoId);
            $monto_total_original = (float)$pedidoActualizado['monto_total'];
            
            /**
             * -----------------------------------------------------------------
             * BLOQUE 4: PROCESAMIENTO DE PUNTOS (CANJE O GANANCIA)
             * -----------------------------------------------------------------
             * Lee la tasa de puntos y, dependiendo de si es un canje o no,
             * ajusta el monto final, actualiza los puntos del cliente y
             * registra la transacción de puntos correspondiente.
             */
            $tasa_puntos_str = $configModel->getValor('tasa_puntos');
            if ($tasa_puntos_str === null || (float)$tasa_puntos_str <= 0) {
                 throw new Exception("La tasa de puntos no está configurada o es inválida.");
            }
            $tasa_puntos = (float)$tasa_puntos_str;

            if ($es_canje) { // Lógica de CANJE
                $descuento = $puntos_a_canjear * $tasa_puntos;
                if ($descuento > $monto_total_original) {
                    $pdo->rollBack();
                    $response['message'] = 'No puedes usar más puntos que el valor del pedido.';
                    break;
                }
                
                $monto_con_descuento = $monto_total_original - $descuento;
                
                // Actualizamos el pedido con el nuevo total y marcamos como canje
                $pdo->exec("UPDATE pedidos SET monto_total = $monto_con_descuento, es_canje = 1 WHERE pedido_id = $pedidoId");
                // Restamos los puntos al cliente
                $clienteModel->clien_ajustar_puntos($clienteId, -$puntos_a_canjear);
                // Registramos la transacción de canje
                $transaccionPuntosModel->registrar_transaccion($clienteId, $pedidoId, 'canje', -$puntos_a_canjear, "Canje por pedido #$pedidoId");
            
            } else { // Lógica de GANANCIA de puntos
                $puntos_ganados = floor($monto_total_original * $tasa_puntos);
                if ($puntos_ganados > 0) {
                    // Actualizamos el pedido con los puntos ganados
                    $pdo->exec("UPDATE pedidos SET puntos_ganados = $puntos_ganados WHERE pedido_id = $pedidoId");
                    // Añadimos los puntos al cliente
                    $clienteModel->clien_ajustar_puntos($clienteId, $puntos_ganados);
                    // Registramos la transacción de acumulación
                    $transaccionPuntosModel->registrar_transaccion($clienteId, $pedidoId, 'acumulacion', $puntos_ganados, "Acumulación por pedido #$pedidoId");
                }
            }
            
            /**
             * -----------------------------------------------------------------
             * BLOQUE 5: CONFIRMACIÓN FINAL
             * -----------------------------------------------------------------
             * Si todas las operaciones anteriores fueron exitosas,
             * se confirman todos los cambios en la base de datos.
             */
            $pdo->commit();
            $response = ['success' => true, 'message' => '¡Pedido realizado con éxito!'];
            break;


        case 'clien_get_pedidos_activos':
            $pedidos = $pedidoModel->clien_get_pedidos_activos($clienteId);
            if ($pedidos !== false) {
                $response = ['success' => true, 'data' => $pedidos];
            } else {
                $response['message'] = 'Error al obtener tus pedidos activos.';
            }
            break;

        case 'clien_get_historial_completo':
            $historial = $pedidoModel->clien_get_historial_completo($clienteId);
            if ($historial !== false) {
                $response = ['success' => true, 'data' => $historial];
            } else {
                $response['message'] = 'Error al obtener tu historial de pedidos.';
            }
            break;

        case 'clien_get_pedido_detallado':
            $pedidoId = $_GET['pedido_id'] ?? null;
            if (!$pedidoId) {
                http_response_code(400);
                $response['message'] = 'ID del pedido no proporcionado.';
                break;
            }

            // Verificación de propiedad
            $pedidoData = $pedidoModel->get_pedido_by_id($pedidoId);
            if (!$pedidoData || $pedidoData['cliente_id'] != $clienteId) {
                http_response_code(403);
                $response['message'] = 'No tienes permiso para ver este pedido.';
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

        // --- ACCIÓN ÚNICA Y MEJORADA PARA GUARDAR CAMBIOS ---
        case 'clien_update_full_pedido':
            $pedidoId = $_POST['pedido_id'] ?? null;
            $nuevaMesaId = $_POST['mesa_id'] ?? null;
            $productosJson = $_POST['productos'] ?? '[]';
            $productos = json_decode($productosJson, true);

            if (!$pedidoId || !$nuevaMesaId) {
                http_response_code(400);
                $response['message'] = 'Faltan datos esenciales (Pedido o Mesa).';
                break;
            }

            // Verificación de propiedad y estado
            $pedidoData = $pedidoModel->get_pedido_by_id($pedidoId);
            if (!$pedidoData || $pedidoData['cliente_id'] != $clienteId) {
                http_response_code(403);
                $response['message'] = 'No tienes permiso para modificar este pedido.';
                break;
            }
            if ($pedidoData['estado_pedido'] !== 'recibido') {
                http_response_code(409);
                $response['message'] = 'No se puede modificar un pedido que ya está en preparación.';
                break;
            }

            // --- INICIAMOS UNA TRANSACCIÓN: O todo o nada ---
            $pdo->beginTransaction();

            // 1. Actualizar la mesa
            $mesaActualizada = $pedidoModel->clien_update_mesa_pedido($pedidoId, $nuevaMesaId);

            // 2. Sincronizar productos
            $detallePedidoModel->emple_delete_all_detalles_from_pedido($pedidoId);
            $productosSincronizados = empty($productos) ? true : $detallePedidoModel->emple_add_detalles_a_pedido($pedidoId, $productos);

            // 3. Recalcular el total
            $totalActualizado = $pedidoModel->system_update_monto_total($pedidoId);

            // 4. Confirmar o deshacer la transacción
            if ($productosSincronizados && $totalActualizado) {
                // Aunque $mesaActualizada puede ser false si no cambió, la operación se considera exitosa.
                $pdo->commit();
                $response = ['success' => true, 'message' => 'Pedido actualizado correctamente.'];
            } else {
                $pdo->rollBack();
                $response['message'] = 'Error al actualizar los detalles del pedido.';
            }
            break;

        default:
            http_response_code(400);
            break;
    }
} catch (Exception $e) {
    // Si hay una transacción abierta y ocurre un error, la deshacemos.
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    $response['message'] = 'Error interno del servidor: ' . $e->getMessage();
    error_log('Error en PedidoClienteAPIController: ' . $e->getMessage());
}

echo json_encode($response);
exit();
