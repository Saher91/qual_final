"""
Alternative SQLite configuration file for when MySQL is not available.
"""
import os
import platform
from pathlib import Path

# Determine the base directory for the SQLite database file
if platform.system() == 'Windows':
    # On Windows, use the user's AppData directory
    BASE_DIR = os.path.join(os.environ.get('APPDATA', ''), 'QualificationExam')
else:
    # On Unix-like systems, use ~/.local/share
    BASE_DIR = os.path.join(os.path.expanduser('~'), '.local', 'share', 'QualificationExam')

# Create the directory if it doesn't exist
os.makedirs(BASE_DIR, exist_ok=True)

# SQLite database file path
DB_PATH = os.path.join(BASE_DIR, 'qualification_exam.db')

# SQLite configuration
SQLITE_CONFIG = {
    'database': DB_PATH,
    'isolation_level': None,  # Autocommit mode
}

# SQL dialect-specific configurations for SQLite
SQL_CONFIG = {
    'random_function': 'random()'  # SQLite's random function (vs MySQL's RAND())
}

def get_connection():
    """Get a SQLite connection"""
    import sqlite3
    return sqlite3.connect(DB_PATH)

def create_schema(conn):
    """Create the database schema"""
    cursor = conn.cursor()
    
    # Create questions table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS questions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            course_id TEXT NOT NULL,
            language TEXT NOT NULL,
            topic TEXT NOT NULL,
            description TEXT NOT NULL,
            question_type TEXT NOT NULL,
            question TEXT NOT NULL,
            solution TEXT NOT NULL,
            test_case_1 TEXT,
            test_case_2 TEXT,
            test_case_3 TEXT,
            test_case_4 TEXT
        )
    ''')
    
    # Create indexes
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_course_id ON questions (course_id)')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_topic ON questions (topic)')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_question_type ON questions (question_type)')
    
    conn.commit()
    return True 