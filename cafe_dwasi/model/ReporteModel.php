<?php
// model/ReporteModel.php

class ReporteModel {
    private $pdo;

    public function __construct($pdo) {
        $this->pdo = $pdo;
    }

    /**
     * Obtiene un resumen de datos clave para el panel de Visión General.
     */
    public function getDashboardSummary() {
        $summary = [];

        // 1. Ventas Totales del Día
        $stmtVentas = $this->pdo->prepare(
            "SELECT SUM(monto_total) as total FROM pedidos 
             WHERE DATE(fecha_pedido) = CURDATE() AND estado_pedido = 'entregado'"
        );
        $stmtVentas->execute();
        $summary['ventas_dia'] = $stmtVentas->fetch(PDO::FETCH_ASSOC)['total'] ?? 0;

        // 2. Número de Pedidos del Día
        $stmtPedidos = $this->pdo->prepare("SELECT COUNT(pedido_id) as total FROM pedidos WHERE DATE(fecha_pedido) = CURDATE()");
        $stmtPedidos->execute();
        $summary['pedidos_dia'] = $stmtPedidos->fetch(PDO::FETCH_ASSOC)['total'] ?? 0;

        // 3. Nuevos Clientes del Día
        $stmtClientes = $this->pdo->prepare("SELECT COUNT(cliente_id) as total FROM clientes WHERE DATE(creado_en) = CURDATE()");
        $stmtClientes->execute();
        $summary['nuevos_clientes_dia'] = $stmtClientes->fetch(PDO::FETCH_ASSOC)['total'] ?? 0;
        
        // 4. Ventas de los últimos 7 días para el gráfico
        $stmtGrafico = $this->pdo->prepare(
            "SELECT DATE(fecha_pedido) as fecha, SUM(monto_total) as total 
             FROM pedidos 
             WHERE fecha_pedido >= CURDATE() - INTERVAL 6 DAY AND estado_pedido = 'entregado'
             GROUP BY DATE(fecha_pedido) 
             ORDER BY fecha ASC"
        );
        $stmtGrafico->execute();
        $summary['ventas_semana'] = $stmtGrafico->fetchAll(PDO::FETCH_ASSOC);

        return $summary;
    }

