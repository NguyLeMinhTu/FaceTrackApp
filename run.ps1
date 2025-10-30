# Chạy backend 
Start-Process powershell -ArgumentList "cd Backend; .\venv\Scripts\Activate.ps1; uvicorn app.main:app --host 0.0.0.0 --port 8000"
# Chạy frontend
Start-Process powershell -ArgumentList "cd Frontend; npm run dev"

# RUN: .\run.ps1