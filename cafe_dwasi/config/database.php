<?php
// config/database.php (Versión SIN Composer)

// 1. Cargar las credenciales desde nuestro archivo PHP seguro.
// La función 'require_once' carga el archivo y 'return' nos da el array.
$credentials = require_once __DIR__ . '/db_credentials.php';

// 2. Asignar las credenciales a variables para mayor claridad.
$db_host = $credentials['host'];
$db_name = $credentials['name'];
$db_user = $credentials['user'];
$db_pass = $credentials['pass'];

// Declaramos la variable $pdo que usaremos en los controladores.
$pdo = null;

try {
    // 3. Crear la instancia de la conexión PDO (esto no cambia).
    $pdo = new PDO("mysql:host=$db_host;dbname=$db_name;charset=utf8", $db_user, $db_pass);
    
    // 4. Configurar PDO para que lance excepciones en caso de error.
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

} catch (PDOException $e) {
    // Si la conexión falla, detenemos todo y mostramos un error genérico.
    http_response_code(500); // Internal Server Error
    die(json_encode(['success' => false, 'message' => 'Error de conexión a la base de datos.']));
}

// ¡Listo! Ahora el proyecto funciona sin Composer.
?>