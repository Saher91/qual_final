import mysql.connector
import csv
import os
import traceback
import sys

# Import MySQL configuration
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from config.db_config import DB_CONFIG

# --- Database Setup ---
DATABASE_NAME = DB_CONFIG['database']
TABLE_NAME = 'all_questions'  # Choose a table name

def setup_database(column_names):
    """
    Creates the database table mirroring CSV columns if it doesn't exist
    and clears old data by dropping and recreating the table.

    Args:
        column_names (list): A list of the column names from the CSV header.
    """
    conn = None
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        cursor = conn.cursor()

        # Drop the table if it exists to ensure a clean import
        cursor.execute(f"DROP TABLE IF EXISTS {TABLE_NAME}")
        conn.commit()

        # Determine column types - Use VARCHAR(1000) for text to allow for longer values
        column_definitions = []
        for col in column_names:
            # Special handling for the ID column
            if col.lower() == 'id':
                column_definitions.append(f"`{col}` INT AUTO_INCREMENT PRIMARY KEY")
            else:
                # Default to VARCHAR for all other columns - adjust as needed
                column_definitions.append(f"`{col}` VARCHAR(1000) DEFAULT NULL")

        # Create the table with the determined column types
        create_table_sql = f"CREATE TABLE {TABLE_NAME} ({', '.join(column_definitions)})"
        cursor.execute(create_table_sql)
        
        # Add indexes for common query columns
        try:
            cursor.execute(f"CREATE INDEX idx_course_id ON {TABLE_NAME} (CourseID)")
            cursor.execute(f"CREATE INDEX idx_category ON {TABLE_NAME} (Category)")
            cursor.execute(f"CREATE INDEX idx_type ON {TABLE_NAME} (Type)")
        except mysql.connector.Error as e:
            # Log but continue if index creation fails
            print(f"Warning: Could not create indexes: {e}")
        
        conn.commit()
        print(f"Table '{TABLE_NAME}' created successfully with {len(column_names)} columns.")
        return True

    except mysql.connector.Error as e:
        print(f"Database error during setup: {e}")
        if conn:
            conn.rollback()
        return False
        
    finally:
        if conn:
            conn.close()

# --- Data Parsing and Insertion ---

def load_csv_to_db(csv_filepath, column_names):
    """
    Loads CSV file data into the database.
    
    Args:
        csv_filepath (str): Path to the CSV file to load
        column_names (list): List of column names from the CSV header
    
    Returns:
        bool: True if successful, False otherwise
    """
    conn = None
    rowcount = 0
    
    try:
        # Connect to MySQL database using DB_CONFIG
        conn = mysql.connector.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Read and insert from CSV
        with open(csv_filepath, 'r', encoding='utf-8') as f:
            csv_reader = csv.reader(f)
            next(csv_reader)  # Skip header
            
            # Prepare insert query with parametrized values
            placeholders = ', '.join(['%s'] * len(column_names))
            columns = ', '.join(column_names)
            insert_query = f"INSERT INTO {TABLE_NAME} ({columns}) VALUES ({placeholders})"
            
            # Batch insert for better performance
            batch_size = 100
            rows = []
            
            for row in csv_reader:
                # Skip empty rows
                if not row or all(cell.strip() == '' for cell in row):
                    continue
                
                # Pad row if it's shorter than column names
                if len(row) < len(column_names):
                    row.extend([''] * (len(column_names) - len(row)))
                
                # Truncate row if it's longer than column names
                if len(row) > len(column_names):
                    row = row[:len(column_names)]
                
                rows.append(row)
                rowcount += 1
                
                # Execute batch insert when batch is full
                if len(rows) >= batch_size:
                    cursor.executemany(insert_query, rows)
                    conn.commit()
                    rows = []
                    print(f"Inserted {batch_size} rows...")
            
            # Insert any remaining rows
            if rows:
                cursor.executemany(insert_query, rows)
                conn.commit()
        
        # Print summary
        print(f"Loaded {rowcount} rows from {os.path.basename(csv_filepath)} to database.")
        return True
    
    except (mysql.connector.Error, FileNotFoundError, csv.Error) as e:
        print(f"Error loading CSV to database: {e}")
        if conn:
            conn.rollback()
        return False
    
    finally:
        if conn:
            conn.close()

