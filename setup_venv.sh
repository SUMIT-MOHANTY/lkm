set -e
python3 -m venv venv --system-site-packages || {
    echo " venv creation failed, trying virtualenv..."
    python3 -m pip install virtualenv
    virtualenv venv
}
source venv/bin/activate
pip install -r requirements.txt
python -m pytest tests/ -v
