<?php
// model/DetallePedidoModel.php

class DetallePedidoModel {
    private $pdo;

    public function __construct($pdo) {
        $this->pdo = $pdo;
    }

        /**
     * EMPLEADO: Añade un conjunto de productos a un pedido existente.
     * NO gestiona la transacción, asume que es manejada por el controlador que la llama.
     */
    public function emple_add_detalles_a_pedido($pedidoId, $productos) {
        // --- SE ELIMINA beginTransaction y commit/rollBack DE AQUÍ ---
        try {
            $sql = "INSERT INTO detalles_pedidos (pedido_id, producto_id, cantidad, precio_unitario, subtotal) 
                    VALUES (:pedido_id, :producto_id, :cantidad, :precio_unitario, :subtotal)";
            $stmt = $this->pdo->prepare($sql);

            foreach ($productos as $producto) {
                $subtotal = $producto['cantidad'] * $producto['precio'];
                // La ejecución de cada INSERT puede fallar, por eso se mantiene el try-catch general en el controlador
                $stmt->execute([
                    ':pedido_id' => $pedidoId,
                    ':producto_id' => $producto['id'],
                    ':cantidad' => $producto['cantidad'],
                    ':precio_unitario' => $producto['precio'],
                    ':subtotal' => $subtotal
                ]);
            }
            return true; // Si todos los bucles se completan, devuelve true
        } catch (PDOException $e) {
            // Re-lanzamos la excepción para que el bloque catch del controlador la capture y haga el rollBack.
            error_log("Error en emple_add_detalles_a_pedido: " . $e->getMessage());
            throw $e; 
        }
    }
    /**
     * EMPLEADO: Borra todos los detalles de un pedido para poder reemplazarlos.
     * Esto se usa en la función de editar pedido.
     */
    public function emple_delete_all_detalles_from_pedido($pedidoId) {
        $sql = "DELETE FROM detalles_pedidos WHERE pedido_id = :pedido_id";
        $stmt = $this->pdo->prepare($sql);
        return $stmt->execute([':pedido_id' => $pedidoId]);
    }

    /**
     * EMPLEADO: Añade un solo producto a un pedido existente.
     * Usado desde el modal de edición de pedidos.
     */
    public function emple_add_producto_a_pedido_existente($pedidoId, $productoId, $cantidad, $precioUnitario) {
        // Podríamos añadir lógica para verificar si el producto ya existe y solo sumar la cantidad
        $sql = "INSERT INTO detalles_pedidos (pedido_id, producto_id, cantidad, precio_unitario, subtotal) 
                VALUES (:pedido_id, :producto_id, :cantidad, :precio_unitario, :subtotal)";
        $stmt = $this->pdo->prepare($sql);
        return $stmt->execute([
            ':pedido_id' => $pedidoId,
            ':producto_id' => $productoId,
            ':cantidad' => $cantidad,
            ':precio_unitario' => $precioUnitario,
            ':subtotal' => $cantidad * $precioUnitario
        ]);
    }

    /**
     * EMPLEADO: Elimina una línea de detalle específica de un pedido.
     * Se usa en el modal de edición para quitar un producto.
     */
    public function emple_delete_detalle_by_id($detallePedidoId) {
        $sql = "DELETE FROM detalles_pedidos WHERE detalle_pedido_id = :detalle_pedido_id";
        $stmt = $this->pdo->prepare($sql);
        return $stmt->execute([':detalle_pedido_id' => $detallePedidoId]);
    }

    /**
     * ADMIN/CLIENTE: Obtiene todos los detalles de un pedido específico.
     */
    public function get_detalles_by_pedido_id($pedidoId) {
        $sql = "SELECT dp.detalle_pedido_id, dp.cantidad, dp.precio_unitario, pr.nombre_producto
                FROM detalles_pedidos dp
                JOIN productos pr ON dp.producto_id = pr.producto_id
                WHERE dp.pedido_id = :pedido_id";
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':pedido_id' => $pedidoId]);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en get_detalles_by_pedido_id: " . $e->getMessage());
            return false;
        }
    }
}