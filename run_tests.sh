set -e
cd /workspace
echo "Running pytest..."
python -m pytest tests/ -v
