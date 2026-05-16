<?php
// model/MesaModel.php

class MesaModel {
    private $pdo;

    public function __construct($pdo) {
        $this->pdo = $pdo;
    }

    /**
     * Obtiene todas las mesas, ordenando las activas primero.
     */
    public function getAll() {
        $sql = "SELECT * FROM mesas ORDER BY esta_activa DESC, numero_mesa ASC";
        try {
            $stmt = $this->pdo->query($sql);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en MesaModel::getAll: " . $e->getMessage());
            return [];
        }
    }

    /**
     * Crea una nueva mesa.
     */
    public function create($numero_mesa, $descripcion) {
        $sql = "INSERT INTO mesas (numero_mesa, descripcion, esta_activa) VALUES (:numero_mesa, :descripcion, 1)";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([
                ':numero_mesa' => $numero_mesa,
                ':descripcion' => $descripcion
            ]);
        } catch (PDOException $e) {
            error_log("Error en MesaModel::create: " . $e->getMessage());
            if ($e->errorInfo[1] == 1062) { // Error de entrada duplicada
                return "El número de mesa ya existe.";
            }
            return "Error al crear la mesa.";
        }
    }

    /**
     * Actualiza una mesa existente.
     */
    public function update($id, $numero_mesa, $descripcion) {
        $sql = "UPDATE mesas SET numero_mesa = :numero_mesa, descripcion = :descripcion WHERE mesa_id = :id";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([
                ':id' => $id,
                ':numero_mesa' => $numero_mesa,
                ':descripcion' => $descripcion
            ]);
        } catch (PDOException $e) {
            error_log("Error en MesaModel::update: " . $e->getMessage());
            if ($e->errorInfo[1] == 1062) {
                return "El número de mesa ya está en uso por otra mesa.";
            }
            return "Error al actualizar la mesa.";
        }
    }

    /**
     * Cambia el estado (activa/inactiva) de una mesa.
     */
    public function toggleStatus($id) {
        $sql = "UPDATE mesas SET esta_activa = NOT esta_activa WHERE mesa_id = :id";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([':id' => $id]);
        } catch (PDOException $e) {
            error_log("Error en MesaModel::toggleStatus: " . $e->getMessage());
            return false;
        }
    }
}