def load_all_csvs_from_folder(folder_path):
    """
    Loads all CSV files from a specified folder into the database.
    It assumes all CSV files in the folder have the same header structure.
    """
    csv_files = [f for f in os.listdir(folder_path) if f.endswith('.csv')]
    if not csv_files:
        print(f"No CSV files found in {folder_path}")
        return

    # Determine column names from the first CSV file
    first_csv_path = os.path.join(folder_path, csv_files[0])
    determined_column_names = []
    try:
        with open(first_csv_path, mode='r', encoding='utf-8') as infile:
            reader = csv.reader(infile)
            determined_column_names = next(reader) # Get the header row
            if not determined_column_names: # Handle empty or malformed CSV
                print(f"Error: Could not read header from {first_csv_path}. Ensure it's a valid CSV.")
                return
        print(f"Determined column names from {csv_files[0]}: {determined_column_names}")
    except StopIteration: # Handles empty file
        print(f"Error: The CSV file {first_csv_path} is empty or has no header.")
        return
    except Exception as e:
        print(f"Error reading header from {first_csv_path}: {e}")
        traceback.print_exc()
        return

    # Setup database once with the determined column names
    try:
        setup_database(determined_column_names)
    except Exception as e:
        print(f"Failed to setup database. Aborting CSV load. Error: {e}")
        return # Do not proceed if setup fails

    total_inserted_across_all_files = 0
    for csv_file_name in csv_files:
        csv_filepath = os.path.join(folder_path, csv_file_name)
        print(f"\n--- Loading data from: {csv_filepath} ---")
        # Pass the determined_column_names to load_csv_to_db
        # This ensures consistency with the table schema
        inserted_count = load_csv_to_db(csv_filepath, determined_column_names)
        if inserted_count > 0: # load_csv_to_db returns number of inserted rows
             total_inserted_across_all_files += inserted_count
        print(f"Finished loading {csv_file_name}. Inserted {inserted_count} rows.")

    print(f"\nAll CSV files processed. Total rows inserted into the database: {total_inserted_across_all_files}")

def analyze_flat_database():
    """Performs analysis queries on the flat database table."""
    conn = None
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        cursor = conn.cursor(dictionary=True)

        print(f"\n--- Database Content Analysis ({DATABASE_NAME} - Table '{TABLE_NAME}') ---")

        # First, check if the table exists to avoid errors
        cursor.execute(f"SHOW TABLES LIKE '{TABLE_NAME}'")
        if not cursor.fetchone():
            print(f"Table '{TABLE_NAME}' does not exist in the database.")
            return

        # Count total rows
        cursor.execute(f"SELECT COUNT(*) as count FROM `{TABLE_NAME}`")
        row_count = cursor.fetchone()['count']
        print(f"Total rows in database: {row_count}")

        # Get available columns dynamically (for MySQL)
        cursor.execute(f"SHOW COLUMNS FROM `{TABLE_NAME}`")
        columns = [col['Field'] for col in cursor.fetchall() if col['Field'] != 'id']
        print(f"Available columns: {', '.join(columns)}")

        # Check for columns we particularly care about
        key_columns = ['Category', 'Type', 'Question', 'Solution', 'CourseID', 'Difficulty']
        print("\nChecking for key columns:")
        for col in key_columns:
            if col in columns:
                print(f"  ✓ '{col}' column is present")
                
                # For categorical columns, show their unique values
                if col in ['Category', 'Type', 'CourseID', 'Difficulty']:
                    cursor.execute(f"SELECT DISTINCT `{col}` FROM `{TABLE_NAME}` WHERE `{col}` IS NOT NULL AND `{col}` != ''")
                    unique_values = [row[col] for row in cursor.fetchall()]
                    print(f"    - Unique values ({len(unique_values)}): {', '.join(unique_values[:10])}" + 
                          (f"... and {len(unique_values)-10} more" if len(unique_values) > 10 else ""))
            else:
                print(f"  ✗ '{col}' column is missing")

        # Show counts per category and type (if those columns exist)
        if 'Category' in columns:
            print("\nCounts per Category:")
            cursor.execute(f"SELECT `Category`, COUNT(*) as count FROM `{TABLE_NAME}` GROUP BY `Category` ORDER BY count DESC")
            for row in cursor.fetchall():
                print(f"  - {row['Category']}: {row['count']} questions")

        if 'Type' in columns:
            print("\nCounts per Type:")
            cursor.execute(f"SELECT `Type`, COUNT(*) as count FROM `{TABLE_NAME}` GROUP BY `Type` ORDER BY count DESC")
            for row in cursor.fetchall():
                print(f"  - {row['Type']}: {row['count']} questions")

        if 'CourseID' in columns:
            print("\nCounts per CourseID:")
            cursor.execute(f"SELECT `CourseID`, COUNT(*) as count FROM `{TABLE_NAME}` GROUP BY `CourseID` ORDER BY count DESC")
            for row in cursor.fetchall():
                print(f"  - {row['CourseID']}: {row['count']} questions")

    except mysql.connector.Error as e:
        print(f"Database error during analysis: {e}")
        traceback.print_exc()
    except Exception as e:
        print(f"An error occurred during database analysis: {e}")
        traceback.print_exc()
    finally:
        if conn:
            conn.close()

