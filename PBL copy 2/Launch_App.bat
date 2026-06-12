@echo off
title Sensor Calibration Project Hub
cls
:menu
echo ============================================================
echo         SENSOR CALIBRATION & PREDICTIVE MODELING HUB
echo ============================================================
echo  [1] Launch Calibration Engine Live Dashboard (Web App)
echo  [2] Launch Interactive PBL Web Presentation Deck (HTML5)
echo  [3] Open Redesigned Widescreen PowerPoint Presentation (PPTX)
echo  [4] Exit
echo ============================================================
set /p choice="Enter your choice [1-4]: "

if "%choice%"=="1" (
    echo.
    echo Launching Calibration Engine Dashboard in default browser...
    start "" "%~dp0index.html"
    goto menu
)

if "%choice%"=="2" (
    echo.
    echo Launching Interactive Web Presentation in default browser...
    start "" "%~dp0presentation.html"
    goto menu
)

if "%choice%"=="3" (
    echo.
    echo Opening Redesigned PowerPoint Slide Deck...
    if exist "C:\Users\Lenovo\Downloads\pbl_project_redesigned.pptx" (
        start "" "C:\Users\Lenovo\Downloads\pbl_project_redesigned.pptx"
    ) else (
        echo Error: PowerPoint file not found in Downloads.
    )
    goto menu
)

if "%choice%"=="4" (
    exit
)

echo.
echo Invalid choice. Please try again.
pause
goto menu
