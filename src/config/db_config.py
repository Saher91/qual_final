"""
Database configuration file for MySQL connection.
"""
DB_CONFIG = {
    'host': '127.0.0.1',
    'user': 'root',
    'password': '',
    'database': 'eduvibe',
    'port': 3306,
    'charset': 'utf8mb4',
    'autocommit': True
}

# Database tables
DB_TABLES = {
    'questions': 'questions'
} 