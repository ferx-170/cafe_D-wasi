<?php
class CartMenuModel {
    private $pdo;

    public function __construct() {
        try {
            $this->pdo = new PDO("mysql:host=localhost;dbname=cafe_d_wasi", "root", "");
            $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        } catch (PDOException $e) {
            error_log("Error de conexión: " . $e->getMessage());
            throw new Exception("No se pudo conectar a la base de datos.");
        }
    }

    public function getActiveProducts() {
        try {
            $stmt = $this->pdo->query("
                SELECT p.producto_id, p.nombre_producto, p.precio, c.nombre_categoria AS categoria_nombre, p.url_imagen
                FROM productos p
                JOIN categorias c ON p.categoria_id = c.categoria_id
                WHERE p.esta_disponible = 1
            ");
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en consulta: " . $e->getMessage());
            return [];
        }
    }

    public function getProductById($id) {
        try {
            $stmt = $this->pdo->prepare("
                SELECT producto_id, nombre_producto, precio, url_imagen
                FROM productos
                WHERE producto_id = ? AND esta_disponible = 1
            ");
            $stmt->execute([$id]);
            return $stmt->fetch(PDO::FETCH_ASSOC) ?: ['error' => 'Producto no encontrado o inactivo'];
        } catch (PDOException $e) {
            error_log("Error en consulta por ID: " . $e->getMessage());
            return ['error' => 'Error al consultar producto'];
        }
    }
}
?>