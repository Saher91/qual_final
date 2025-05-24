# Change to the script's directory
Set-Location $PSScriptRoot

# Start the exam server
Write-Host "Starting the exam server..."
python src/pages/app.py 