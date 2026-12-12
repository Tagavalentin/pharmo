-- Example seed data for Pharmo Garde (Lomé).
-- Run AFTER schema.sql:  mysql -u root pharmagarde < seed.sql
-- The admin password below is a demo value — change it immediately.

INSERT INTO users (email, password_hash, role)
SELECT 'admin@pharmagarde.tg',
       '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', -- "password"
       'admin'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'admin@pharmagarde.tg');

INSERT INTO pharmacies (nom, adresse, quartier, ville, latitude, longitude, telephone, est_valide, owner_email) VALUES
('Pharmacie du Centre', 'Rue de la Paix', 'Centre', 'Lomé', 6.1319, 1.2228, '+228 22 21 00 01', 1, 'admin@pharmagarde.tg'),
('Pharmacie Saint-Joseph', 'Boulevard du 13 Janvier', 'Bè-Kpota', 'Lomé', 6.1450, 1.2100, '+228 22 21 00 02', 1, NULL),
('Pharmacie du Fleuve', 'Avenue du Fleuve', 'Nouveau Marché', 'Lomé', 6.1200, 1.2350, '+228 22 21 00 03', 1, NULL);

INSERT INTO opening_hours (pharmacy_id, jour_semaine, heure_ouverture, heure_fermeture, ferme)
SELECT p.id, d.jour, '08:00', '20:00', 0
FROM pharmacies p
JOIN (SELECT 1 AS jour UNION SELECT 2 UNION SELECT 3 UNION SELECT 4
      UNION SELECT 5 UNION SELECT 6 UNION SELECT 7) d
WHERE p.est_valide = 1;

INSERT INTO medicines (nom_commercial, dci, forme, dosage, categorie) VALUES
('Doliprane 1000', 'Paracétamol', 'Comprimé', '1000 mg', 'Antalgique'),
('Amoxicilline 500', 'Amoxicilline', 'Gélule', '500 mg', 'Antibiotique'),
('Spasfon', 'Phloroglucinol', 'Gélule', '135 mg', 'Antispasmodique');

INSERT INTO pharmacy_medicines (pharmacy_id, medicine_id, statut, quantite, prix, fiabilite, derniere_maj)
SELECT p.id, m.id, 'en stock', 50, 500, 'haute', NOW()
FROM pharmacies p
JOIN medicines m ON m.nom_commercial = 'Doliprane 1000'
WHERE p.est_valide = 1;
