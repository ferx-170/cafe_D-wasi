<?php
// model/TransaccionPuntosModel.php
class TransaccionPuntosModel {
    private $pdo;
    public function __construct($pdo) { $this->pdo = $pdo; }
    public function registrar_transaccion($clienteId, $pedidoId, $tipo, $puntos, $descripcion) {
        $sql = "INSERT INTO transacciones_puntos (cliente_id, pedido_id, tipo_transaccion, puntos, descripcion) VALUES (?, ?, ?, ?, ?)";
        try {
            $stmt = $this->pdo->prepare($sql);
            return $stmt->execute([$clienteId, $pedidoId, $tipo, $puntos, $descripcion]);
        } catch (PDOException $e) {
            error_log("Error al registrar transacción de puntos: " . $e->getMessage());
            return false;
        }
    }
}