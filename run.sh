#!/bin/bash

# Web Analytics Application Startup Script

echo "======================================"
echo "Starting Web Analytics Application"
echo "======================================"

# Check Python version
python3 --version

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
source venv/bin/activate

# Install/Update dependencies
echo "Checking dependencies..."
pip install -q -r requirements.txt

# Initialize database if needed
echo "Checking database..."
python3 -c "
from app import create_app, db
app = create_app()
with app.app_context():
    db.create_all()
    print('Database ready')
"

# Run the application
echo ""
echo "======================================"
echo "Application starting on http://127.0.0.1:5001"
echo "Press Ctrl+C to stop"
echo "======================================"
echo ""

export FLASK_ENV=development
export FLASK_PORT=5001
python3 app.py