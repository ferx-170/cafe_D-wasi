<?php
// controller/EmpleadoAPIController.php

header('Content-Type: application/json; charset=utf-8');
session_start();

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../model/EmpleadoModel.php';
require_once __DIR__ . '/../config/session_handler.php';

if (!$pdo) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Error de conexión a la base de datos.']);
    exit();
}

// Guardia de seguridad: solo el admin puede gestionar empleados
if (!isset($_SESSION['user_role']) || $_SESSION['user_role'] !== 'admin') {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Acceso denegado. Se requiere rol de administrador.']);
    exit();
}

$action = $_GET['action'] ?? $_POST['action'] ?? '';
$response = ['success' => false, 'message' => 'Acción no reconocida.'];

try {
    $empleadoModel = new EmpleadoModel($pdo);

    switch ($action) {
        case 'get_active_empleados':
            $response = ['success' => true, 'data' => $empleadoModel->getAll(true)];
            break;

        case 'get_inactive_empleados':
            $response = ['success' => true, 'data' => $empleadoModel->getAll(false)];
            break;

        case 'create_empleado':
            // Validaciones iniciales
            if (empty($_POST['contrasena'])) {
                http_response_code(400);
                $response['message'] = 'La contraseña es obligatoria para crear un nuevo empleado.';
                break;
            }

            // Preparamos los datos
            $data = $_POST;
            $data['contrasena'] = password_hash($data['contrasena'], PASSWORD_DEFAULT);
            
            // Llamamos al modelo
            $result = $empleadoModel->create($data);

            // --- CORRECCIÓN AQUÍ ---
            // Verificamos si el resultado es estrictamente 'true'.
            if ($result === true) {
                $response = ['success' => true, 'message' => 'Empleado creado exitosamente.'];
            } else {
                // Si no es 'true', es un string con un mensaje de error del modelo.
                http_response_code(400); // Bad Request (o 409 Conflict si es duplicado)
                $response['message'] = $result; // Mostramos el mensaje de error específico
            }
            break;
            
        case 'update_empleado':
            $id = $_POST['id'] ?? null;
            if (!$id) { 
                http_response_code(400); 
                $response['message'] = 'ID no proporcionado.'; 
                break; 
            }
            
            if (!empty($_POST['contrasena'])) {
                $_POST['contrasena'] = password_hash($_POST['contrasena'], PASSWORD_DEFAULT);
            } else {
                unset($_POST['contrasena']);
            }
            
            if ($empleadoModel->update($id, $_POST)) {
                $response = ['success' => true, 'message' => 'Empleado actualizado exitosamente.'];
            } else {
                http_response_code(500);
                $response['message'] = 'Error al actualizar el empleado.';
            }
            break;
        
        case 'toggle_status_empleado':
            $id = $_POST['id'] ?? null;
            if (!$id) { 
                http_response_code(400); 
                $response['message'] = 'ID no proporcionado.'; 
                break; 
            }
            
            if ($empleadoModel->toggleStatus($id)) {
                $response = ['success' => true, 'message' => 'Estado del empleado cambiado exitosamente.'];
            } else {
                http_response_code(500);
                $response['message'] = 'Error al cambiar el estado del empleado.';
            }
            break;

        case 'delete_empleado_permanente':
            $id = $_POST['id'] ?? null;
            if (!$id) { http_response_code(400); $response['message'] = 'ID no proporcionado.'; break; }

            $result = $empleadoModel->deletePermanente($id);
            if ($result === true) {
                $response = ['success' => true, 'message' => 'Empleado eliminado permanentemente.'];
            } else {
                http_response_code(409); // 409 Conflict es un buen código para este tipo de error
                $response['message'] = is_string($result) ? $result : 'No se pudo eliminar al empleado.';
            }
            break;

        default:
            http_response_code(400);
            break;
    }
} catch (Exception $e) {
    http_response_code(500);
    $response['message'] = 'Error interno del servidor: ' . $e->getMessage();
    error_log('Error en EmpleadoAPIController: ' . $e->getMessage());
}

echo json_encode($response);
exit();