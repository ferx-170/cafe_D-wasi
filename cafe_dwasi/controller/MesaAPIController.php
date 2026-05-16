<?php
// controller/MesaAPIController.php

header('Content-Type: application/json; charset=utf-8');
session_start();

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../model/MesaModel.php';

if (!$pdo) { /* ... manejo de error de conexión ... */ exit; }

// Guardia de seguridad: Solo administradores pueden gestionar mesas.
if (!isset($_SESSION['user_role']) || $_SESSION['user_role'] !== 'admin') {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Acceso denegado.']);
    exit();
}

$action = $_POST['action'] ?? $_GET['action'] ?? '';
$response = ['success' => false, 'message' => 'Acción no reconocida.'];

try {
    $mesaModel = new MesaModel($pdo);

    switch ($action) {
        case 'admin_get_mesas':
            $response = ['success' => true, 'data' => $mesaModel->getAll()];
            break;

        case 'admin_create_mesa':
            $numero_mesa = $_POST['numero_mesa'] ?? null;
            $descripcion = $_POST['descripcion'] ?? '';
            if (!$numero_mesa) { http_response_code(400); $response['message'] = 'El número de mesa es obligatorio.'; break; }
            
            $result = $mesaModel->create($numero_mesa, $descripcion);
            if ($result === true) {
                $response = ['success' => true, 'message' => 'Mesa creada exitosamente.'];
            } else {
                http_response_code(400);
                $response['message'] = $result; // El modelo devuelve el mensaje de error específico
            }
            break;

        case 'admin_update_mesa':
            $id = $_POST['id'] ?? null;
            $numero_mesa = $_POST['numero_mesa'] ?? null;
            $descripcion = $_POST['descripcion'] ?? '';
            if (!$id || !$numero_mesa) { http_response_code(400); $response['message'] = 'Faltan datos obligatorios.'; break; }
            
            $result = $mesaModel->update($id, $numero_mesa, $descripcion);
            if ($result === true) {
                $response = ['success' => true, 'message' => 'Mesa actualizada exitosamente.'];
            } else {
                http_response_code(400);
                $response['message'] = $result;
            }
            break;

        case 'admin_toggle_status_mesa':
            $id = $_POST['id'] ?? null;
            if (!$id) { http_response_code(400); $response['message'] = 'ID no proporcionado.'; break; }

            if ($mesaModel->toggleStatus($id)) {
                $response = ['success' => true, 'message' => 'Estado de la mesa cambiado.'];
            } else {
                $response['message'] = 'No se pudo cambiar el estado de la mesa.';
            }
            break;
            
        default:
            http_response_code(400);
            break;
    }
} catch (Exception $e) {
    http_response_code(500);
    $response['message'] = 'Error interno del servidor: ' . $e->getMessage();
}

echo json_encode($response);
exit();