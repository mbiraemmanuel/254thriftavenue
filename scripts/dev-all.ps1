# PowerShell script to run both backend and webapp in development mode
# Usage: .\scripts\dev-all.ps1

Write-Host "Setting up environment variables..." -ForegroundColor Cyan
npm run setup:env

Write-Host "`nStarting backend and webapp..." -ForegroundColor Green

# Start backend in a new PowerShell window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\..\backend'; npm run dev" -WindowStyle Normal

# Wait a moment for backend to start
Start-Sleep -Seconds 2

# Start webapp in a new PowerShell window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\..\webapp'; npm start" -WindowStyle Normal

Write-Host "`n✅ Backend and webapp started in separate windows" -ForegroundColor Green
Write-Host "Backend: http://localhost:3001" -ForegroundColor Yellow
Write-Host "Webapp: http://localhost:3000" -ForegroundColor Yellow

