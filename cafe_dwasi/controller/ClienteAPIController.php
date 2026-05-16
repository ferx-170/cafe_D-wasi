<?php
// controller/ClienteAPIController.php

// --- Configuración Inicial y de Errores ---
ini_set('display_errors', 1); // Útil para depuración, considera desactivarlo en producción
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

header('Content-Type: application/json; charset=utf-8');
session_start(); // Asegurarse de que la sesión siempre esté iniciada

// --- Inclusión de Dependencias ---
$basePath = __DIR__ . '/..';
require_once $basePath . '/config/database.php';
require_once $basePath . '/model/ClienteModel.php';
require_once __DIR__ . '/../config/session_handler.php';

class ClienteAPIController {
    private $pdo;
    private $clienteModel;

    public function __construct() {
        global $pdo;
        if (!$pdo) {
            $this->sendError('No se pudo establecer la conexión a la base de datos', 500);
        }
        $this->pdo = $pdo;
        $this->clienteModel = new ClienteModel($this->pdo);
    }

    // --- Métodos de Respuesta ---
    private function sendError($message, $status = 500) {
        http_response_code($status);
        echo json_encode(['success' => false, 'message' => $message]);
        exit;
    }

    private function sendResponse($data, $message = '', $status = 200) {
        http_response_code($status);
        $response = ['success' => true];
        if ($message) $response['message'] = $message;
        if (!empty($data)) $response['data'] = $data;
        echo json_encode($response);
        exit;
    }

    public function handleRequest() {
        // Obtenemos la acción de GET o POST
        $action = $_GET['action'] ?? $_POST['action'] ?? null;
        
        // Determinar qué método "handler" llamar basado en la acción recibida
        switch ($action) {
            // --- GRUPO DE ACCIONES PARA EL ADMINISTRADOR ---
            case 'get_active_clientes':
            case 'get_inactive_clientes':
            case 'admin_create_cliente':
            case 'admin_update_cliente':
            case 'admin_toggle_status':
            case 'admin_delete_cliente':
                $this->handleAdminActions($action);
                break;
            
            // --- GRUPO DE ACCIONES PARA EL CLIENTE (SU PROPIO PERFIL) ---
            case 'get_cliente_by_id': // Usado por admin y cliente, tiene su propia seguridad
                $this->handleGetClienteById();
                break;
            case 'clien_update_profile':
                $this->handleUpdateProfile();
                break;
            case 'clien_update_password':
                $this->handleUpdatePassword();
                break;

            // --- CASO POR DEFECTO ---
            default:
                $this->sendError('Acción no encontrada o no proporcionada: ' . htmlspecialchars($action), 404);
                break;
        }
    }

    // --- Handlers (Manejadores de Acciones) ---

    private function handleAdminActions($action) {
        // --- GUARDIA DE SEGURIDAD PARA ADMINS ---
        if (!isset($_SESSION['user_role']) || $_SESSION['user_role'] !== 'admin') {
            $this->sendError('Acceso no autorizado. Se requiere rol de administrador.', 403);
        }

        $data = $this->getRequestData();
        $id = $data['id'] ?? $_POST['id'] ?? $_GET['id'] ?? null;
        
        try {
            switch ($action) {
                case 'get_active_clientes':
                    $this->sendResponse($this->clienteModel->getActive());
                    break;

                case 'get_inactive_clientes':
                    $this->sendResponse($this->clienteModel->getInactive());
                    break;
                
                // --- ACCIONES DEL CRUD DEL ADMIN ---
                case 'admin_create_cliente':
                    if (empty($data['contrasena'])) {
                        $this->sendError('La contraseña es obligatoria para nuevos clientes.', 400);
                    }
                    $result = $this->clienteModel->admin_create_cliente($data);
                    if ($result === true) {
                        $this->sendResponse([], 'Cliente creado exitosamente.');
                    } else {
                        $this->sendError($result, 400);
                    }
                    break;

                case 'admin_update_cliente':
                    if (!$id) $this->sendError('ID de cliente no proporcionado.', 400);
                    if ($this->clienteModel->admin_update_cliente($id, $data)) {
                        $this->sendResponse([], 'Cliente actualizado exitosamente.');
                    } else {
                        $this->sendError('Error al actualizar el cliente.');
                    }
                    break;

                case 'admin_toggle_status': // Usaremos esta en lugar de 'delete_cliente'
                    if (!$id) $this->sendError('ID de cliente no proporcionado.', 400);
                    if ($this->clienteModel->admin_toggle_status($id)) {
                        $this->sendResponse([], 'Estado del cliente cambiado exitosamente.');
                    } else {
                        $this->sendError('Error al cambiar el estado del cliente.');
                    }
                    break;
                 case 'admin_delete_cliente':
                    if (!$id) $this->sendError('ID de cliente no proporcionado.', 400);
                    $result = $this->clienteModel->admin_delete_permanente($id);
                    if ($result === true) {
                        $this->sendResponse([], 'Cliente eliminado permanentemente.');
                    } else {
                        // El modelo devuelve el mensaje de error específico
                        $this->sendError($result, 409); // 409 Conflict
                    }
                    break;
            }
        } catch (Exception $e) {
            $this->sendError('Error procesando la solicitud de administrador: ' . $e->getMessage());
        }
    }
    
