<?php
// controller/ReporteAPIController.php

session_start();
header('Content-Type: application/json');

// Seguridad: Solo los administradores pueden ver los reportes
if (!isset($_SESSION['user_role']) || $_SESSION['user_role'] !== 'admin') {
    echo json_encode(['success' => false, 'message' => 'Acceso no autorizado.']);
    exit();
}

$basePath = __DIR__ . '/..';
require_once $basePath . '/config/database.php';
require_once $basePath . '/model/ReporteModel.php';
require_once __DIR__ . '/../config/session_handler.php';

if (!$pdo) {
    echo json_encode(['success' => false, 'message' => 'Error crítico de conexión.']);
    exit();
}

$action = $_GET['action'] ?? '';
$response = ['success' => false, 'data' => null, 'message' => ''];

try {
    $reporteModel = new ReporteModel($pdo);

    // Definimos las fechas por defecto una sola vez
    $startDate = $_GET['start_date'] ?? date('Y-m-d', strtotime('-7 days'));
    $endDate = $_GET['end_date'] ?? date('Y-m-d');
    
    if ($action === 'get_summary') {
        $response['data'] = $reporteModel->getDashboardSummary();
        $response['success'] = true;
    } 
    elseif ($action === 'get_ventas_rango') {
        $groupBy = $_GET['group_by'] ?? 'day';
        $response['data'] = $reporteModel->getVentasPorRango($startDate, $endDate, $groupBy);
        $response['success'] = true;
    } 
    elseif ($action === 'get_popularidad_productos') {
        $response['data'] = $reporteModel->getPopularidadProductos($startDate, $endDate);
        $response['success'] = true;
    } 
    elseif ($action === 'get_clientes_registrados') {
        $response['data'] = $reporteModel->getClientesRegistrados($startDate, $endDate);
        $response['success'] = true;
    } 
    elseif ($action === 'get_ventas_por_empleado') {
        $response['data'] = $reporteModel->getVentasPorEmpleado($startDate, $endDate);
        $response['success'] = true;
    } 
    elseif ($action === 'get_pedidos_por_clientes') {
        $response['data'] = $reporteModel->getPedidosPorClientes($startDate, $endDate);
        $response['success'] = true;
    } 
    elseif ($action === 'get_reporte_costos_ganancias') {
        $response['data'] = $reporteModel->getReporteCostosGanancias($startDate, $endDate);
        $response['success'] = true;
    }
    // --- NUEVAS ACCIONES INTEGRADAS ---
    elseif ($action === 'get_ventas_por_hora') {
        $response['data'] = $reporteModel->getVentasPorHora($startDate, $endDate);
        $response['success'] = true;
    } 
    elseif ($action === 'get_resumen_puntos') {
        // Este reporte no usa filtro de fecha, así que llamamos a la función sin esos parámetros
        $response['data'] = $reporteModel->getResumenPuntos();
        $response['success'] = true;
    }
    else {
        http_response_code(404);
        $response['message'] = "Acción no encontrada: " . htmlspecialchars($action);
    }

} catch (Exception $e) {
    http_response_code(500);
    $response['message'] = 'Error al procesar la solicitud: ' . $e->getMessage();
    error_log("Error en ReporteAPIController: " . $e->getMessage());
}

echo json_encode($response);
exit();