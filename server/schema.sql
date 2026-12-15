CREATE DATABASE IF NOT EXISTS bikebuddy; USE bikebuddy;
CREATE TABLE users(id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL, email VARCHAR(120) NOT NULL UNIQUE,
 phone VARCHAR(15) NOT NULL UNIQUE, password_hash VARCHAR(100) NOT NULL, city VARCHAR(80), is_rider BOOLEAN DEFAULT FALSE);
CREATE TABLE bikes(id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, model VARCHAR(100) NOT NULL, reg_no VARCHAR(20) NOT NULL UNIQUE,
 type VARCHAR(30), cc INT, helmet BOOLEAN DEFAULT FALSE, pillion BOOLEAN NOT NULL, verification ENUM('unverified','verified') DEFAULT 'unverified',
 FOREIGN KEY(user_id) REFERENCES users(id), CHECK(pillion=1));
CREATE TABLE rides(id INT AUTO_INCREMENT PRIMARY KEY, rider_id INT NOT NULL, bike_id INT NOT NULL, src VARCHAR(80) NOT NULL, dest VARCHAR(80) NOT NULL,
 pickup VARCHAR(150) NOT NULL, drop_at VARCHAR(150) NOT NULL, ride_date DATE NOT NULL, ride_time TIME NOT NULL, price DECIMAL(8,2) NOT NULL CHECK(price>0),
 hours DECIMAL(4,2) NOT NULL, notes VARCHAR(500), seats TINYINT NOT NULL DEFAULT 1 CHECK(seats BETWEEN 0 AND 1), status ENUM('open','cancelled') DEFAULT 'open',
 FOREIGN KEY(rider_id) REFERENCES users(id), FOREIGN KEY(bike_id) REFERENCES bikes(id), INDEX(ride_date,src,dest));
CREATE TABLE bookings(id INT AUTO_INCREMENT PRIMARY KEY, ride_id INT NOT NULL, passenger_id INT NOT NULL, pickup VARCHAR(150) NOT NULL,
 status ENUM('Pending','Accepted','Rejected','Cancelled','Completed') DEFAULT 'Pending',
 FOREIGN KEY(ride_id) REFERENCES rides(id), FOREIGN KEY(passenger_id) REFERENCES users(id));
CREATE TABLE reviews(id INT AUTO_INCREMENT PRIMARY KEY, booking_id INT NOT NULL, author_id INT NOT NULL, rating TINYINT NOT NULL CHECK(rating BETWEEN 1 AND 5),
 comment VARCHAR(500), UNIQUE(booking_id,author_id), FOREIGN KEY(booking_id) REFERENCES bookings(id), FOREIGN KEY(author_id) REFERENCES users(id));
CREATE TABLE notifications(id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, message VARCHAR(255) NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id));