def get_and_print_sample_rows(num_samples=5):
    """
    Retrieves and prints a few sample rows from the database to verify content.
    
    Args:
        num_samples (int): Number of sample rows to retrieve
    """
    conn = None
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        cursor = conn.cursor(dictionary=True)
        
        # Check if table exists
        cursor.execute(f"SHOW TABLES LIKE '{TABLE_NAME}'")
        if not cursor.fetchone():
            print(f"Table '{TABLE_NAME}' does not exist in the database.")
            return
            
        # Get column names
        cursor.execute(f"SHOW COLUMNS FROM `{TABLE_NAME}`")
        columns = [col['Field'] for col in cursor.fetchall()]
        
        # Retrieve sample rows
        cursor.execute(f"SELECT * FROM `{TABLE_NAME}` LIMIT {num_samples}")
        sample_rows = cursor.fetchall()
        
        print(f"\n--- Sample Data from '{TABLE_NAME}' (First {num_samples} rows) ---")
        for i, row in enumerate(sample_rows, 1):
            print(f"Row {i}:")
            # Print each column and its value
            for col in columns:
                # Truncate long values for better readability
                value = row[col]
                if isinstance(value, str) and len(value) > 100:
                    value = value[:100] + "..."
                print(f"  {col}: {value}")
            print()
            
    except mysql.connector.Error as e:
        print(f"Database error retrieving sample rows: {e}")
        traceback.print_exc()
    except Exception as e:
        print(f"An error occurred retrieving sample rows: {e}")
        traceback.print_exc()
    finally:
        if conn:
            conn.close()


# --- Main Execution Flow ---
if __name__ == "__main__":
    # Define the path to your CSV files
    # This path should be relative to where this script is run from, or an absolute path.
    # For example, if your script is in 'project/src/pages' and CSVs are in 'project/src/pages/Final_data_questions_102'
    # The relative path could be 'Final_data_questions_102'
    # Or use an absolute path: 'C:/Users/elwady/Music/Qualification_Exam/project/src/pages/Final_data_questions_102'

    # --- IMPORTANT: SET THE CORRECT PATH TO YOUR CSV FILES DIRECTORY ---
    # Path relative to the 'project/src/pages' directory where database.py is located
    csv_directory_path = os.path.join(os.path.dirname(__file__), 'Final_data_questions_102')
    # Alternatively, use an absolute path:
    # csv_directory_path = r'C:\Users\elwady\Music\Qualification_Exam\project\src\pages\Final_data_questions_102'


    print(f"Looking for CSV files in: {os.path.abspath(csv_directory_path)}") # For debugging

    if not os.path.isdir(csv_directory_path):
        print(f"Error: The directory '{csv_directory_path}' does not exist. Please check the path.")
    else:
        # Load all CSVs from the specified folder
        load_all_csvs_from_folder(csv_directory_path)

        # After loading, perform analysis
        analyze_flat_database()

        # Optionally, print some sample rows to verify
        get_and_print_sample_rows(num_samples=5)

    print("\nScript finished.")
    print(f"Database file '{DATABASE_NAME}' created/updated with flat question data.")