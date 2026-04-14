-- ============================================================
-- MediLib - Script SQL FINAL (sans erreur)
-- ============================================================

DROP DATABASE IF EXISTS PFAdb;
CREATE DATABASE PFAdb
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE PFAdb;

-- ============================================================
-- TABLE: medecins
-- ============================================================
CREATE TABLE medecins (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nom         VARCHAR(100) NOT NULL,
  prenom      VARCHAR(100) NOT NULL,
  email       VARCHAR(150) NOT NULL UNIQUE,
  password    VARCHAR(255) NOT NULL,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: patients
-- ============================================================
CREATE TABLE patients (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  medecin_id   INT NOT NULL,
  nom          VARCHAR(100) NOT NULL,
  prenom       VARCHAR(100) NOT NULL,
  date_nais    DATE DEFAULT NULL,
  sexe         ENUM('m','f','autre') DEFAULT 'm',
  derniere_visite DATE DEFAULT NULL,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (medecin_id) REFERENCES medecins(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: rendez_vous
-- ============================================================
CREATE TABLE rendez_vous (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  patient_id   INT NOT NULL,
  medecin_id   INT NOT NULL,
  date_rdv     DATE NOT NULL,
  heure        TIME NOT NULL,
  statut       ENUM('upcoming','completed','cancelled') DEFAULT 'upcoming',
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (medecin_id) REFERENCES medecins(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- TABLE: seances
-- ============================================================
CREATE TABLE seances (
  id                    INT AUTO_INCREMENT PRIMARY KEY,
  rendez_vous_id        INT NOT NULL,
  patient_id            INT NOT NULL,
  medecin_id            INT NOT NULL,
  date_seance           DATETIME DEFAULT CURRENT_TIMESTAMP,
  duree_seance          INT DEFAULT NULL,
  historique_parametres JSON DEFAULT NULL,
  created_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (rendez_vous_id) REFERENCES rendez_vous(id) ON DELETE RESTRICT,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (medecin_id) REFERENCES medecins(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- DONNÉES DE TEST (SANS DUPLICATION)
-- ============================================================

INSERT INTO medecins (nom, prenom, email, password)
VALUES ('Admin', 'Dr.', 'admin@medilib.fr',
'$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi')
ON DUPLICATE KEY UPDATE nom = VALUES(nom);

INSERT INTO patients (medecin_id, nom, prenom, date_nais, sexe, derniere_visite) VALUES
(1, 'Ben Ali',  'Mohsen', '1975-06-15', 'm', '2026-03-10'),
(1, 'Belaid',   'Aliya',  '1998-11-22', 'f', '2026-02-05'),
(1, 'El Faz',   'Abdel',  '1955-01-08', 'm', '2025-12-12');

INSERT INTO rendez_vous (patient_id, medecin_id, date_rdv, heure, statut) VALUES
(1, 1, CURDATE(), '10:00:00', 'upcoming'),
(2, 1, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:30:00', 'upcoming'),
(3, 1, DATE_SUB(CURDATE(), INTERVAL 1 DAY), '09:15:00', 'completed');