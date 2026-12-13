CREATE DATABASE IF NOT EXISTS pharmo
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE pharmo;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'user') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pharmacies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(255) NOT NULL,
  adresse VARCHAR(255) NULL,
  quartier VARCHAR(255) NULL,
  ville VARCHAR(255) NOT NULL DEFAULT 'Lomé',
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  telephone VARCHAR(50) NULL,
  est_valide TINYINT(1) NOT NULL DEFAULT 0,
  owner_email VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS opening_hours (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pharmacy_id INT NOT NULL,
  jour_semaine TINYINT NOT NULL,
  heure_ouverture VARCHAR(5) NULL,
  heure_fermeture VARCHAR(5) NULL,
  ferme TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_hours_pharmacy FOREIGN KEY (pharmacy_id)
    REFERENCES pharmacies(id) ON DELETE CASCADE,
  INDEX idx_hours_pharmacy (pharmacy_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS duty_schedules (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pharmacy_id INT NOT NULL,
  date_debut DATE NOT NULL,
  date_fin DATE NOT NULL,
  CONSTRAINT fk_duty_pharmacy FOREIGN KEY (pharmacy_id)
    REFERENCES pharmacies(id) ON DELETE CASCADE,
  INDEX idx_duty_pharmacy (pharmacy_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS medicines (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom_commercial VARCHAR(255) NOT NULL,
  dci VARCHAR(255) NOT NULL,
  forme VARCHAR(255) NULL,
  dosage VARCHAR(255) NULL,
  categorie VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pharmacy_medicines (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pharmacy_id INT NOT NULL,
  medicine_id INT NOT NULL,
  statut ENUM('en stock', 'stock faible', 'rupture') NOT NULL DEFAULT 'en stock',
  quantite DECIMAL(12,2) NULL,
  prix DECIMAL(12,2) NULL,
  fiabilite ENUM('haute', 'moyenne', 'faible') NOT NULL DEFAULT 'haute',
  derniere_maj DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_pharmacy_medicine (pharmacy_id, medicine_id),
  CONSTRAINT fk_pm_pharmacy FOREIGN KEY (pharmacy_id)
    REFERENCES pharmacies(id) ON DELETE CASCADE,
  CONSTRAINT fk_pm_medicine FOREIGN KEY (medicine_id)
    REFERENCES medicines(id) ON DELETE CASCADE,
  INDEX idx_pm_medicine (medicine_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pharmacy_id INT NOT NULL,
  medicine_id INT NULL,
  type ENUM('stock_incorrect', 'pharmacie_fermee', 'coordonnees_incorrectes', 'autre')
    NOT NULL DEFAULT 'stock_incorrect',
  commentaire VARCHAR(500) NULL,
  statut ENUM('en_attente', 'valide', 'rejete') NOT NULL DEFAULT 'en_attente',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_reports_pharmacy (pharmacy_id, created_at),
  CONSTRAINT fk_report_pharmacy FOREIGN KEY (pharmacy_id)
    REFERENCES pharmacies(id) ON DELETE CASCADE,
  CONSTRAINT fk_report_medicine FOREIGN KEY (medicine_id)
    REFERENCES medicines(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS stock_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pharmacy_id INT NOT NULL,
  medicine_id INT NOT NULL,
  statut VARCHAR(20) NOT NULL,
  quantite DECIMAL(12,2) NULL,
  prix DECIMAL(12,2) NULL,
  changed_by VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sh_pharmacy (pharmacy_id, created_at),
  CONSTRAINT fk_sh_pharmacy FOREIGN KEY (pharmacy_id)
    REFERENCES pharmacies(id) ON DELETE CASCADE,
  CONSTRAINT fk_sh_medicine FOREIGN KEY (medicine_id)
    REFERENCES medicines(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  pharmacy_id INT NULL,
  type VARCHAR(50) NOT NULL,
  message VARCHAR(500) NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_user (user_id, is_read, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_pharmacy FOREIGN KEY (pharmacy_id)
    REFERENCES pharmacies(id) ON DELETE SET NULL
) ENGINE=InnoDB;
