<?php
// test_password.php - Archivo de Diagnóstico Definitivo

echo "<!DOCTYPE html><html><head><title>Test de Contraseña</title>";
echo "<style>body { font-family: sans-serif; line-height: 1.6; } pre { background-color: #f0f0f0; padding: 10px; border: 1px solid #ccc; white-space: pre-wrap; word-wrap: break-word; } .ok { color: green; font-weight: bold; } .error { color: red; font-weight: bold; }</style>";
echo "</head><body>";
echo "<h1>Diagnóstico de Verificación de Contraseña</h1>";

// --- PASO 1: Prueba de Sanidad Interna ---
// Esto verifica si la función password_verify funciona en tu servidor, sin tocar la base de datos.
echo "<h2>Paso 1: Prueba de Sanidad de PHP</h2>";
$testPassword = 'admin123';
$testHash = password_hash($testPassword, PASSWORD_BCRYPT);
$isWorking = password_verify($testPassword, $testHash);

echo "<p>Contraseña de prueba: <strong>" . htmlspecialchars($testPassword) . "</strong></p>";
echo "<p>Hash generado para la prueba:</p><pre>" . htmlspecialchars($testHash) . "</pre>";
if ($isWorking) {
    echo "<p class='ok'>RESULTADO: ¡ÉXITO! La función password_verify() funciona correctamente en tu entorno PHP.</p>";
} else {
    echo "<p class='error'>RESULTADO: ¡FALLO CRÍTICO! La función password_verify() no funciona en tu PHP. Esto es muy raro.</p>";
}
echo "<hr>";


// --- PASO 2: Conexión y Lectura de la Base de Datos ---
echo "<h2>Paso 2: Conexión y Lectura desde la Base de Datos</h2>";

// Incluimos la conexión a la base de datos
require_once __DIR__ . '/config/database.php';

// Verificamos si la variable $pdo se creó correctamente
if (!$pdo) {
    echo "<p class='error'>RESULTADO: ¡FALLO CRÍTICO! No se pudo conectar a la base de datos. Revisa tus credenciales en 'config/db_credentials.php'.</p>";
    echo "</body></html>";
    exit(); // Detenemos el script si no hay conexión
} else {
    echo "<p class='ok'>RESULTADO: Conexión a la base de datos exitosa.</p>";
}

// --- PASO 3: Obtener y Analizar los Datos del Administrador ---
echo "<h2>Paso 3: Análisis del Hash del Administrador</h2>";

$adminEmail = 'admin@cafedwasi.com';
$sql = "SELECT contrasena FROM empleados WHERE correo = ?";
$stmt = $pdo->prepare($sql);
$stmt->execute([$adminEmail]);
$usuario = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$usuario) {
    echo "<p class='error'>RESULTADO: ¡FALLO! No se encontró ningún usuario en la tabla 'empleados' con el correo: <strong>" . htmlspecialchars($adminEmail) . "</strong>.</p>";
    echo "</body></html>";
    exit();
}

$hashFromDB = $usuario['contrasena'];

echo "<p>Hash recuperado de la base de datos para '" . htmlspecialchars($adminEmail) . "':</p>";
echo "<pre>" . htmlspecialchars($hashFromDB) . "</pre>";
echo "<p>Longitud del hash recuperado: <strong>" . strlen($hashFromDB) . " caracteres</strong>.</p>";

if (strlen($hashFromDB) < 60) {
    echo "<p class='error'>¡PROBLEMA DETECTADO! La longitud del hash es menor a 60. Esto significa que la columna 'contrasena' en tu tabla 'empleados' es demasiado corta (debe ser VARCHAR(255)) y está cortando el hash.</p>";
} else {
    echo "<p class='ok'>La longitud del hash es correcta (60 o más).</p>";
}
echo "<hr>";


// --- PASO 4: La Verificación Final ---
echo "<h2>Paso 4: Verificación Final</h2>";

$passwordParaProbar = 'admin123'; // La misma contraseña que usamos en la prueba de sanidad
echo "<p>Intentando verificar la contraseña: '<strong>" . htmlspecialchars($passwordParaProbar) . "</strong>'</p>";
echo "<p>...contra el hash recuperado de la base de datos.</p>";

$verificacionFinal = password_verify($passwordParaProbar, $hashFromDB);

if ($verificacionFinal) {
    echo "<p class='ok' style='font-size: 24px;'>¡¡¡ÉXITO TOTAL!!! La contraseña y el hash coinciden.</p>";
    echo "<p>Si esto funciona, el problema debe estar en cómo los datos se transmiten desde el formulario JavaScript al controlador PHP.</p>";
} else {
    echo "<p class='error' style='font-size: 24px;'>¡¡¡FALLO EN LA VERIFICACIÓN!!! La contraseña y el hash NO coinciden.</p>";
    echo "<p>Si la longitud del hash es 60, esto podría significar que el hash en la BD no corresponde a 'admin123' (quizás por espacios en blanco o un problema de codificación), o que hay un problema con la versión de PHP.</p>";
}

echo "</body></html>";
?>

<script src="controller/AuthAPIController.php"></script>