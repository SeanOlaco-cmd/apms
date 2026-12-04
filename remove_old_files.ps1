# Removes the old, unused APMS files (8 backend controllers, 42 frontend files).
# Run it from anywhere:  powershell -ExecutionPolicy Bypass -File .\remove_old_files.ps1
# Git keeps a copy of everything, so any file can be brought back later.

$project = "C:\Users\walis\cct_capstone"
if (-not (Test-Path "$project\.git")) {
    Write-Host "Can't find the project at $project. Open this file in Notepad and fix the path on line 5." -ForegroundColor Red
    exit 1
}
Set-Location $project

$files = @(
    "apms-backend/app/Http/Controllers/AchievementController.php",
    "apms-backend/app/Http/Controllers/BoardExamResultController.php",
    "apms-backend/app/Http/Controllers/FacultyPerformanceController.php",
    "apms-backend/app/Http/Controllers/RetentionController.php",
    "apms-backend/app/Http/Controllers/ShifteeTransfereeController.php",
    "apms-backend/app/Http/Controllers/StudentPerformanceController.php",
    "apms-backend/app/Http/Controllers/StudentCaseController.php",
    "apms-backend/app/Http/Controllers/ClassMonitoringController.php",
    "apms-frontend/src/components/AchievementHighlights.jsx",
    "apms-frontend/src/components/AchievementsBrowser.jsx",
    "apms-frontend/src/components/DeanReviewPage.jsx",
    "apms-frontend/src/components/SettingsModal.jsx",
    "apms-frontend/src/components/Sidebar.jsx",
    "apms-frontend/src/components/StudentCasesSection.jsx",
    "apms-frontend/src/components/Topbar.jsx",
    "apms-frontend/src/components/VPAAReviewPage.jsx",
    "apms-frontend/src/lib/achievements.js",
    "apms-frontend/src/pages/Achievements.jsx",
    "apms-frontend/src/pages/BoardExam.jsx",
    "apms-frontend/src/pages/ClassMonitoring.jsx",
    "apms-frontend/src/pages/Dashboard.jsx",
    "apms-frontend/src/pages/Enrollment.jsx",
    "apms-frontend/src/pages/FacultyPerformance.jsx",
    "apms-frontend/src/pages/Retention.jsx",
    "apms-frontend/src/pages/ShifteeTransferee.jsx",
    "apms-frontend/src/pages/StudentPerformance.jsx",
    "apms-frontend/src/pages/dean/DeanBoardExam.jsx",
    "apms-frontend/src/pages/dean/DeanDashboard.jsx",
    "apms-frontend/src/pages/dean/DeanEmployees.jsx",
    "apms-frontend/src/pages/dean/DeanEnrollment.jsx",
    "apms-frontend/src/pages/dean/DeanFacultyPerformance.jsx",
    "apms-frontend/src/pages/dean/DeanShifteeTransferee.jsx",
    "apms-frontend/src/pages/dean/DeanStudentPerformance.jsx",
    "apms-frontend/src/pages/dh/DHAchievements.jsx",
    "apms-frontend/src/pages/dh/DHBoardExam.jsx",
    "apms-frontend/src/pages/dh/DHDashboard.jsx",
    "apms-frontend/src/pages/dh/DHEmployees.jsx",
    "apms-frontend/src/pages/dh/DHFacultyPerformance.jsx",
    "apms-frontend/src/pages/dh/DHShifteeTransferee.jsx",
    "apms-frontend/src/pages/dh/DHStudentPerformance.jsx",
    "apms-frontend/src/pages/vpaa/VPAABackup.jsx",
    "apms-frontend/src/pages/vpaa/VPAABoardExam.jsx",
    "apms-frontend/src/pages/vpaa/VPAADashboard.jsx",
    "apms-frontend/src/pages/vpaa/VPAAEmployees.jsx",
    "apms-frontend/src/pages/vpaa/VPAAEnrollment.jsx",
    "apms-frontend/src/pages/vpaa/VPAAFacultyPerformance.jsx",
    "apms-frontend/src/pages/vpaa/VPAARetention.jsx",
    "apms-frontend/src/pages/vpaa/VPAAShifteeTransferee.jsx",
    "apms-frontend/src/pages/vpaa/VPAAStudentPerformance.jsx",
    "apms-frontend/src/pages/vpaa/VPAAUsers.jsx"
)

$removed = 0
foreach ($f in $files) {
    if (Test-Path $f) {
        git rm -q -- $f
        if ($LASTEXITCODE -eq 0) { $removed++ } else { Write-Host "Could not remove $f" -ForegroundColor Yellow }
    }
}
Write-Host "Removed $removed of $($files.Count) old files." -ForegroundColor Green
