<?php
// controller/ConfiguracionAPIController.php

header('Content-Type: application/json; charset=utf-8');
session_start();

// Guardia de seguridad: Solo los administradores pueden acceder a este controlador.
if (!isset($_SESSION['user_role']) || $_SESSION['user_role'] !== 'admin') {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Acceso denegado.']);
    exit();
}

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../model/ConfiguracionModel.php';

if (!$pdo) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Error de conexión a la base de datos.']);
    exit();
}

$action = $_GET['action'] ?? $_POST['action'] ?? '';
$response = ['success' => false, 'message' => 'Acción no reconocida.'];

try {
    $configModel = new ConfiguracionModel($pdo);

    switch ($action) {
        case 'admin_get_all_configs':
            $configs = $configModel->getAll();
            $response = ['success' => true, 'data' => $configs];
            break;

        case 'admin_update_configs':
            // Recibimos los datos del formulario
            $horario = $_POST['horario_negocio'] ?? null;
            $tiempo_sesion = $_POST['tiempo_sesion'] ?? null;
            $tasa_puntos = $_POST['tasa_puntos'] ?? null;

            // Iniciamos una transacción para asegurar que todas las actualizaciones se completen
            $pdo->beginTransaction();
            
            $success1 = $configModel->updateValor('horario_negocio', $horario);
            $success2 = $configModel->updateValor('tiempo_sesion', $tiempo_sesion);
            $success3 = $configModel->updateValor('tasa_puntos', $tasa_puntos);

            if ($success1 && $success2 && $success3) {
                $pdo->commit(); // Si todo salió bien, guardamos los cambios
                $response = ['success' => true, 'message' => 'Configuraciones actualizadas correctamente.'];
            } else {
                $pdo->rollBack(); // Si algo falló, deshacemos todo
                $response['message'] = 'Error al actualizar una o más configuraciones.';
            }
            break;
        
        default:
            http_response_code(400);
            break;
    }
} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    $response['message'] = 'Error interno del servidor: ' . $e->getMessage();
}

echo json_encode($response);
exit();