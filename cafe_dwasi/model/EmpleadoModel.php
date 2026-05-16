<?php
// model/EmpleadoModel.php

class EmpleadoModel {
    private $pdo;

    public function __construct($pdo) {
        $this->pdo = $pdo;
    }

    /**
     * Obtiene todos los empleados (activos o inactivos) junto con el nombre de su rol.
     * @param bool $activos - True para obtener activos, False para inactivos.
     */
    public function getAll($activos = true) {
        $sql = "SELECT e.*, r.nombre_rol 
                FROM empleados e
                LEFT JOIN roles r ON e.rol_id = r.rol_id
                WHERE e.esta_activo = :esta_activo
                ORDER BY e.nombre, e.apellido_paterno";
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':esta_activo' => (int)$activos]);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en EmpleadoModel::getAll: " . $e->getMessage());
            return [];
        }
    }
    
    /**
     * Busca un empleado por su correo electrónico.
     */
    public function findByEmail($email) {
        $sql = "SELECT e.*, r.nombre_rol 
                FROM empleados e 
                JOIN roles r ON e.rol_id = r.rol_id
                WHERE e.correo = :correo LIMIT 1";
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute(['correo' => $email]);
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

   /**
     * Crea un nuevo empleado de forma segura y defensiva.
     * @param array $data - Los datos del empleado que vienen del formulario.
     * @return bool|string - True si tiene éxito, o un string con el mensaje de error si falla.
     */
    public function create($data) {
        $sql = "INSERT INTO empleados (correo, contrasena, nombre, apellido_paterno, apellido_materno, rol_id, tipo_documento, documento_identidad, telefono, fecha_contratacion, horario_trabajo, esta_activo) 
                VALUES (:correo, :contrasena, :nombre, :apellido_paterno, :apellido_materno, :rol_id, :tipo_documento, :documento_identidad, :telefono, :fecha_contratacion, :horario_trabajo, 1)";
        try {
            $stmt = $this->pdo->prepare($sql);
            
            // --- LÓGICA DEFENSIVA ---
            // Usamos el operador de coalescencia nula (??) para asignar valores por defecto
            // si una clave no existe en el array $data.
            $success = $stmt->execute([
                ':correo' => $data['correo'] ?? '',
                ':contrasena' => $data['contrasena'], // La contraseña se valida en el controlador
                ':nombre' => $data['nombre'] ?? '',
                ':apellido_paterno' => $data['apellido_paterno'] ?? '',
                ':apellido_materno' => $data['apellido_materno'] ?? null,
                ':rol_id' => $data['rol_id'] ?? null,
                ':tipo_documento' => $data['tipo_documento'] ?? 'dni',
                ':documento_identidad' => $data['documento_identidad'] ?? null,
                ':telefono' => $data['telefono'] ?? null,
                ':fecha_contratacion' => !empty($data['fecha_contratacion']) ? $data['fecha_contratacion'] : date('Y-m-d'),
                ':horario_trabajo' => $data['horario_trabajo'] ?? null
            ]);
            
            return $success;

        } catch (PDOException $e) {
            error_log("Error en EmpleadoModel::create: " . $e->getMessage());
            if ($e->errorInfo[1] == 1062) {
                return "El correo electrónico o el documento de identidad ya se encuentran registrados.";
            }
            return "Ocurrió un error en la base de datos al intentar crear el empleado.";
        }
    }

    /**
     * Actualiza un empleado existente.
     * @param int $id - El ID del empleado a actualizar.
     * @param array $data - Los nuevos datos del empleado.
     */
    public function update($id, $data) {
        // Construcción dinámica para actualizar solo los campos enviados
        $campos = [];
        $parametros = [':id' => $id];

        // Lista de campos permitidos para actualizar
        $camposPermitidos = ['correo', 'nombre', 'apellido_paterno', 'apellido_materno', 'rol_id', 'tipo_documento', 'documento_identidad', 'telefono', 'fecha_contratacion', 'horario_trabajo', 'contrasena'];
        
        foreach ($camposPermitidos as $campo) {
            if (isset($data[$campo]) && $data[$campo] !== '') {
                $campos[] = "$campo = :$campo";
                $parametros[":$campo"] = $data[$campo];
            }
        }
        
        if (empty($campos)) return true; // No hay nada que actualizar

        $sql = "UPDATE empleados SET " . implode(', ', $campos) . " WHERE empleado_id = :id";
        
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute($parametros);
        } catch (PDOException $e) {
            error_log("Error en EmpleadoModel::update: " . $e->getMessage());
            return false;
        }
    }

    /**
     * Cambia el estado (activo/inactivo) de un empleado.
     * @param int $id - El ID del empleado.
     */
    public function toggleStatus($id) {
        // Usamos una subconsulta para invertir el estado actual
        $sql = "UPDATE empleados SET esta_activo = NOT esta_activo WHERE empleado_id = :id";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([':id' => $id]);
        } catch (PDOException $e) {
            error_log("Error en EmpleadoModel::toggleStatus: " . $e->getMessage());
            return false;
        }
    }

    /**
     * ADMIN: Elimina un empleado de forma permanente.
     * Esta es una operación destructiva y puede fallar por restricciones de clave foránea.
     */
    public function deletePermanente($id) {
        $sql = "DELETE FROM empleados WHERE empleado_id = :id";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([':id' => $id]);
        } catch (PDOException $e) {
            // Capturamos el error específico de restricción de clave foránea
            if ($e->errorInfo[1] == 1451) {
                // Devolvemos un mensaje de error personalizado
                return "No se puede eliminar: este empleado está asociado a uno o más pedidos.";
            }
            // Para otros errores, logueamos y devolvemos un error genérico
            error_log("Error en EmpleadoModel::deletePermanente: " . $e->getMessage());
            return false;
        }
    }

}