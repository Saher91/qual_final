# Database Management for Exam Questions

This directory contains scripts for managing the exam questions database.

## Files

- `init_database.py` - Creates the SQLite database and imports questions from CSV files
- `check_database.py` - Checks the status of the database and provides information about the questions
- `exam_questions.sqlite` - The SQLite database file (created by init_database.py)

## Setup Instructions

1. Ensure you have the required Python packages installed:
   ```
   pip install pandas sqlite3
   ```

2. Make sure the CSV files are in the correct location:
   ```
   src/pages/Final_data_questions_102/*.csv
   ```

3. Run the initialization script:
   ```
   python src/db/init_database.py
   ```

4. Verify the database was created successfully:
   ```
   python src/db/check_database.py
   ```

## Using with the Exam System

The exam system will automatically use this database when generating tests. The `QuestionService` class in `src/services/QuestionService.py` connects to this database to retrieve questions.

## Adding New Questions

To add new questions:

1. Create a new CSV file in the `src/pages/Final_data_questions_102` directory with the same format as the existing files:
   ```
   Course ID,Language,Description,Question Type,Question,Solution
   ```

2. Run the initialization script again to update the database:
   ```
   python src/db/init_database.py
   ```

## Troubleshooting

If you encounter any issues:

1. Check that the CSV files exist and have the correct format
2. Ensure the database directory has write permissions
3. Check for any error messages during initialization
4. Try deleting the database file and recreating it
5. Verify the path settings in the initialization script

## Manual Database Access

You can manually access the database using the SQLite command-line tool:

```
sqlite3 src/db/exam_questions.sqlite
```

Then run SQL queries to inspect or modify the data:

```sql
SELECT COUNT(*) FROM questions;
SELECT * FROM questions LIMIT 5;
SELECT DISTINCT description FROM questions;
```

## Additional Instructions

1. Navigate to the `src/db` directory:
   ```
   cd src/db
   ```

2. Run the initialization script:
   ```
   chmod +x setup_database.sh
   ```

3. Run the initialization script:
   ```
``` 