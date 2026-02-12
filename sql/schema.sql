CREATE DATABASE IF NOT EXISTS ticket_app CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ticket_app;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(40) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('USER', 'ADMIN') NOT NULL DEFAULT 'USER',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tickets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  status ENUM('OPEN', 'IN_PROGRESS', 'CLOSED') NOT NULL DEFAULT 'OPEN',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_tickets_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS ticket_notes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ticket_id INT NOT NULL,
  admin_user_id INT NOT NULL,
  note TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ticket_notes_ticket FOREIGN KEY (ticket_id) REFERENCES tickets(id),
  CONSTRAINT fk_ticket_notes_admin FOREIGN KEY (admin_user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token_hash VARCHAR(64) NOT NULL,
  jti VARCHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users(id)
);

DELIMITER $$
CREATE PROCEDURE sp_create_ticket(IN p_user_id INT, IN p_title VARCHAR(120), IN p_description TEXT)
BEGIN
  INSERT INTO tickets (user_id, title, description) VALUES (p_user_id, p_title, p_description);
  SELECT id, user_id, title, description, status, created_at, updated_at FROM tickets WHERE id = LAST_INSERT_ID();
END$$

CREATE PROCEDURE sp_admin_update_status(IN p_ticket_id INT, IN p_status VARCHAR(20), IN p_admin_user_id INT, IN p_note TEXT)
BEGIN
  UPDATE tickets SET status = p_status, updated_at = NOW() WHERE id = p_ticket_id;
  IF p_note IS NOT NULL AND LENGTH(TRIM(p_note)) > 0 THEN
    INSERT INTO ticket_notes (ticket_id, admin_user_id, note) VALUES (p_ticket_id, p_admin_user_id, p_note);
  END IF;
END$$
DELIMITER ;

-- Utente applicativo con privilegi minimi (adattare host/password in produzione)
CREATE USER IF NOT EXISTS 'ticket_app_user'@'%' IDENTIFIED BY 'change_me';
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON ticket_app.* TO 'ticket_app_user'@'%';
FLUSH PRIVILEGES;
