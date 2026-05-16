<?php
// model/ConfiguracionModel.php

class ConfiguracionModel {
    private $pdo;

    public function __construct($pdo) {
        $this->pdo = $pdo;
    }

    /**
     * Obtiene el valor de una clave de configuración específica.
     * Esta función se mantiene por compatibilidad con otras partes del sistema.
     * 
     * @param string $clave La clave a buscar (ej. 'tasa_puntos').
     * @return string|null El valor de la configuración o null si no se encuentra.
     */
    public function getValor($clave) {
        $sql = "SELECT valor_configuracion FROM configuraciones WHERE clave_configuracion = :clave LIMIT 1";
        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute([':clave' => $clave]);
            $result = $stmt->fetch(PDO::FETCH_ASSOC);
            return $result ? $result['valor_configuracion'] : null;
        } catch (PDOException $e) {
            error_log("Error en ConfiguracionModel::getValor(): " . $e->getMessage());
            return null;
        }
    }

    // ===================================================================
    // --- NUEVAS FUNCIONES PARA EL PANEL DE CONFIGURACIÓN DEL ADMIN ---
    // ===================================================================

    /**
     * Obtiene todas las configuraciones de la base de datos.
     * Usado por el panel de configuración para poblar el formulario.
     * 
     * @return array Lista de todas las configuraciones.
     */
    public function getAll() {
        $sql = "SELECT clave_configuracion, valor_configuracion FROM configuraciones";
        try {
            $stmt = $this->pdo->query($sql);
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            error_log("Error en ConfiguracionModel::getAll: " . $e->getMessage());
            return []; // Devuelve un array vacío en caso de error
        }
    }

    /**
     * Actualiza el valor de una clave de configuración específica.
     * Usado por el panel de configuración para guardar los cambios.
     * 
     * @param string $clave La clave a actualizar (ej. 'tiempo_sesion').
     * @param string $valor El nuevo valor.
     * @return bool True si tuvo éxito, false si falló.
     */
    public function updateValor($clave, $valor) {
        $sql = "UPDATE configuraciones SET valor_configuracion = :valor, actualizado_en = NOW() WHERE clave_configuracion = :clave";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([
                ':valor' => $valor,
                ':clave' => $clave
            ]);
        } catch (PDOException $e) {
            error_log("Error en ConfiguracionModel::updateValor: " . $e->getMessage());
            return false;
        }
    }
}