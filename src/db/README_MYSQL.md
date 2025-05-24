# MySQL Database Setup

This project now uses MySQL for database storage rather than SQLite. Follow these steps to set up your MySQL database.

## Prerequisites

1. MySQL server (version 5.7 or higher) installed and running
2. Python 3.6 or higher with the following packages:
   - mysql-connector-python
   - pandas
   - flask
   - flask-cors

You can install the required Python packages with:

```bash
pip install mysql-connector-python pandas flask flask-cors
```

## Setup Instructions

### 1. MySQL Configuration

By default, the application will try to connect to MySQL with these parameters:

- Host: localhost
- Port: 3306
- User: root
- Password: (empty)
- Database: eduvibe

If you need to modify these settings, edit the `src/config/db_config.py` file.

### 2. Create the Database

You need to create the MySQL database before running the application. You can:

**Option 1:** Run the database initializer script:

```bash
python src/db/init_database.py
```

This script will:
- Create the database if it doesn't exist
- Create the required tables
- Import questions from CSV files

**Option 2:** Manually create the database with SQL:

```sql
CREATE DATABASE IF NOT EXISTS eduvibe;
USE eduvibe;

CREATE TABLE IF NOT EXISTS questions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    course_id VARCHAR(50) NOT NULL,
    language VARCHAR(50) NOT NULL,
    topic VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    question_type VARCHAR(100) NOT NULL,
    question TEXT NOT NULL,
    solution TEXT NOT NULL,
    test_case_1 TEXT,
    test_case_2 TEXT,
    test_case_3 TEXT,
    test_case_4 TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_course_id ON questions (course_id);
CREATE INDEX idx_topic ON questions (topic);
CREATE INDEX idx_question_type ON questions (question_type);
```

### 3. Importing Questions

If you manually created the database, you'll need to import the question data. You can run:

```bash
python src/db/init_database.py
```

## Verifying the Setup

After setting up the database, you can verify it's working by:

1. Starting the Flask server: `python src/pages/app.py`
2. Opening the application in a browser
3. Check that questions are loading correctly

If you encounter any issues, check the server console for error messages.

## Troubleshooting

### Connection Issues

- Verify MySQL is running: `sudo service mysql status` (Linux) or check MySQL Workbench
- Check credentials in `src/config/db_config.py`
- Ensure your MySQL user has the necessary permissions

### Import Issues

- Verify CSV files are in the correct location (src/db/Final_data_qs/)
- Check CSV format matches expected columns
- Try running the import with verbose output: `python src/db/init_database.py --verbose`

## Additional Notes

- The database configuration is stored in `src/config/db_config.py`
- Previous SQLite database file can be safely deleted once migration is complete
- Backups of your data should be maintained separately 