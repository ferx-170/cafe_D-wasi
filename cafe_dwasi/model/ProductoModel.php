<?php
// model/ProductoModel.php

class ProductoModel {
    private $pdo;

    /**
     * El constructor recibe la conexión PDO para asegurar que todos los modelos usen la misma.
     * @param PDO $pdo Objeto de conexión a la base de datos.
     */
    public function __construct($pdo) {
        if ($pdo === null) {
            throw new InvalidArgumentException("Se requiere una conexión PDO válida.");
        }
        $this->pdo = $pdo;
    }

    /**
     * Obtiene todos los productos junto con el nombre de su categoría.
     * Ideal para el panel de gestión del administrador.
     */
    public function getAllWithCategoryName() {
        $sql = "SELECT p.*, c.nombre_categoria 
                FROM productos p 
                LEFT JOIN categorias c ON p.categoria_id = c.categoria_id 
                ORDER BY p.producto_id DESC";
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute();
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en ProductoModel::getAllWithCategoryName(): " . $e->getMessage());
            return []; // Devuelve un array vacío en caso de error
        }
    }

    /**
     * Obtiene un único producto por su ID.
     * Esta es la función que usaremos para añadir un item a un pedido existente.
     * @param int $id El ID del producto a buscar.
     * @return array|false Los datos del producto o false si no se encuentra o hay un error.
     */
    public function getById($id) {
        $sql = "SELECT p.*, c.nombre_categoria 
                FROM productos p 
                LEFT JOIN categorias c ON p.categoria_id = c.categoria_id 
                WHERE p.producto_id = :id";
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':id' => $id]);
            // fetch() devuelve false si no encuentra ninguna fila, lo cual es perfecto.
            return $stmt->fetch(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en ProductoModel::getById(): " . $e->getMessage());
            return false;
        }
    }

    /**
     * Crea un nuevo producto en la base de datos.
     */
    public function create($nombre, $descripcion, $precio, $categoria_id, $url_imagen, $costo_puntos, $esta_disponible) {
        $sql = "INSERT INTO productos (nombre_producto, descripcion, precio, categoria_id, url_imagen, costo_puntos, esta_disponible) 
                VALUES (:nombre, :descripcion, :precio, :categoria_id, :url_imagen, :costo_puntos, :esta_disponible)";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([
                ':nombre' => $nombre, 
                ':descripcion' => $descripcion, 
                ':precio' => $precio, 
                ':categoria_id' => $categoria_id, 
                ':url_imagen' => $url_imagen, 
                ':costo_puntos' => $costo_puntos, 
                ':esta_disponible' => $esta_disponible
            ]);
        } catch (PDOException $e) {
            error_log("Error en ProductoModel::create(): " . $e->getMessage());
            return false;
        }
    }

    /**
     * Actualiza un producto existente.
     */
    public function update($id, $nombre, $descripcion, $precio, $categoria_id, $url_imagen, $costo_puntos, $esta_disponible) {
        $sql = "UPDATE productos 
                SET nombre_producto = :nombre, descripcion = :descripcion, precio = :precio, 
                    categoria_id = :categoria_id, url_imagen = :url_imagen, costo_puntos = :costo_puntos, 
                    esta_disponible = :esta_disponible 
                WHERE producto_id = :id";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([
                ':nombre' => $nombre, 
                ':descripcion' => $descripcion, 
                ':precio' => $precio, 
                ':categoria_id' => $categoria_id, 
                ':url_imagen' => $url_imagen, 
                ':costo_puntos' => $costo_puntos, 
                ':esta_disponible' => $esta_disponible, 
                ':id' => $id
            ]);
        } catch (PDOException $e) {
            error_log("Error en ProductoModel::update(): " . $e->getMessage());
            return false;
        }
    }

    /**
     * ADMIN: Elimina un producto de forma permanente.
     * Devuelve true en caso de éxito, o un string con un error específico en caso de fallo.
     */
    public function delete($id) {
        $sql = "DELETE FROM productos WHERE producto_id = :id";
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':id' => $id]);
            return $stmt->rowCount() > 0;
        } catch (PDOException $e) {
            // Error 1451 es el código de MySQL para una violación de restricción de clave foránea.
            if ($e->errorInfo[1] == 1451) {
                return "Este producto está asociado a uno o más pedidos y no se puede eliminar.";
            }
            error_log("Error en ProductoModel::delete: " . $e->getMessage());
            return "Ocurrió un error inesperado en la base de datos.";
        }
    }
}