<?php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_log("Iniciando MenuAPIController", 0);
header('Content-Type: application/json');

$basePath = __DIR__ . '/..';
require_once $basePath . '/config/database.php';
require_once $basePath . '/model/ProductoModel.php';
require_once $basePath . '/model/CategoriaModel.php';

class MenuAPIController {
    private $pdo;
    private $productoModel;
    private $categoriaModel;

    public function __construct() {
        global $pdo;
        if (!$pdo) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'No se pudo establecer la conexión a la base de datos']);
            exit;
        }
        $this->pdo = $pdo;
        $this->productoModel = new ProductoModel($pdo);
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

    public function get_productos() {
        try {
            $productos = $this->productoModel->getAllWithCategoryName();
            echo json_encode(['success' => true, 'data' => $productos]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error al obtener productos: ' . $e->getMessage()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error interno: ' . $e->getMessage()]);
        }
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

    public function create_producto() {
        try {
            $data = $this->getRequestData();
            $required = ['nombre', 'precio', 'categoria_id'];
            if (!$data || array_diff($required, array_keys($data))) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Datos incompletos']);
                return;
            }
            $url_imagen = isset($data['url_imagen']) && trim($data['url_imagen']) !== '' ? trim($data['url_imagen']) : '/view/assets/images/default.jpg';
            $esta_disponible = isset($data['esta_disponible']) ? (filter_var($data['esta_disponible'], FILTER_VALIDATE_BOOLEAN) ? 1 : 0) : 1;
            $costo_puntos = isset($data['costo_puntos']) && trim($data['costo_puntos']) !== '' ? (int)$data['costo_puntos'] : null;
            $this->productoModel->create(
                $data['nombre'],
                $data['descripcion'] ?? '',
                $data['precio'],
                $data['categoria_id'],
                $url_imagen,
                $costo_puntos,
                $esta_disponible
            );
            $newProductId = $this->pdo->lastInsertId();
            $newProduct = $this->productoModel->getById($newProductId);
            if (!$newProduct) {
                throw new Exception('No se pudo recuperar el producto recién creado');
            }
            echo json_encode(['success' => true, 'message' => 'Producto creado', 'data' => $newProduct]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error al crear producto: ' . $e->getMessage()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error interno: ' . $e->getMessage()]);
        }
    }

    public function update_producto() {
        try {
            $data = $this->getRequestData();
            $id = $data['id'] ?? null;
            if (!$id || !is_numeric($id)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'ID no proporcionado o inválido']);
                return;
            }
            $required = ['nombre', 'precio', 'categoria_id'];
            if (array_diff($required, array_keys($data))) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Datos incompletos']);
                return;
            }
            $url_imagen = isset($data['url_imagen']) && trim($data['url_imagen']) !== '' ? trim($data['url_imagen']) : '/view/assets/images/default.jpg';
            $esta_disponible = isset($data['esta_disponible']) ? (filter_var($data['esta_disponible'], FILTER_VALIDATE_BOOLEAN) ? 1 : 0) : 1;
            $costo_puntos = isset($data['costo_puntos']) && trim($data['costo_puntos']) !== '' ? (int)$data['costo_puntos'] : null;
            $this->productoModel->update(
                $id,
                $data['nombre'],
                $data['descripcion'] ?? '',
                $data['precio'],
                $data['categoria_id'],
                $url_imagen,
                $costo_puntos,
                $esta_disponible
            );
            $updatedProduct = $this->productoModel->getById($id);
            if (!$updatedProduct) {
                throw new Exception('No se pudo recuperar el producto actualizado');
            }
            echo json_encode(['success' => true, 'message' => 'Producto actualizado', 'data' => $updatedProduct]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error al actualizar producto: ' . $e->getMessage()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error interno: ' . $e->getMessage()]);
        }
    }

    public function delete_producto() {
        try {
            $data = $this->getRequestData();
            $id = $data['id'] ?? null;
            if (!$id || !is_numeric($id)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'ID no proporcionado o inválido']);
                return;
            }
            $this->productoModel->delete($id);
            echo json_encode(['success' => true, 'message' => 'Producto eliminado']);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error al eliminar producto: ' . $e->getMessage()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error interno: ' . $e->getMessage()]);
        }
    }

    public function listarPublico() {
        try {
            // Obtener categorías con productos activos
            $stmt = $this->pdo->prepare("
                SELECT c.categoria_id, c.nombre_categoria, c.descripcion AS categoria_descripcion, p.*
                FROM categorias c
                LEFT JOIN productos p ON c.categoria_id = p.categoria_id AND p.esta_disponible = 1
                ORDER BY c.nombre_categoria, p.nombre_producto
            ");
            $stmt->execute();
            $results = $stmt->fetchAll(PDO::FETCH_ASSOC);

            $menuData = [];
            foreach ($results as $row) {
                $catId = $row['categoria_id'];
                if (!isset($menuData[$catId])) {
                    $menuData[$catId] = [
                        'categoria_id' => $row['categoria_id'],
                        'nombre_categoria' => $row['nombre_categoria'],
                        'descripcion' => $row['categoria_descripcion'] ?? '',
                        'productos' => []
                    ];
                }
                if ($row['producto_id']) { // Solo agregar si hay producto
                    $menuData[$catId]['productos'][] = [
                        'producto_id' => $row['producto_id'],
                        'nombre_producto' => $row['nombre_producto'],
                        'url_imagen' => $row['url_imagen'],
                        'descripcion' => $row['descripcion'],
                        'precio' => $row['precio'],
                        'esta_disponible' => $row['esta_disponible'],
                        'costo_puntos' => $row['costo_puntos']
                    ];
                }
            }

            echo json_encode(['success' => true, 'data' => array_values($menuData)]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error al obtener el menú público: ' . $e->getMessage()]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Error interno: ' . $e->getMessage()]);
        }
    }
}

$action = $_GET['action'] ?? $_POST['action'] ?? '';
$controller = new MenuAPIController();
switch ($action) {
    case 'get_productos': $controller->get_productos(); break;
    case 'get_categorias': $controller->get_categorias(); break;
    case 'create_producto': $controller->create_producto(); break;
    case 'update_producto': $controller->update_producto(); break;
    case 'delete_producto': $controller->delete_producto(); break;
    case 'listarPublico': $controller->listarPublico(); break;
    default: http_response_code(404); echo json_encode(['success' => false, 'message' => 'Acción no encontrada']);
}