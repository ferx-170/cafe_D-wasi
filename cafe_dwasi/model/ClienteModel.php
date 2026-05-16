<?php
class ClienteModel {
    private $pdo;

    public function __construct($pdo) {
        $this->pdo = $pdo;
    }

    public function findByEmail($email) {
        $stmt = $this->pdo->prepare("SELECT * FROM clientes WHERE correo = :correo LIMIT 1");
        $stmt->execute(['correo' => $email]);
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

    public function create($data) {
        try {
            $sql = "INSERT INTO clientes (nombre, apellido_paterno, apellido_materno, correo, telefono, contrasena) VALUES (:nombre, :apellido_paterno, :apellido_materno, :correo, :telefono, :contrasena)";
            $stmt = $this->pdo->prepare($sql);
            $success = $stmt->execute([
                'nombre' => $data['nombre'],
                'apellido_paterno' => $data['apellido_paterno'],
                'apellido_materno' => $data['apellido_materno'],
                'correo' => $data['correo'],
                'telefono' => $data['telefono'],
                'contrasena' => $data['contrasena']
            ]);
            return $success ? true : $stmt->errorInfo()[2]; // Devuelve true o el mensaje de error
        } catch (PDOException $e) {
            return $e->getMessage();
        }
    }


    public function getActive() {
        try {
            $sql = "SELECT cliente_id, correo, nombre, apellido_paterno, apellido_materno, telefono, puntos, esta_activo, creado_en
                    FROM clientes
                    WHERE esta_activo = 1";
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute();
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en getActive: " . $e->getMessage());
            throw $e;
        }
    }

    public function getInactive() {
        try {
            $sql = "SELECT cliente_id, correo, nombre, apellido_paterno, apellido_materno, telefono, puntos, esta_activo, creado_en
                    FROM clientes
                    WHERE esta_activo = 0";
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute();
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en getInactive: " . $e->getMessage());
            throw $e;
        }
    }

    public function getById($id) {
        try {
            $sql = "SELECT cliente_id, correo, nombre, apellido_paterno, apellido_materno, telefono, puntos, esta_activo, creado_en
                    FROM clientes
                    WHERE cliente_id = :id";
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':id' => $id]);
            $cliente = $stmt->fetch(PDO::FETCH_ASSOC);
            return $cliente ?: null;
        } catch (PDOException $e) {
            error_log("Error en getById: " . $e->getMessage());
            throw $e;
        }
    }

    

    public function update($id, $data) {
        try {
            $sql = "UPDATE clientes SET correo = :correo, contrasena = :contrasena, nombre = :nombre, apellido_paterno = :apellido_paterno, apellido_materno = :apellido_materno, telefono = :telefono, puntos = :puntos, esta_activo = :esta_activo WHERE cliente_id = :id";
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([
                ':id' => $id,
                ':correo' => $data['correo'],
                ':contrasena' => password_hash($data['contrasena'], PASSWORD_DEFAULT),
                ':nombre' => $data['nombre'],
                ':apellido_paterno' => $data['apellido_paterno'],
                ':apellido_materno' => $data['apellido_materno'] ?? null,
                ':telefono' => $data['telefono'] ?? null,
                ':puntos' => $data['puntos'] ?? 0,
                ':esta_activo' => $data['esta_activo'] ?? 1
            ]);
        } catch (PDOException $e) {
            error_log("Error en update: " . $e->getMessage());
            throw $e;
        }
    }

    public function delete($id) {
        try {
            $sql = "UPDATE clientes SET esta_activo = 0 WHERE cliente_id = :id";
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':id' => $id]);
        } catch (PDOException $e) {
            error_log("Error en delete: " . $e->getMessage());
            throw $e;
        }
    }

    
    // ===================================================================
    // MÉTODOS PARA EL PERFIL DEL CLIENTE
    // ===================================================================

    /**
     * CLIENTE: Actualiza los datos de su propio perfil.
     * No permite cambiar correo, puntos, estado o contraseña.
     */
    public function clien_update_profile($id, $nombre, $apellido_paterno, $apellido_materno, $telefono) {
        $sql = "UPDATE clientes 
                SET nombre = :nombre, apellido_paterno = :apellido_paterno, 
                    apellido_materno = :apellido_materno, telefono = :telefono
                WHERE cliente_id = :id";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([
                ':id' => $id,
                ':nombre' => $nombre,
                ':apellido_paterno' => $apellido_paterno,
                ':apellido_materno' => $apellido_materno,
                ':telefono' => $telefono
            ]);
        } catch (PDOException $e) {
            error_log("Error en clien_update_profile: " . $e->getMessage());
            return false;
        }
    }

    /**
     * CLIENTE: Actualiza su propia contraseña.
     * Requiere la contraseña actual para verificarla antes de cambiar.
     */
    public function clien_update_password($id, $current_password, $new_password) {
        try {
            // 1. Obtener la contraseña hasheada actual del cliente
            $stmt_get = $this->pdo->prepare("SELECT contrasena FROM clientes WHERE cliente_id = :id");
            $stmt_get->execute([':id' => $id]);
            $cliente = $stmt_get->fetch(PDO::FETCH_ASSOC);

            if (!$cliente) {
                return "Usuario no encontrado.";
            }

            // 2. Verificar que la contraseña actual proporcionada coincida
            if (!password_verify($current_password, $cliente['contrasena'])) {
                return "La contraseña actual es incorrecta.";
            }

            // 3. Si coincide, hashear y actualizar la nueva contraseña
            $new_hashed_password = password_hash($new_password, PASSWORD_DEFAULT);
            $stmt_update = $this->pdo->prepare("UPDATE clientes SET contrasena = :contrasena WHERE cliente_id = :id");
            
            if ($stmt_update->execute([':contrasena' => $new_hashed_password, ':id' => $id])) {
                return true; // Éxito
            } else {
                return "Error al actualizar la contraseña.";
            }

        } catch (PDOException $e) {
            error_log("Error en clien_update_password: " . $e->getMessage());
            return "Error de base de datos.";
        }
    }

        public function clien_ajustar_puntos($clienteId, $puntosAjuste) {
        $sql = "UPDATE clientes SET puntos = puntos + ? WHERE cliente_id = ?";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([$puntosAjuste, $clienteId]);
        } catch (PDOException $e) {
            error_log("Error al ajustar puntos: " . $e->getMessage());
            return false;
        }
        
    }


    // En model/ClienteModel.php, al final de la clase

    // ===================================================================
    // MÉTODOS PARA LA GESTIÓN DEL ADMINISTRADOR
    // ===================================================================

    /**
     * ADMIN: Crea un nuevo cliente desde el panel de administración.
     * Es similar a la función 'create' pero adaptada para recibir un array de datos.
     */
    public function admin_create_cliente($data) {
        $sql = "INSERT INTO clientes (nombre, apellido_paterno, apellido_materno, correo, telefono, contrasena, puntos, esta_activo) 
                VALUES (:nombre, :apellido_paterno, :apellido_materno, :correo, :telefono, :contrasena, :puntos, :esta_activo)";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([
                ':nombre' => $data['nombre'],
                ':apellido_paterno' => $data['apellido_paterno'],
                ':apellido_materno' => $data['apellido_materno'] ?? null,
                ':correo' => $data['correo'],
                ':telefono' => $data['telefono'] ?? null,
                ':contrasena' => password_hash($data['contrasena'], PASSWORD_DEFAULT),
                ':puntos' => $data['puntos'] ?? 0,
                ':esta_activo' => $data['esta_activo'] ?? 1
            ]);
        } catch (PDOException $e) {
            error_log("Error en admin_create_cliente: " . $e->getMessage());
            if ($e->errorInfo[1] == 1062) {
                return "El correo electrónico ya está registrado.";
            }
            return "Error en la base de datos.";
        }
    }

    /**
     * ADMIN: Actualiza los datos completos de un cliente, incluyendo puntos y estado.
     */
    public function admin_update_cliente($id, $data) {
        // Construimos la consulta dinámicamente para no actualizar la contraseña si no se proporciona.
        $campos = [
            'nombre = :nombre',
            'apellido_paterno = :apellido_paterno',
            'apellido_materno = :apellido_materno',
            'correo = :correo',
            'telefono = :telefono',
            'puntos = :puntos',
            'esta_activo = :esta_activo'
        ];
        $parametros = [
            ':id' => $id,
            ':nombre' => $data['nombre'],
            ':apellido_paterno' => $data['apellido_paterno'],
            ':apellido_materno' => $data['apellido_materno'] ?? null,
            ':correo' => $data['correo'],
            ':telefono' => $data['telefono'] ?? null,
            ':puntos' => $data['puntos'] ?? 0,
            ':esta_activo' => $data['esta_activo'] ?? 1
        ];

        // Solo añadimos la actualización de contraseña si se proporcionó una nueva.
        if (!empty($data['contrasena'])) {
            $campos[] = 'contrasena = :contrasena';
            $parametros[':contrasena'] = password_hash($data['contrasena'], PASSWORD_DEFAULT);
        }

        $sql = "UPDATE clientes SET " . implode(', ', $campos) . " WHERE cliente_id = :id";
        
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute($parametros);
        } catch (PDOException $e) {
            error_log("Error en admin_update_cliente: " . $e->getMessage());
            return false;
        }
    }

    /**
     * ADMIN: Cambia el estado (activo/inactivo) de un cliente.
     */
    public function admin_toggle_status($id) {
        $sql = "UPDATE clientes SET esta_activo = NOT esta_activo WHERE cliente_id = :id";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([':id' => $id]);
        } catch (PDOException $e) {
            error_log("Error en admin_toggle_status: " . $e->getMessage());
            return false;
        }
    }

     /**
     * ADMIN: Elimina un cliente de forma permanente.
     * Esta es una operación destructiva y puede fallar por restricciones de clave foránea.
     */
    public function admin_delete_permanente($id) {
        // La restricción ON DELETE en la tabla transacciones_puntos podría estar en SET NULL,
        // pero los pedidos del cliente permanecerán. La BD debería prevenir esto.
        $sql = "DELETE FROM clientes WHERE cliente_id = :id";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([':id' => $id]);
        } catch (PDOException $e) {
            // Capturamos el error específico de restricción de clave foránea (código 1451)
            if ($e->errorInfo[1] == 1451) {
                return "No se puede eliminar: este cliente está asociado a pedidos o transacciones de puntos.";
            }
            error_log("Error en ClienteModel::admin_delete_permanente: " . $e->getMessage());
            return "Ocurrió un error en la base de datos.";
        }
    }

    
}