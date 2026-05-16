<?php
class CategoriaModel {
    private $pdo;

    public function __construct($pdo) {
        $this->pdo = $pdo;
    }

    public function getAll() {
        $stmt = $this->pdo->prepare("SELECT * FROM categorias");
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function getById($id) {
        $stmt = $this->pdo->prepare("SELECT * FROM categorias WHERE categoria_id = ?");
        $stmt->execute([$id]);
        return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    public function create($nombre, $descripcion) {
        $stmt = $this->pdo->prepare("INSERT INTO categorias (nombre_categoria, descripcion) VALUES (?, ?)");
        return $stmt->execute([$nombre, $descripcion]);
    }

    public function update($id, $nombre, $descripcion) {
        $stmt = $this->pdo->prepare("UPDATE categorias SET nombre_categoria = ?, descripcion = ? WHERE categoria_id = ?");
        return $stmt->execute([$nombre, $descripcion, $id]);
    }

    public function delete($id) {
        $stmt = $this->pdo->prepare("DELETE FROM categorias WHERE categoria_id = ?");
        return $stmt->execute([$id]);
    }
}