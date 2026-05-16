<?php
// config/session_handler.php

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// Esta lógica solo se aplica si un usuario ya ha iniciado sesión.
if (isset($_SESSION['user_id'])) {
    
    // Incluimos la conexión y el modelo de configuración
    require_once __DIR__ . '/database.php';
    require_once __DIR__ . '/../model/ConfiguracionModel.php';

    if (isset($pdo)) {
        $configModel = new ConfiguracionModel($pdo);
        
        // Obtenemos el tiempo de inactividad permitido desde la base de datos (en minutos)
        $tiempo_sesion_minutos = (int)$configModel->getValor('tiempo_sesion');
        
        // Si no hay un valor válido, usamos 30 minutos por defecto.
        if ($tiempo_sesion_minutos <= 0) {
            $tiempo_sesion_minutos = 30;
        }
        
        $tiempo_maximo_inactividad = $tiempo_sesion_minutos * 60; // Convertir a segundos

        // Comprobamos si ha pasado el tiempo máximo de inactividad
        if (isset($_SESSION['last_activity']) && (time() - $_SESSION['last_activity'] > $tiempo_maximo_inactividad)) {
            // Si ha pasado el tiempo, destruimos la sesión
            session_unset();
            session_destroy();
            
            // Enviamos una respuesta JSON de error de sesión y terminamos la ejecución
            http_response_code(401); // 401 Unauthorized
            echo json_encode(['success' => false, 'message' => 'Tu sesión ha expirado por inactividad.']);
            exit();
        }
    }
    
    // Si la sesión es válida, actualizamos la marca de tiempo de la última actividad.
    $_SESSION['last_activity'] = time();
}