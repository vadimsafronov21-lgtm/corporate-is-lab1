param([switch]$SkipTests)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$pythonPath = Join-Path $PSScriptRoot 'venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $pythonPath)) {
    $launcher = Get-Command py -ErrorAction SilentlyContinue
    $pythonCommand = Get-Command python -ErrorAction SilentlyContinue
    $bundledPython = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
    if ($launcher) { & $launcher.Source -3 -m venv venv }
    elseif ($pythonCommand) { & $pythonCommand.Source -m venv venv }
    elseif (Test-Path -LiteralPath $bundledPython) { & $bundledPython -m venv venv }
    else { throw 'Установите Python 3.12+ с python.org, затем повторите setup.ps1.' }
    if ($LASTEXITCODE -ne 0) { throw 'Не удалось создать виртуальное окружение.' }
}
$wheelDirectory = Join-Path (Split-Path -Parent $PSScriptRoot) '_wheels'
if (-not (Test-Path -LiteralPath $wheelDirectory)) {
    $ancestor = Split-Path -Parent $PSScriptRoot
    for ($i = 0; $i -lt 3; $i++) {
        $candidate = Join-Path $ancestor '_wheels'
        if (Test-Path -LiteralPath $candidate) { $wheelDirectory = $candidate; break }
        $ancestor = Split-Path -Parent $ancestor
        if (-not $ancestor) { break }
    }
}
if (Test-Path -LiteralPath $wheelDirectory) {
    & $pythonPath -m pip install --no-index --find-links $wheelDirectory -r requirements.txt
} else {
    & $pythonPath -m pip install -r requirements.txt
}
if ($LASTEXITCODE -ne 0) { throw 'Не удалось установить зависимости.' }
& $pythonPath manage.py migrate
if ($LASTEXITCODE -ne 0) { throw 'Ошибка миграций.' }
& $pythonPath manage.py seed_demo
if ($LASTEXITCODE -ne 0) { throw 'Ошибка демонстрационных данных.' }
& $pythonPath manage.py check
if ($LASTEXITCODE -ne 0) { throw 'Ошибка системной проверки.' }
& $pythonPath manage.py makemigrations --check --dry-run
if ($LASTEXITCODE -ne 0) { throw 'Есть изменения моделей без миграций.' }
if (-not $SkipTests) {
    & $pythonPath manage.py test
    if ($LASTEXITCODE -ne 0) { throw 'Тесты не прошли.' }
}
Write-Host 'Готово. Запуск: .\venv\Scripts\python.exe manage.py runserver 8001'
