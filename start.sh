set -e

echo "Starting Todo API..."

# Install dependencies
echo "Installing dependencies..."
pip install -r requirements.txt

# Initialize database
echo "Initializing database..."
python migrate_db.py

# Start the API
echo "Starting FastAPI server..."
uvicorn app:app --host 0.0.0.0 --port 8000 --reload
