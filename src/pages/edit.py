import mysql.connector
import re
import os
import shutil
import traceback
import sys
import json

# Import MySQL configuration
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from config.db_config import DB_CONFIG

# --- Configuration ---
DATABASE_NAME = DB_CONFIG['database']
BACKUP_FILE = f"{DATABASE_NAME}_backup_imports.sql"

# --- Function to Modify Java Code (Revised Logic) ---
def modify_java_code(original_code: str) -> str | None:
    """
    Attempts to rename the public class to 'Main'.
    Keeps package and import statements OUTSIDE the class.
    Moves other pre-class lines (if any) INSIDE the class.
    Returns the modified code string, or None if modification failed or wasn't necessary.
    """
    if not original_code or not isinstance(original_code, str):
        return None

    original_code = original_code.strip()
    lines = original_code.splitlines()
    if not lines:
        return None

    package_line = None
    package_line_index = -1
    import_lines = []
    lines_to_move_inside = [] # Other lines before class (e.g., comments, fields - less common)
    class_line = None
    class_line_index = -1
    post_class_lines = [] # Lines after class def

    # 1. Find package declaration
    for i, line in enumerate(lines):
        stripped_line = line.strip()
        if stripped_line and not stripped_line.startswith('//') and not stripped_line.startswith('/*'):
            if stripped_line.startswith('package '):
                package_line = line
                package_line_index = i
                break
            else:
                break # Found non-package, non-comment first

    # 2. Find the FIRST 'public class ... {' definition line
    class_pattern = re.compile(r'^\s*(public\s+(?:final\s+|abstract\s+)?class)\s+(\w+)\s*(\{.*$)')
    found_class = False
    original_class_name = None
    for i, line in enumerate(lines):
        match = class_pattern.search(line)
        if match:
            original_class_name = match.group(2)
            class_line = line
            class_line_index = i
            found_class = True
            break

    if not found_class:
        # print("    Skipping: No 'public class ... {' line found.")
        return None

    # 3. Find imports and other lines before the class definition
    start_index_pre_class = package_line_index + 1 if package_line is not None else 0
    for i in range(start_index_pre_class, class_line_index):
        line = lines[i]
        stripped_line = line.strip()
        if stripped_line: # Ignore empty lines
            if stripped_line.startswith('import '):
                import_lines.append(line)
            # Keep comments outside class too? Assume yes for now.
            elif not stripped_line.startswith('//') and not stripped_line.startswith('/*') and not stripped_line.startswith('*'):
                 # It's not a package, not an import, not a comment -> move inside?
                 # This is less common for typical snippets but handles it.
                 lines_to_move_inside.append(line)
            # else: it's a comment line between package/import and class, keep it outside?
            # Add logic here if you want to handle comments specifically.

    # 4. Get lines after the class definition line
    post_class_lines = lines[class_line_index + 1:]

    # 5. Check if modification is needed
    if original_class_name == 'Main' and not lines_to_move_inside:
         # print("    Skipping: Already class Main and no lines to move inside.")
        return None # No change needed

    # --- Reconstruct the code ---
    try:
        # Modify the class line components found by the regex
        class_match = class_pattern.search(class_line)
        if not class_match: return None # Safety check

        modified_class_line_start = class_match.group(1)
        modified_class_line_end = class_match.group(3)
        modified_class_line = f"{modified_class_line_start} Main {modified_class_line_end}"

        new_code_lines = []
        # a. Add package line (if exists)
        if package_line is not None:
            new_code_lines.append(package_line)

        # b. Add import lines (if any)
        if import_lines:
            if package_line is not None: new_code_lines.append("") # Blank line after package
            new_code_lines.extend(import_lines)

        # c. Add the modified class definition line
        if import_lines or package_line is not None: new_code_lines.append("") # Blank line before class
        new_code_lines.append(modified_class_line)

        # d. Add the moved lines (indented) INSIDE the class
        indent = "    "
        if lines_to_move_inside:
            # Add these right after the class opening brace
            for line in lines_to_move_inside:
                 new_code_lines.append(indent + line.strip()) # Indent moved lines
            new_code_lines.append("") # Add a blank line for separation?

        # e. Add the original lines from within the class body
        new_code_lines.extend(post_class_lines)

        modified_code = "\n".join(new_code_lines)
        return modified_code.strip()

    except Exception as e:
        print(f"    ERROR reconstructing code: {e}")
        traceback.print_exc()
        return None


# --- Main Script ---

# 1. Database backup
print("-" * 50)
print(f"Note: You should back up the database before running this script.")
print(f"Database: {DATABASE_NAME}")
print("-" * 50)

# 3. Database Processing
conn = None
updated_count = 0
skipped_count = 0
error_count = 0

try:
    print(f"Connecting to MySQL database: {DATABASE_NAME}")
    conn = mysql.connector.connect(**DB_CONFIG)
    cursor = conn.cursor(dictionary=True)

    # Select Java Snippets and Problems with non-empty Java code
    query = """
        SELECT id, initial_code_java
        FROM questions
        WHERE (type = 'java-snippet' OR type = 'problem')
          AND initial_code_java IS NOT NULL
          AND initial_code_java != ''
    """
    print("Fetching Java code from database...")
    cursor.execute(query)
    rows = cursor.fetchall()
    print(f"Found {len(rows)} potential rows to process.")
    print("-" * 50)

    for row in rows:
        q_id = row['id']
        original_code = row['initial_code_java']
        print(f"Processing Question ID: {q_id}")
        modified_code = None
        try:
            modified_code = modify_java_code(original_code)

            if modified_code:
                if modified_code != original_code.strip(): # Check if change actually happened
                    print(f"    Code modified for ID {q_id}. Updating database...")
                    update_query = "UPDATE questions SET initial_code_java = %s WHERE id = %s"
                    cursor.execute(update_query, (modified_code, q_id))
                    updated_count += 1
                    # Optional: print comparison
                    # print("    --- Original ---")
                    # print(original_code)
                    # print("    --- Modified ---")
                    # print(modified_code)
                    # print("    ----------------")
                else:
                    print(f"    No effective change needed for ID {q_id}. Skipping update.")
                    skipped_count += 1
            else:
                # modify_java_code returned None, meaning skip or error during modification
                print(f"    No modification needed/possible for ID {q_id}. Skipping.")
                skipped_count += 1
                
        except Exception as e:
            print(f"    ERROR processing code: {e}")
            error_count += 1
            traceback.print_exc()

    # Commit the changes
    if updated_count > 0:
        print(f"Committing {updated_count} changes to database...")
        conn.commit()
        print("Changes committed successfully.")
    else:
        print("No changes to commit.")
        
    print("-" * 50)
    print(f"Processing complete. Updated: {updated_count}, Skipped: {skipped_count}, Errors: {error_count}")
    
except mysql.connector.Error as db_err:
    print(f"DATABASE ERROR: {db_err}")
    traceback.print_exc()
except Exception as e:
    print(f"UNEXPECTED ERROR: {e}")
    traceback.print_exc()
finally:
    if conn:
        print("Closing database connection...")
        conn.close()

print("-" * 50)
print("Script complete.")