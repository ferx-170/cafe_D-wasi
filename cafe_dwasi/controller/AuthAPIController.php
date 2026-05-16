<?php
session_start();
header('Content-Type: application/json');

// --- ACCIONES DE SESIÓN (CHECK Y LOGOUT) ---
if (isset($_POST['action']) && in_array($_POST['action'], ['check_session', 'logout'])) {
    $action = $_POST['action'];

    if ($action === 'check_session') {
        if (isset($_SESSION['user_id']) && isset($_SESSION['user_role'])) {
            echo json_encode([
                'success' => true,
                'role' => $_SESSION['user_role'],
                'nombre' => $_SESSION['user_nombre'],
                'user_id' => $_SESSION['user_id'] // Añadido para incluir el ID
            ]);
        } else {
            echo json_encode(['success' => false, 'message' => 'Sesión no válida']);
        }
        exit();
    }

    if ($action === 'logout') {
        session_destroy();
        echo json_encode(['success' => true]);
        exit();
    }
}

// --- ACCIÓN DE LOGIN ---
$basePath = __DIR__ . '/..';
require_once $basePath . '/config/database.php';
require_once $basePath . '/model/ClienteModel.php';
require_once $basePath . '/model/EmpleadoModel.php';

if (!$pdo) {
    echo json_encode(['success' => false, 'message' => 'Error crítico de conexión.']);
    exit();
}

$action = $_POST['action'] ?? '';
$response = ['success' => false, 'message' => 'Acción no válida.'];

if ($action === 'login') {
    if (empty($_POST['correo']) || empty($_POST['contrasena'])) {
        $response['message'] = 'Por favor, ingrese correo y contraseña.';
    } else {
        $correo = $_POST['correo'];
        $contrasena = $_POST['contrasena'];

        $empleadoModel = new EmpleadoModel($pdo);
        $usuario_empleado = $empleadoModel->findByEmail($correo);

        if ($usuario_empleado) {
            if (password_verify($contrasena, $usuario_empleado['contrasena'])) {
                $response['success'] = true;
                $_SESSION['user_id'] = $usuario_empleado['empleado_id'];
                $_SESSION['user_nombre'] = $usuario_empleado['nombre'];
                
                // --- CORRECCIÓN AQUÍ ---
                // Si el rol es admin, usamos un nombre genérico. Si no, su nombre de pila.
                $nombre_a_mostrar = ($usuario_empleado['nombre_rol'] === 'administrador') ? 'Administrador' : $usuario_empleado['nombre'];
                $response['nombre'] = $nombre_a_mostrar; // Añadimos el nombre a la respuesta JSON

                $_SESSION['last_activity'] = time(); 
                
                $rolDeLaBD = strtolower($usuario_empleado['nombre_rol']);
                $rolParaFrontend = ($rolDeLaBD === 'administrador') ? 'admin' : 'empleado';
                $_SESSION['user_role'] = $rolParaFrontend;
                $response['role'] = $rolParaFrontend;
            } else {
                $response['message'] = 'Contraseña incorrecta.';
            }
        } else {
            $clienteModel = new ClienteModel($pdo);
            $usuario_cliente = $clienteModel->findByEmail($correo);

            if ($usuario_cliente) {
                if (password_verify($contrasena, $usuario_cliente['contrasena'])) {
                    $response['success'] = true;
                    $_SESSION['user_id'] = $usuario_cliente['cliente_id'];
                    $_SESSION['user_nombre'] = $usuario_cliente['nombre'];
                    $_SESSION['user_role'] = 'cliente';
                    
                    $_SESSION['last_activity'] = time();
                    // --- CORRECCIÓN AQUÍ ---
                    $response['nombre'] = $usuario_cliente['nombre']; // Añadimos el nombre del cliente a la respuesta JSON
                    $response['role'] = 'cliente';
                } else {
                    $response['message'] = 'Contraseña incorrecta.';
                }
            } else {
                $response['message'] = 'El correo electrónico no se encuentra registrado.';
            }
        }
    }
}

// --- ACCIÓN DE REGISTRO DE CLIENTE ---
if ($action === 'register_client') {
    if (empty($_POST['nombre']) || empty($_POST['correo']) || empty($_POST['contrasena']) || empty($_POST['telefono'])) {
        $response['message'] = 'Por favor, complete los campos obligatorios: nombre, correo, contraseña y teléfono.';
    } else {
        $nombre = $_POST['nombre'];
        $apellidos = $_POST['apellidos'] ?? '';
        $correo = $_POST['correo'];
        $telefono = $_POST['telefono'];
        $contrasena = password_hash($_POST['contrasena'], PASSWORD_DEFAULT);

        // Separar apellidos
        $apellidos_array = array_filter(explode(' ', trim($apellidos)));
        $apellido_paterno = !empty($apellidos_array[0]) ? $apellidos_array[0] : null;
        $apellido_materno = !empty($apellidos_array[1]) ? $apellidos_array[1] : null;

        $clienteModel = new ClienteModel($pdo);
        $existingClient = $clienteModel->findByEmail($correo);

        if ($existingClient) {
            $response['message'] = 'El correo electrónico ya está registrado.';
        } else {
            $result = $clienteModel->create([
                'nombre' => $nombre,
                'apellido_paterno' => $apellido_paterno,
                'apellido_materno' => $apellido_materno,
                'correo' => $correo,
                'telefono' => $telefono,
                'contrasena' => $contrasena
            ]);

            if ($result === true) {
                $response['success'] = true;
                $response['message'] = 'Cliente registrado exitosamente.';
            } else {
                $response['message'] = 'Error al registrar el cliente. Intente de nuevo. Detalle: ' . (is_string($result) ? $result : 'Error desconocido');
                error_log("Error al registrar cliente $correo: " . (is_string($result) ? $result : 'Sin detalle'));
            }
        }
    }
}

echo json_encode($response);
exit();