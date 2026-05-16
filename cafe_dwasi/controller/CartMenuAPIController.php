<?php
// Configurar cabecera para JSON
header('Content-Type: application/json');

// Iniciar buffer de salida para capturar errores
ob_start();

try {
    // Usar una ruta absoluta para incluir el modelo
    $modelPath = realpath(__DIR__ . '/../model/CartMenuModel.php');
    if (!$modelPath || !file_exists($modelPath)) {
        throw new Exception('Modelo CartMenuModel.php no encontrado en: ' . $modelPath);
    }
    require_once $modelPath;

    $action = $_GET['action'] ?? '';
    $model = new CartMenuModel();

    switch ($action) {
        case 'get_all_products':
            $products = $model->getActiveProducts();
            echo json_encode($products);
            break;
        case 'getProductById':
            if (isset($_GET['id'])) {
                $product = $model->getProductById($_GET['id']);
                echo json_encode($product);
            } else {
                echo json_encode(['error' => 'ID no proporcionado']);
            }
            break;
        default:
            echo json_encode(['error' => 'Acción no válida']);
    }
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Error interno del servidor: ' . $e->getMessage()]);
} finally {
    // Limpiar y enviar el buffer
    ob_end_flush();
}
?>