    /**
     * Obtiene un reporte de ventas por rango de fechas y tipo de agrupación (día o semana).
     * @param string $startDate Fecha de inicio (YYYY-MM-DD)
     * @param string $endDate Fecha de fin (YYYY-MM-DD)
     * @param string $groupBy Tipo de agrupación ('day' o 'week')
     */
    public function getVentasPorRango($startDate, $endDate, $groupBy = 'day') {
        try {
            if (!$this->isValidDate($startDate) || !$this->isValidDate($endDate)) {
                throw new Exception('Fechas inválidas');
            }
            $groupClause = $groupBy === 'week' ? 'WEEK(fecha_pedido)' : 'DATE(fecha_pedido)';
            $sql = "SELECT $groupClause as periodo, SUM(monto_total) as total_ventas, COUNT(pedido_id) as num_pedidos
                    FROM pedidos
                    WHERE fecha_pedido BETWEEN :start AND :end AND estado_pedido = 'entregado'
                    GROUP BY $groupClause
                    ORDER BY periodo ASC";
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':start' => $startDate, ':end' => $endDate]);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en getVentasPorRango: " . $e->getMessage());
            throw $e;
        }
    }

    /**
     * Obtiene un reporte de popularidad de productos por rango de fechas.
     * @param string $startDate Fecha de inicio (YYYY-MM-DD)
     * @param string $endDate Fecha de fin (YYYY-MM-DD)
     */
    public function getPopularidadProductos($startDate, $endDate) {
        try {
            if (!$this->isValidDate($startDate) || !$this->isValidDate($endDate)) {
                throw new Exception('Fechas inválidas');
            }
            $sql = "SELECT pr.producto_id, pr.nombre_producto, SUM(dp.cantidad) as cantidad_total, SUM(dp.subtotal) as ingreso_total
                    FROM productos pr
                    JOIN detalles_pedidos dp ON pr.producto_id = dp.producto_id
                    JOIN pedidos p ON dp.pedido_id = p.pedido_id
                    WHERE p.fecha_pedido BETWEEN :start AND :end AND p.estado_pedido = 'entregado'
                    GROUP BY pr.producto_id, pr.nombre_producto
                    ORDER BY cantidad_total DESC
                    LIMIT 10";
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':start' => $startDate, ':end' => $endDate]);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en getPopularidadProductos: " . $e->getMessage());
            throw $e;
        }
    }

    /**
     * Obtiene un reporte de clientes registrados por rango de fechas.
     * @param string $startDate Fecha de inicio (YYYY-MM-DD)
     * @param string $endDate Fecha de fin (YYYY-MM-DD)
     */
    public function getClientesRegistrados($startDate, $endDate) {
        try {
            if (!$this->isValidDate($startDate) || !$this->isValidDate($endDate)) {
                throw new Exception('Fechas inválidas');
            }
            $sql = "SELECT DATE(creado_en) as fecha, COUNT(cliente_id) as total
                    FROM clientes
                    WHERE creado_en BETWEEN :start AND :end
                    GROUP BY DATE(creado_en)
                    ORDER BY fecha ASC";
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':start' => $startDate, ':end' => $endDate]);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en getClientesRegistrados: " . $e->getMessage());
            throw $e;
        }
    }

    /**
     * Obtiene un reporte de ventas por empleado por rango de fechas.
     * @param string $startDate Fecha de inicio (YYYY-MM-DD)
     * @param string $endDate Fecha de fin (YYYY-MM-DD)
     */
    public function getVentasPorEmpleado($startDate, $endDate) {
        $sql = "SELECT
                    CONCAT(e.nombre, ' ', e.apellido_paterno) AS nombre_completo,
                    r.nombre_rol AS rol,
                    COUNT(p.pedido_id) AS num_pedidos,
                    SUM(p.monto_total) AS total_ventas
                FROM pedidos p
                JOIN empleados e ON p.empleado_id = e.empleado_id
                LEFT JOIN roles r ON e.rol_id = r.rol_id
                WHERE p.estado_pedido = 'entregado'
                AND DATE(p.fecha_pedido) BETWEEN :start_date AND :end_date
                GROUP BY e.empleado_id, nombre_completo, r.nombre_rol
                ORDER BY total_ventas DESC";
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':start_date' => $startDate, ':end_date' => $endDate]);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en ReporteModel::getVentasPorEmpleado: " . $e->getMessage());
            return [];
        }
    }

    /**
     * Obtiene un reporte de pedidos realizados por clientes por rango de fechas.
     * @param string $startDate Fecha de inicio (YYYY-MM-DD)
     * @param string $endDate Fecha de fin (YYYY-MM-DD)
     */
     public function getPedidosPorClientes($startDate, $endDate) {
        $sql = "SELECT
                    -- Unimos nombre y apellido del cliente en una sola columna
                    CONCAT(c.nombre, ' ', c.apellido_paterno) AS nombre_completo,
                    -- Nos aseguramos de que los puntos no sean nulos
                    IFNULL(c.puntos, 0) AS puntos,
                    COUNT(p.pedido_id) AS num_pedidos,
                    SUM(p.monto_total) AS total_gastado
                FROM pedidos p
                JOIN clientes c ON p.cliente_id = c.cliente_id
                WHERE p.estado_pedido = 'entregado'
                -- Añadimos el filtro de fecha que faltaba
                AND DATE(p.fecha_pedido) BETWEEN :start_date AND :end_date
                GROUP BY c.cliente_id, nombre_completo, c.puntos
                ORDER BY total_gastado DESC";
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':start_date' => $startDate, ':end_date' => $endDate]);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en ReporteModel::getPedidosPorClientes: " . $e->getMessage());
            return [];
        }
    }
    /**
     * Obtiene un reporte de costos y ganancias por rango de fechas.
     * @param string $startDate Fecha de inicio (YYYY-MM-DD)
     * @param string $endDate Fecha de fin (YYYY-MM-DD)
     */
    public function getReporteCostosGanancias($startDate, $endDate) {
        try {
            if (!$this->isValidDate($startDate) || !$this->isValidDate($endDate)) {
                throw new Exception('Fechas inválidas');
            }
            $sql = "SELECT 
                        SUM(p.monto_total) as ingresos,
                        SUM(dp.cantidad * COALESCE(pr.costo_puntos, 0) * 0.1) as costos_estimados, -- Usar costo_puntos de productos
                        (SUM(p.monto_total) - SUM(dp.cantidad * COALESCE(pr.costo_puntos, 0) * 0.1)) as ganancia
                    FROM pedidos p
                    JOIN detalles_pedidos dp ON p.pedido_id = dp.pedido_id
                    JOIN productos pr ON dp.producto_id = pr.producto_id
                    WHERE p.fecha_pedido BETWEEN :start AND :end AND p.estado_pedido = 'entregado'";
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':start' => $startDate, ':end' => $endDate]);
            return $stmt->fetch(PDO::FETCH_ASSOC) ?: ['ingresos' => 0, 'costos_estimados' => 0, 'ganancia' => 0];
        } catch (PDOException $e) {
            error_log("Error en getReporteCostosGanancias: " . $e->getMessage());
            throw $e;
        }
    }

    // En ReporteModel.php
     /**
     * Obtiene las ventas agrupadas por hora dentro de un rango de fechas.
     */
    public function getVentasPorHora($startDate, $endDate) {
        // La vista 'ventas_por_hora' ya agrupa, aquí solo filtramos por fecha
        $sql = "SELECT HOUR(p.fecha_pedido) AS hora, COUNT(p.pedido_id) AS num_pedidos, SUM(p.monto_total) AS total_ventas
                FROM pedidos p
                WHERE p.estado_pedido = 'entregado' AND DATE(p.fecha_pedido) BETWEEN :start_date AND :end_date
                GROUP BY HOUR(p.fecha_pedido)
                ORDER BY hora ASC";
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':start_date' => $startDate, ':end_date' => $endDate]);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) { return []; }
    }

    /**
     * Obtiene un resumen de los puntos acumulados y canjeados.
     */
    public function getResumenPuntos() {
        // La vista 'resumen_transacciones_puntos' hace todo el trabajo
        $sql = "SELECT * FROM resumen_transacciones_puntos";
        try {
            $stmt = $this->pdo->query($sql);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) { return []; }
    }

    /**
     * Verifica si una fecha es válida.
     * @param string $date Fecha en formato YYYY-MM-DD
     * @return bool
     */
    private function isValidDate($date) {
        if (!$date) return false;
        try {
            new DateTime($date);
            return true;
        } catch (Exception $e) {
            return false;
        }
    }
}