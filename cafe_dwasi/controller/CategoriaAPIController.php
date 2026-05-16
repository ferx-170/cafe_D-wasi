<?php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_log("Iniciando CategoriaAPIController", 0);
header('Content-Type: application/json');

$basePath = __DIR__ . '/..';
require_once $basePath . '/config/database.php';
require_once $basePath . '/model/CategoriaModel.php';


class CategoriaAPIController {
    private $pdo;
    private $categoriaModel;

    public function __construct() {
        global $pdo;
        if (!$pdo) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'No se pudo establecer la conexión a la base de datos']);
            exit;
        }
        $this->pdo = $pdo;
        $this->categoriaModel = new CategoriaModel($pdo);
    }

    private function getRequestData() {
        $data = [];
        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            $input = file_get_contents('php://input');
            $data = json_decode($input, true) ?? [];
            if (empty($data)) {
                parse_str($input, $data); // Manejar form-data (URLSearchParams)
                if (empty($data)) $data = $_POST;
            }
            error_log("Datos recibidos: " . print_r($data, true));
        }
        return $data;
    }

    public function get_categorias() {
        try {
            $categorias = $this->categoriaModel->getAll();
            echo json_encode(['success' => true, 'data' => $categorias]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error al obtener categorías: ' . $e->getMessage()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error interno: ' . $e->getMessage()]);
        }
    }

    public function create_categoria() {
        try {
            $data = $this->getRequestData();
            if (!isset($data['nombre']) || trim($data['nombre']) === '') {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'El nombre de la categoría es obligatorio']);
                return;
            }
            $descripcion = isset($data['descripcion']) ? trim($data['descripcion']) : null;
            $this->categoriaModel->create(trim($data['nombre']), $descripcion);
            $newCategoriaId = $this->pdo->lastInsertId();
            $newCategoria = $this->categoriaModel->getById($newCategoriaId);
            if (!$newCategoria) {
                throw new Exception('No se pudo recuperar la categoría recién creada');
            }
            echo json_encode(['success' => true, 'message' => 'Categoría creada', 'data' => $newCategoria]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error al crear categoría: ' . $e->getMessage()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error interno: ' . $e->getMessage()]);
        }
    }

    public function update_categoria() {
        try {
            $data = $this->getRequestData();
            $id = $data['id'] ?? null;
            if (!$id || !is_numeric($id)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'ID no proporcionado o inválido']);
                return;
            }
            if (!isset($data['nombre']) || trim($data['nombre']) === '') {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'El nombre de la categoría es obligatorio']);
                return;
            }
            $descripcion = isset($data['descripcion']) ? trim($data['descripcion']) : null;
            $this->categoriaModel->update($id, trim($data['nombre']), $descripcion);
            $updatedCategoria = $this->categoriaModel->getById($id);
            if (!$updatedCategoria) {
                throw new Exception('No se pudo recuperar la categoría actualizada');
            }
            echo json_encode(['success' => true, 'message' => 'Categoría actualizada', 'data' => $updatedCategoria]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error al actualizar categoría: ' . $e->getMessage()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error interno: ' . $e->getMessage()]);
        }
    }

    public function delete_categoria() {
        try {
            $data = $this->getRequestData();
            $id = $data['id'] ?? null;
            if (!$id || !is_numeric($id)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'ID no proporcionado o inválido']);
                return;
            }
            // Verificar si la categoría está en uso antes de eliminar
            $stmt = $this->pdo->prepare("SELECT COUNT(*) FROM productos WHERE categoria_id = ?");
            $stmt->execute([$id]);
            if ($stmt->fetchColumn() > 0) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'No se puede eliminar la categoría porque está en uso por productos']);
                return;
            }
            $this->categoriaModel->delete($id);
            echo json_encode(['success' => true, 'message' => 'Categoría eliminada']);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error al eliminar categoría: ' . $e->getMessage()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error interno: ' . $e->getMessage()]);
        }
    }
}

$action = $_GET['action'] ?? $_POST['action'] ?? '';
$controller = new CategoriaAPIController();
switch ($action) {
    case 'get_categorias': $controller->get_categorias(); break;
    case 'create_categoria': $controller->create_categoria(); break;
    case 'update_categoria': $controller->update_categoria(); break;
    case 'delete_categoria': $controller->delete_categoria(); break;
    default: http_response_code(404); echo json_encode(['success' => false, 'message' => 'Acción no encontrada']);
}