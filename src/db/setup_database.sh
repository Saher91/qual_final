#!/bin/bash

# Script to set up the database for exam questions

# Define colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[0;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}===== Exam Questions Database Setup =====${NC}"

# Check if Python is installed
if ! command -v python &> /dev/null; then
    echo -e "${RED}Error: Python is not installed. Please install Python first.${NC}"
    exit 1
fi

# Check if required packages are installed
echo -e "${YELLOW}Checking required packages...${NC}"
if ! python -c "import pandas" &> /dev/null; then
    echo -e "${YELLOW}Installing pandas...${NC}"
    pip install pandas
fi

if ! python -c "import sqlite3" &> /dev/null; then
    echo -e "${YELLOW}Installing sqlite3...${NC}"
    pip install pysqlite3
fi

# Go to project root directory
echo -e "${YELLOW}Changing to script directory...${NC}"
cd "$(dirname "$0")" || exit

# Create the database directory if it doesn't exist
echo -e "${YELLOW}Creating database directory...${NC}"
mkdir -p .

# Check if CSV files exist
CSV_DIR="../pages/Final_data_questions_102"
if [ ! -d "$CSV_DIR" ]; then
    echo -e "${RED}Error: CSV directory not found at $CSV_DIR${NC}"
    exit 1
fi

# Count CSV files
CSV_COUNT=$(find "$CSV_DIR" -name "*.csv" | wc -l)
if [ "$CSV_COUNT" -eq 0 ]; then
    echo -e "${RED}Error: No CSV files found in $CSV_DIR${NC}"
    exit 1
fi

echo -e "${GREEN}Found $CSV_COUNT CSV files in $CSV_DIR${NC}"

# Initialize the database
echo -e "${YELLOW}Initializing database...${NC}"
python init_database.py

# Check if database was created
if [ $? -ne 0 ]; then
    echo -e "${RED}Error: Failed to initialize database${NC}"
    exit 1
fi

# Check database
echo -e "\n${YELLOW}Checking database...${NC}"
python check_database.py

# Check if database check was successful
if [ $? -ne 0 ]; then
    echo -e "${RED}Error: Database check failed${NC}"
    exit 1
fi

echo -e "\n${GREEN}Database setup completed successfully!${NC}"
echo -e "${GREEN}You can now run the backend server:${NC}"
echo -e "${YELLOW}python src/pages/app.py${NC}"
echo -e "${GREEN}The database will be automatically used for exam generation.${NC}"

exit 0 