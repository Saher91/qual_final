-- Create database
CREATE DATABASE IF NOT EXISTS eduvibe;
USE eduvibe;

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Courses table
CREATE TABLE IF NOT EXISTS courses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  instructor_id INT,
  price DECIMAL(10, 2) NOT NULL,
  level VARCHAR(50),
  duration VARCHAR(50),
  category VARCHAR(100),
  image_url VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (instructor_id) REFERENCES users(id)
);

-- Enrollments table
CREATE TABLE IF NOT EXISTS enrollments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  course_id INT,
  enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  progress INT DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (course_id) REFERENCES courses(id)
);

-- Certifications table
CREATE TABLE IF NOT EXISTS certifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  price DECIMAL(10, 2) NOT NULL,
  level VARCHAR(50),
  duration VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User certifications table
CREATE TABLE IF NOT EXISTS user_certifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  certification_id INT,
  issued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NULL,
  status VARCHAR(50),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (certification_id) REFERENCES certifications(id)
);

-- Insert sample data
INSERT INTO certifications (title, description, price, level, duration) VALUES
('Python Professional Certification', 'Comprehensive certification for Python development', 4000.00, 'Advanced', '3 hours'),
('Python Data Science Certification', 'Advanced certification for data science with Python', 4000.00, 'Intermediate', '2.5 hours');

INSERT INTO courses (title, description, price, level, duration, category, image_url) VALUES
('Complete Python Development Course', 'Master Python programming from basics to advanced concepts', 899.00, 'Beginner', '12 weeks', 'Programming', 'https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&q=80&w=500'),
('UI/UX Design Masterclass', 'Learn modern UI/UX design principles and tools', 799.00, 'Intermediate', '8 weeks', 'Design', 'https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&q=80&w=500'),
('Digital Marketing Strategy', 'Master digital marketing strategies and tools', 699.00, 'Advanced', '10 weeks', 'Marketing', 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&q=80&w=500'),
('Business Analytics & Data Science', 'Learn business analytics and data science techniques', 999.00, 'Intermediate', '14 weeks', 'Business', 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&q=80&w=500');