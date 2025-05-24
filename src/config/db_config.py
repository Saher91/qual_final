"""
Database configuration file for MySQL connection.
"""
import platform

# Database connection parameters
DB_CONFIG = {
    'host': '127.0.0.1',  # Use IP instead of 'localhost' to force TCP
    'user': 'root',       # Database user
    'password': '',       # Database password
    'database': 'eduvibe',  # Database name
    'port': 3306,         # Database port
    # Explicitly force TCP connection, disable socket
    'use_pure': True,
    'unix_socket': None,
    # Use utf8mb4 for better character support
    'charset': 'utf8mb4',
    # Set a longer connection timeout
    'connection_timeout': 30,
    # Enable auto-reconnect
    'autocommit': True,
    # Set a generous buffer size
    'buffered': True
}

# Database tables
DB_TABLES = {
    'questions': 'questions'  # Main questions table
}

# SQL dialect-specific configurations
SQL_CONFIG = {
    'random_function': 'RAND()'  # MySQL's random function (vs SQLite's RANDOM())
} 