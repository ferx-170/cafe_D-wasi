<?php
// model/PedidoModel.php

class PedidoModel {
    private $pdo;

    public function __construct($pdo) {
        if ($pdo === null) {
            throw new InvalidArgumentException("Se requiere una conexión PDO válida.");
        }
        $this->pdo = $pdo;
    }

    // ===================================================================
    // MÉTODOS RELACIONADOS CON LA GESTIÓN DE PEDIDOS
    // ===================================================================

    /**
     * EMPLEADO: Crea un nuevo pedido base.
     */
   public function emple_create_pedido($empleadoId, $mesaId, $notas, $clienteId = null, $esCanje = false) {
        $sql = "INSERT INTO pedidos (empleado_id, cliente_id, mesa_id, notas, estado_pedido, monto_total, es_canje) 
                VALUES (:empleado_id, :cliente_id, :mesa_id, :notas, 'recibido', 0.00, :es_canje)";
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([
                ':empleado_id' => $empleadoId,
                ':cliente_id' => $clienteId,
                ':mesa_id' => $mesaId,
                ':notas' => $notas,
                // --- CORRECCIÓN AQUÍ ---
                // Convertimos el booleano a un entero (1 o 0) para que sea compatible con la BD.
                ':es_canje' => (int)$esCanje 
            ]);
            return $this->pdo->lastInsertId();
        } catch (PDOException $e) {
            error_log("Error en emple_create_pedido: " . $e->getMessage());
            return false;
        }
    }

    /**
     * EMPLEADO: Actualiza el estado de un pedido.
     */
    public function emple_update_estado_pedido($pedidoId, $nuevoEstado) {
        $estadosPermitidos = ['recibido', 'en_preparacion', 'listo', 'entregado', 'cancelado'];
        if (!in_array($nuevoEstado, $estadosPermitidos)) return false;

        $sql = "UPDATE pedidos SET estado_pedido = :nuevo_estado WHERE pedido_id = :pedido_id";
        $stmt = $this->pdo->prepare($sql);
        return $stmt->execute([':nuevo_estado' => $nuevoEstado, ':pedido_id' => $pedidoId]);
    }

    /**
     * EMPLEADO: Obtiene todos los pedidos activos para la vista de gestión.
     */
    public function emple_get_all_pedidos_con_detalles() {
        $sql = "SELECT 
                    p.pedido_id, p.estado_pedido, p.monto_total, p.fecha_pedido, p.notas,
                    m.numero_mesa,
                    GROUP_CONCAT(CONCAT(pr.nombre_producto, ' (x', dp.cantidad, ')') SEPARATOR ', ') AS productos_resumen
                FROM pedidos p
                LEFT JOIN mesas m ON p.mesa_id = m.mesa_id
                LEFT JOIN detalles_pedidos dp ON p.pedido_id = dp.pedido_id
                LEFT JOIN productos pr ON dp.producto_id = pr.producto_id
                WHERE p.estado_pedido IN ('recibido', 'en_preparacion', 'listo')
                GROUP BY p.pedido_id
                ORDER BY FIELD(p.estado_pedido, 'listo', 'en_preparacion', 'recibido'), p.fecha_pedido ASC";
        
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute();
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en emple_get_all_pedidos_con_detalles: " . $e->getMessage());
            return false;
        }
    }
    
    /**
     * EMPLEADO: Obtiene los datos de un pedido para verificar su estado.
     */
    /**
     * Obtiene un pedido para verificar su estado, incluyendo el número de mesa.
     */
    public function get_pedido_by_id($pedidoId) {
        // --- CORRECCIÓN: Añadido LEFT JOIN para obtener el numero_mesa ---
        $sql = "SELECT p.*, m.numero_mesa 
                FROM pedidos p
                LEFT JOIN mesas m ON p.mesa_id = m.mesa_id
                WHERE p.pedido_id = :pedido_id";
        
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':pedido_id' => $pedidoId]);
            return $stmt->fetch(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en get_pedido_by_id: " . $e->getMessage());
            return false;
        }
    }
    /**
     * SISTEMA: Actualiza el monto total de un pedido.
     */
    public function system_update_monto_total($pedidoId) {
        $sql = "UPDATE pedidos p SET p.monto_total = (
                    SELECT SUM(dp.subtotal) 
                    FROM detalles_pedidos dp 
                    WHERE dp.pedido_id = :pedido_id
                ) WHERE p.pedido_id = :pedido_id";
        $stmt = $this->pdo->prepare($sql);
        return $stmt->execute([':pedido_id' => $pedidoId]);
    }


    // ===================================================================
    // MÉTODO AÑADIDO: LÓGICA DEL MENÚ
    // ===================================================================

    /**
     * OBTIENE PRODUCTOS PARA EL MENÚ (Usado por Empleado y Cliente)
     * Obtiene todos los productos que están disponibles para la venta,
     * junto con el nombre de su categoría.
     * 
     * @return array|false Lista de productos activos o false en caso de error.
     */
    public function get_all_active_products_for_menu() {
        $sql = "SELECT 
                    p.producto_id, 
                    p.nombre_producto, 
                    p.descripcion,
                    p.precio, 
                    c.nombre_categoria,
                    p.url_imagen
                FROM productos p
                JOIN categorias c ON p.categoria_id = c.categoria_id
                WHERE p.esta_disponible = 1
                ORDER BY c.nombre_categoria, p.nombre_producto";
        
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute();
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en PedidoModel::get_all_active_products_for_menu(): " . $e->getMessage());
            return false;
        }
    }

    /**
     * Obtiene un único pedido con sus detalles de productos y el nombre del empleado.
     * Usado para el modal de edición y la impresión de comandas.
     */
    public function emple_get_pedido_con_productos_individuales($pedidoId) {
        $response = [];
        
        // --- CORRECCIÓN: Modificamos la consulta para que incluya el nombre del empleado ---
        $sql_pedido = "SELECT p.*, m.numero_mesa, CONCAT(e.nombre, ' ', e.apellido_paterno) AS nombre_empleado
                       FROM pedidos p
                       LEFT JOIN mesas m ON p.mesa_id = m.mesa_id
                       LEFT JOIN empleados e ON p.empleado_id = e.empleado_id
                       WHERE p.pedido_id = :pedido_id";
        
        $stmt_pedido = $this->pdo->prepare($sql_pedido);
        $stmt_pedido->execute([':pedido_id' => $pedidoId]);
        $response['pedido'] = $stmt_pedido->fetch(PDO::FETCH_ASSOC);

        if (!$response['pedido']) return false;

        // La obtención de detalles no cambia
        $sql_detalles = "SELECT dp.detalle_pedido_id, dp.producto_id, dp.cantidad, dp.precio_unitario, pr.nombre_producto
                         FROM detalles_pedidos dp
                         JOIN productos pr ON dp.producto_id = pr.producto_id
                         WHERE dp.pedido_id = :pedido_id";
        
        $stmt_detalles = $this->pdo->prepare($sql_detalles);
        $stmt_detalles->execute([':pedido_id' => $pedidoId]);
        $response['detalles'] = $stmt_detalles->fetchAll(PDO::FETCH_ASSOC);
        
        return $response;
    }

    /**
     * EMPLEADO: Obtiene todos los pedidos creados en el día actual (historial diario).
     */
    public function emple_get_pedidos_del_dia() {
        $sql = "SELECT 
                    p.pedido_id, p.estado_pedido, p.monto_total, p.fecha_pedido,
                    m.numero_mesa
                FROM pedidos p
                LEFT JOIN mesas m ON p.mesa_id = m.mesa_id
                WHERE DATE(p.fecha_pedido) = CURDATE()
                ORDER BY p.fecha_pedido DESC";
        
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute();
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en emple_get_pedidos_del_dia: " . $e->getMessage());
            return false;
        }
    }

    // ===================================================================
    // MÉTODOS PARA EL HISTORIAL Y GESTIÓN DE PEDIDOS DEL CLIENTE
    // ===================================================================

    /**
     * CLIENTE: Obtiene los pedidos activos (no entregados/cancelados) de un cliente específico.
     */
    public function clien_get_pedidos_activos($clienteId) {
        $sql = "SELECT 
                    p.pedido_id, p.estado_pedido, p.monto_total, p.fecha_pedido, p.notas,
                    m.numero_mesa,
                    GROUP_CONCAT(CONCAT(pr.nombre_producto, ' (x', dp.cantidad, ')') SEPARATOR ', ') AS productos_resumen
                FROM pedidos p
                LEFT JOIN mesas m ON p.mesa_id = m.mesa_id
                LEFT JOIN detalles_pedidos dp ON p.pedido_id = dp.pedido_id
                LEFT JOIN productos pr ON dp.producto_id = pr.producto_id
                WHERE p.cliente_id = :cliente_id AND p.estado_pedido IN ('recibido', 'en_preparacion', 'listo')
                GROUP BY p.pedido_id
                ORDER BY p.fecha_pedido DESC";
        
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':cliente_id' => $clienteId]);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en clien_get_pedidos_activos: " . $e->getMessage());
            return false;
        }
    }

    /**
     * CLIENTE: Obtiene el historial completo de pedidos de un cliente.
     */
    public function clien_get_historial_completo($clienteId) {
        $sql = "SELECT pedido_id, estado_pedido, fecha_pedido, monto_total 
                FROM pedidos 
                WHERE cliente_id = :cliente_id 
                ORDER BY fecha_pedido DESC";
        
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':cliente_id' => $clienteId]);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en clien_get_historial_completo: " . $e->getMessage());
            return false;
        }
    }
    
    /**
     * CLIENTE: Actualiza el número de mesa de un pedido.
     */
    public function clien_update_mesa_pedido($pedidoId, $nuevaMesaId) {
        // Regla de negocio: Permitir cambiar la mesa mientras el pedido no esté listo o entregado.
        $sql = "UPDATE pedidos SET mesa_id = :mesa_id 
                WHERE pedido_id = :pedido_id AND estado_pedido IN ('recibido', 'en_preparacion')";
        
        try {
            $stmt = $this->pdo->prepare($sql);
            $success = $stmt->execute([':mesa_id' => $nuevaMesaId, ':pedido_id' => $pedidoId]);
            //rowCount() nos dice si alguna fila fue afectada. Si es 0, el pedido no era editable.
            return $stmt->rowCount() > 0;
        } catch (PDOException $e) {
            error_log("Error en clien_update_mesa_pedido: " . $e->getMessage());
            return false;
        }
    }


     /**
     * ADMIN: Busca pedidos con filtros avanzados (fechas, IDs, etc.).
     * Construye una consulta SQL dinámica y segura.
     * @param array $filtros - Un array asociativo con los criterios de búsqueda.
     */
    public function admin_buscar_pedidos($filtros = []) {
        // Base de la consulta que une todas las tablas necesarias para obtener la información completa
        $sqlBase = "SELECT 
                        p.pedido_id, 
                        p.fecha_pedido, 
                        p.estado_pedido, 
                        p.monto_total, 
                        p.es_canje,
                        CONCAT(c.nombre, ' ', c.apellido_paterno) AS nombre_cliente,
                        CONCAT(e.nombre, ' ', e.apellido_paterno) AS nombre_empleado,
                        m.numero_mesa,
                        GROUP_CONCAT(pr.nombre_producto SEPARATOR ', ') AS productos_resumen
                    FROM pedidos p
                    LEFT JOIN clientes c ON p.cliente_id = c.cliente_id
                    LEFT JOIN empleados e ON p.empleado_id = e.empleado_id
                    LEFT JOIN mesas m ON p.mesa_id = m.mesa_id
                    LEFT JOIN detalles_pedidos dp ON p.pedido_id = dp.pedido_id
                    LEFT JOIN productos pr ON dp.producto_id = pr.producto_id";

        $condiciones = [];
        $parametros = [];

        // Construir condiciones dinámicamente
        if (!empty($filtros['cliente_id'])) {
            $condiciones[] = "p.cliente_id = :cliente_id";
            $parametros[':cliente_id'] = $filtros['cliente_id'];
        }
        if (!empty($filtros['empleado_id'])) {
            $condiciones[] = "p.empleado_id = :empleado_id";
            $parametros[':empleado_id'] = $filtros['empleado_id'];
        }
        if (!empty($filtros['estado_pedido'])) {
            $condiciones[] = "p.estado_pedido = :estado_pedido";
            $parametros[':estado_pedido'] = $filtros['estado_pedido'];
        }
        if (!empty($filtros['fecha_inicio'])) {
            $condiciones[] = "DATE(p.fecha_pedido) >= :fecha_inicio";
            $parametros[':fecha_inicio'] = $filtros['fecha_inicio'];
        }
        if (!empty($filtros['fecha_fin'])) {
            $condiciones[] = "DATE(p.fecha_pedido) <= :fecha_fin";
            $parametros[':fecha_fin'] = $filtros['fecha_fin'];
        }

        $sqlFinal = $sqlBase;
        if (!empty($condiciones)) {
            $sqlFinal .= " WHERE " . implode(" AND ", $condiciones);
        }
        
        // Agrupamos para que GROUP_CONCAT funcione correctamente
        $sqlFinal .= " GROUP BY p.pedido_id ORDER BY p.fecha_pedido DESC";

        try {
            $stmt = $this->pdo->prepare($sqlFinal);
            $stmt->execute($parametros);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en admin_buscar_pedidos: " . $e->getMessage());
            return false;
        }
    }

    /**
     * ADMIN: Elimina un pedido y sus detalles de forma permanente.
     * Esta es una operación destructiva, a diferencia de cancelar un pedido.
     */
    public function admin_delete_pedido_permanente($pedidoId) {
        // La restricción ON DELETE CASCADE en la tabla detalles_pedidos se encargará de borrar los detalles.
        $sql = "DELETE FROM pedidos WHERE pedido_id = :pedido_id";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([':pedido_id' => $pedidoId]);
        } catch (PDOException $e) {
            error_log("Error en admin_delete_pedido_permanente: " . $e->getMessage());
            return false;
        }
    }

     /**
     * ADMIN: Crea un nuevo pedido desde el panel de administración.
     * Permite especificar todos los campos manualmente.
     */
    public function admin_create_pedido($data) {
        $sql = "INSERT INTO pedidos (cliente_id, empleado_id, estado_pedido, monto_total, puntos_ganados, es_canje, mesa_id, notas) 
                VALUES (:cliente_id, :empleado_id, :estado_pedido, :monto_total, :puntos_ganados, :es_canje, :mesa_id, :notas)";
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([
                ':cliente_id' => $data['cliente_id'] ?: null,
                ':empleado_id' => $data['empleado_id'] ?: null,
                ':estado_pedido' => $data['estado_pedido'],
                ':monto_total' => $data['monto_total'],
                ':puntos_ganados' => $data['puntos_ganados'],
                ':es_canje' => $data['es_canje'],
                ':mesa_id' => $data['mesa_id'] ?: null,
                ':notas' => $data['notas']
            ]);
            return $this->pdo->lastInsertId();
        } catch (PDOException $e) {
            error_log("Error en admin_create_pedido: " . $e->getMessage());
            return false;
        }
    }

   /**
     * ADMIN: Actualiza los datos de un pedido existente.
     * Ahora actualiza el estado correctamente.
     */
    public function admin_update_pedido($pedidoId, $data) {
        $sql = "UPDATE pedidos SET 
                    cliente_id = :cliente_id, 
                    empleado_id = :empleado_id, 
                    estado_pedido = :estado_pedido, 
                    mesa_id = :mesa_id, 
                    notas = :notas
                WHERE pedido_id = :pedido_id";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([
                ':pedido_id' => $pedidoId,
                ':cliente_id' => $data['cliente_id'] ?: null,
                ':empleado_id' => $data['empleado_id'] ?: null,
                ':estado_pedido' => $data['estado_pedido'], // Se toma el estado del array de datos
                ':mesa_id' => $data['mesa_id'] ?: null,
                ':notas' => $data['notas']
            ]);
        } catch (PDOException $e) {
            error_log("Error en admin_update_pedido: " . $e->getMessage());
            return false;
        }
    }
}