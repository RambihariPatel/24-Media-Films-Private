# OmniForge AI — One-Command Windows Startup Script
$ErrorActionPreference = "Stop"

Write-Host "===========================================================" -ForegroundColor Green
Write-Host "  OmniForge AI — Smart Factory Agentic Orchestration Suite" -ForegroundColor Green
Write-Host "===========================================================" -ForegroundColor Green

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

# 1. Start FastAPI Backend
Write-Host "[1/2] Starting FastAPI Multi-Agent Backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\backend'; python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

# 2. Start React + Three.js 3D Digital Twin Frontend
Write-Host "[2/2] Starting React + Three.js 3D Digital Twin on http://localhost:5173 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\frontend'; npm run dev"

Write-Host "`nBoth servers launched! Open http://localhost:5173 in your browser." -ForegroundColor Yellow
