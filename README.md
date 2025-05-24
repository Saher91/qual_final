# EduVibe Learning Platform

## MySQL Database Setup

This project uses MySQL for authentication. Follow these steps to set up the database:

1. Make sure you have MySQL installed and running on your system.

2. Create a database named `eduvibe`:
```sql
CREATE DATABASE eduvibe;
```

3. Use the database:
```sql
USE eduvibe;
```

4. Create the users table:
```sql
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'student'
);
```

5. (Optional) Insert sample users:
```sql
INSERT INTO users (full_name, email, password, role) 
VALUES 
('Saher Student', 'saher@saher.edu.eg', 'sahersaher', 'student'),
('Saher Student 2', 'saher2@saher.edu.eg', 'sahersaher', 'student'),
('Saher Admin', 'saheradmin@saher.edu.eg', 'sahersaher', 'admin');
```

Note: In a production environment, you should use hashed passwords instead of plain text.

## Setup Instructions

1. Install dependencies:
```bash
npm install
```

2. Start the backend server:
```bash
cd server
npm install
npm run dev
```

3. Start the frontend:
```bash
npm run dev
```

4. Open your browser and navigate to `http://localhost:5173` (or the port shown in your terminal)

## Authentication

The application now supports:
- User registration
- User login
- Role-based access (admin/student)

All authentication data is stored in the MySQL database.

# Qualification Exam System

A web-based system for administering qualification exams with coding challenges.

## Database Setup (New!)

The system now uses a SQLite database to store exam questions. To set up the database:

1. Ensure the CSV files are in the correct location:
   ```
   src/pages/Final_data_questions_102/*.csv
   ```

2. Run the database setup script:
   ```
   cd src/db
   chmod +x setup_database.sh
   ./setup_database.sh
   ```
   
   Or manually run the initialization:
   ```
   python src/db/init_database.py
   python src/db/check_database.py
   ```

3. Start the backend server:
   ```
   python src/pages/app.py
   ```

## Directory Structure

- `src/db/` - Database scripts and files
  - `init_database.py` - Creates the SQLite database and imports questions from CSV files
  - `check_database.py` - Checks the status of the database
  - `exam_questions.sqlite` - The SQLite database file (created by init_database.py)
  - `setup_database.sh` - Shell script to guide through the database setup process

- `src/config/` - Configuration settings
  - `exam_config.py` - Exam and question configuration settings

- `src/services/` - Core service modules
  - `QuestionService.py` - Service for retrieving questions from the database
  - `ExamGenerator.py` - Service for generating exams with appropriate question distribution

- `src/pages/` - Application pages and routes
  - `app.py` - Main Flask application with API routes
  - `Final_data_questions_102/` - Directory containing CSV files with questions

## Features

- Stores exam questions in a SQLite database for better performance and reliability
- Supports multiple question types (Complete Code, Debug, Trace and Find Output)
- Maintains topic distribution across question types
- Validates database and questions on startup
- Provides detailed error reporting and diagnostics
- Ensures proper question distribution based on configuration settings

## API Endpoints

- `/api/check-database` - Checks the database status
- `/api/check-questions` - Validates question availability and distribution
- `/api/generate-test` - Generates a new exam with properly distributed questions
- `/api/execute-code` - Executes and evaluates code submissions

## Requirements

- Python 3.6+
- Flask
- pandas (for CSV processing)
- sqlite3 