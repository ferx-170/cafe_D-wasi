<?php
// controller/ProductoAPIController.php

ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

header('Content-Type: application/json; charset=utf-8');
session_start(); // Iniciar sesión para la verificación de roles

$basePath = __DIR__ . '/..';
require_once $basePath . '/config/database.php';
require_once $basePath . '/model/ProductoModel.php';

class ProductoAPIController {
    private $pdo;
    private $productoModel;

    public function __construct() {
        global $pdo;
        if (!$pdo) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'No se pudo establecer la conexión a la base de datos']);
            exit;
        }
        $this->pdo = $pdo;
        $this->productoModel = new ProductoModel($pdo);
    }

    // --- NUEVO: Función de seguridad reutilizable ---
    private function checkAdmin() {
        if (!isset($_SESSION['user_role']) || $_SESSION['user_role'] !== 'admin') {
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Acceso denegado. Se requiere rol de administrador.']);
            exit;
        }
    }
    
    // --- CORRECCIÓN: Función mejorada para obtener datos ---
    private function getRequestData() {
        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            parse_str(file_get_contents('php://input'), $post_vars);
            if (!empty($post_vars)) {
                return $post_vars;
            }
        }
        return $_REQUEST; // Para GET y POST normales
    }

    public function get_productos() {
        try {
            $productos = $this->productoModel->getAllWithCategoryName();
            echo json_encode(['success' => true, 'data' => $productos]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error al obtener productos: ' . $e->getMessage()]);
        }
    }

    public function create_producto() {
        $this->checkAdmin(); // Guardia de seguridad
        try {
            $data = $this->getRequestData();
            $required = ['nombre', 'categoria_id', 'precio'];
            if (!$data || array_diff($required, array_keys($data))) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Datos incompletos']);
                return;
            }
            $url_imagen = $data['url_imagen'] ?? '';
            $esta_disponible = isset($data['esta_disponible']) ? ($data['esta_disponible'] == '1' ? 1 : 0) : 1;
            $costo_puntos = isset($data['costo_puntos']) && $data['costo_puntos'] !== '' ? (int)$data['costo_puntos'] : null;
            
            $this->productoModel->create(
                $data['nombre'], $data['descripcion'] ?? '', $data['precio'], 
                $data['categoria_id'], $url_imagen, $costo_puntos, $esta_disponible
            );
            $newProductId = $this->pdo->lastInsertId();
            $newProduct = $this->productoModel->getById($newProductId);
            
            echo json_encode(['success' => true, 'message' => 'Producto creado', 'data' => $newProduct]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error interno al crear: ' . $e->getMessage()]);
        }
    }

    public function update_producto() {
        $this->checkAdmin(); // Guardia de seguridad
        try {
            $data = $this->getRequestData();
            $id = $data['id'] ?? null;
            if (!$id) { http_response_code(400); echo json_encode(['success' => false, 'message' => 'ID no proporcionado']); return; }
            
            $required = ['nombre', 'categoria_id', 'precio'];
            if (array_diff($required, array_keys($data))) { http_response_code(400); echo json_encode(['success' => false, 'message' => 'Datos incompletos']); return; }
            
            $url_imagen = $data['url_imagen'] ?? '';
            $esta_disponible = isset($data['esta_disponible']) ? ($data['esta_disponible'] == '1' ? 1 : 0) : 0;
            $costo_puntos = isset($data['costo_puntos']) && $data['costo_puntos'] !== '' ? (int)$data['costo_puntos'] : null;
            
            $this->productoModel->update(
                $id, $data['nombre'], $data['descripcion'] ?? '', $data['precio'], 
                $data['categoria_id'], $url_imagen, $costo_puntos, $esta_disponible
            );
            $updatedProduct = $this->productoModel->getById($id);
            
            echo json_encode(['success' => true, 'message' => 'Producto actualizado', 'data' => $updatedProduct]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error interno al actualizar: ' . $e->getMessage()]);
        }
    }

    // --- FUNCIÓN DE ELIMINACIÓN CORREGIDA ---
    public function delete_producto() {
        $this->checkAdmin(); // Guardia de seguridad
        try {
            $data = $this->getRequestData();
            $id = $data['id'] ?? null;
            if (!$id || !is_numeric($id)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'ID no proporcionado o inválido']);
                return;
            }

            // Llamamos al método del modelo que ahora devuelve true o un string de error
            $result = $this->productoModel->delete($id);

            if ($result === true) {
                // Si el resultado es estrictamente true, la eliminación fue exitosa
                echo json_encode(['success' => true, 'message' => 'Producto eliminado permanentemente.']);
            } else {
                // Si no, el resultado es un mensaje de error del modelo
                // Usamos el código 409 Conflict para indicar una restricción de negocio
                http_response_code(409);
                echo json_encode(['success' => false, 'message' => $result]);
            }

        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error interno al eliminar: ' . $e->getMessage()]);
        }
    }
}

// --- ROUTER PRINCIPAL (sin cambios) ---
$action = $_GET['action'] ?? $_POST['action'] ?? '';
$controller = new ProductoAPIController();

switch ($action) {
    case 'get_productos': $controller->get_productos(); break;
    case 'create_producto': $controller->create_producto(); break;
    case 'update_producto': $controller->update_producto(); break;
    case 'delete_producto': $controller->delete_producto(); break;
    default: http_response_code(404); echo json_encode(['success' => false, 'message' => 'Acción no encontrada']);
}