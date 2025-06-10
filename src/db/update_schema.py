import mysql.connector
import sys
import os

# Import MySQL configuration
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from config.db_config import DB_CONFIG

def update_database_schema():
    """Update the database schema to include exams and exam-related fields."""
    conn = None
    try:
        print("Connecting to database...")
        conn = mysql.connector.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Check if time column exists
        print("Checking if time column exists...")
        cursor.execute("SHOW COLUMNS FROM questions LIKE 'time'")
        column_exists = cursor.fetchone() is not None
        
        if not column_exists:
            print("Adding time column to questions table...")
            cursor.execute("ALTER TABLE questions ADD COLUMN time INT DEFAULT 2")
            conn.commit()
            print("Time column added successfully with default value of 2 minutes.")
        else:
            print("Time column already exists in questions table.")
            
        # Update any NULL time values to 2
        print("Updating NULL time values to 2...")
        cursor.execute("UPDATE questions SET time = 2 WHERE time IS NULL")
        affected_rows = cursor.rowcount
        conn.commit()
        print(f"Updated {affected_rows} rows with NULL time values to 2 minutes.")
        
        # Check if exams table exists
        print("Checking if exams table exists...")
        cursor.execute("SHOW TABLES LIKE 'exams'")
        exams_table_exists = cursor.fetchone() is not None
        
        if not exams_table_exists:
            print("Creating exams table...")
            cursor.execute("""
                CREATE TABLE exams (
                    exam_id INT AUTO_INCREMENT PRIMARY KEY,
                    exam_name VARCHAR(100) NOT NULL,
                    description TEXT,
                    total_time INT DEFAULT 60,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """)
            conn.commit()
            print("Exams table created successfully.")
        else:
            print("Exams table already exists.")
        
        # Check if exam_id column exists in questions table
        print("Checking if exam_id column exists in questions table...")
        cursor.execute("SHOW COLUMNS FROM questions LIKE 'exam_id'")
        exam_id_exists = cursor.fetchone() is not None
        
        if not exam_id_exists:
            print("Adding exam_id column to questions table...")
            cursor.execute("ALTER TABLE questions ADD COLUMN exam_id INT, ADD INDEX idx_exam_id (exam_id)")
            conn.commit()
            print("exam_id column added successfully to questions table.")
        else:
            print("exam_id column already exists in questions table.")
        
        print("Database schema update completed successfully.")
        
    except mysql.connector.Error as e:
        print(f"Database error: {e}")
        if conn:
            conn.rollback()
    finally:
        if conn:
            conn.close()

if __name__ == "__main__":
    update_database_schema() 