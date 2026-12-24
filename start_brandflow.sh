#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
echo "BrandFlow Studio PRO 3.0 starting at http://127.0.0.1:8765"
python3 -m uvicorn app.main:app --host 127.0.0.1 --port 8765