    private function handleGetClienteById() {
        // Esta acción puede ser usada por un admin o por el propio cliente
        $id = $_GET['id'] ?? null;
        if (!$id) $this->sendError('ID no proporcionado', 400);
        
        // Verificación de permisos
        if ($_SESSION['user_role'] !== 'admin' && $_SESSION['user_id'] != $id) {
            $this->sendError('No tiene permiso para ver este perfil.', 403);
        }
        
        $cliente = $this->clienteModel->getById($id);
        if ($cliente) {
            $this->sendResponse($cliente);
        } else {
            $this->sendError('Cliente no encontrado', 404);
        }
    }

    private function handleUpdateProfile() {
        if (!isset($_SESSION['user_id']) || $_SESSION['user_role'] !== 'cliente') {
            $this->sendError('Acceso no autorizado', 403);
        }
        
        $data = $this->getRequestData();
        $id_a_modificar = $data['id'] ?? null;

        if ($_SESSION['user_id'] != $id_a_modificar) {
            $this->sendError('No tiene permiso para modificar este perfil', 403);
        }

        $nombre = $data['nombre'] ?? '';
        $apellido_paterno = $data['apellido_paterno'] ?? '';
        $apellido_materno = $data['apellido_materno'] ?? null;
        $telefono = $data['telefono'] ?? '';

        if (empty($nombre) || empty($apellido_paterno) || empty($telefono)) {
            $this->sendError('Nombre, apellido paterno y teléfono son requeridos.', 400);
        }
        
        if ($this->clienteModel->clien_update_profile($id_a_modificar, $nombre, $apellido_paterno, $apellido_materno, $telefono)) {
            $this->sendResponse([], 'Perfil actualizado correctamente.');
        } else {
            $this->sendError('No se pudo actualizar el perfil.');
        }
    }

    private function handleUpdatePassword() {
        if (!isset($_SESSION['user_id']) || $_SESSION['user_role'] !== 'cliente') {
            $this->sendError('Acceso no autorizado', 403);
        }

        $data = $this->getRequestData();
        $id_a_modificar = $data['id'] ?? null;
        
        if ($_SESSION['user_id'] != $id_a_modificar) {
            $this->sendError('No tiene permiso para modificar esta contraseña', 403);
        }

        $current_password = $data['current_password'] ?? '';
        $new_password = $data['new_password'] ?? '';

        if (empty($current_password) || empty($new_password)) {
            $this->sendError('Todos los campos de contraseña son requeridos.', 400);
        }

        $result = $this->clienteModel->clien_update_password($id_a_modificar, $current_password, $new_password);

        if ($result === true) {
            $this->sendResponse([], 'Contraseña actualizada correctamente.');
        } else {
            $this->sendError($result, 400);
        }
    }

    // --- Método Auxiliar para Obtener Datos de la Petición ---
    private function getRequestData() {
        if ($_SERVER['REQUEST_METHOD'] === 'GET') {
            return $_GET;
        }
        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            // Primero intentar decodificar JSON
            $data = json_decode(file_get_contents('php://input'), true);
            if (json_last_error() === JSON_ERROR_NONE) {
                return $data;
            }
            // Si no es JSON, asumir que es form-urlencoded
            return $_POST;
        }
        return [];
    }
}

// --- Punto de Entrada ---
$controller = new ClienteAPIController();
$controller->handleRequest();