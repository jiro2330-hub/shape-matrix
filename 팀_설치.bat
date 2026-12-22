@echo off
chcp 65001 >nul
cd /d "%~dp0"
python tools\team\install_agents.py
if errorlevel 1 py tools\team\install_agents.py
echo.
echo 셰이프 매트릭스 팀 설치가 끝났어요. 이 창은 닫아도 돼요.
pause
