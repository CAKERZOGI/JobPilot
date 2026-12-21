$ErrorActionPreference='Stop'
$h=Join-Path $PSScriptRoot 'host'
$py=(Get-Command python.exe).Source
& $py -c 'import win32crypt,fitz,docx'
if($LASTEXITCODE){throw 'Please install pywin32 pymupdf python-docx'}
Set-Content "$h/start.cmd" ('@echo off'+"`r`n"+'@"'+$py+'" -X utf8 "%~dp0bridge.py"') -Encoding ascii
$manifest=Join-Path $h 'host.json'
@{name='cn.jobpilot.local';description='JobPilot';path=(Join-Path $h 'start.cmd');type='stdio';allowed_origins=@('chrome-extension://dibjhlanaafdddcghhenoebfhoibdnep/')} | ConvertTo-Json | Set-Content $manifest -Encoding utf8NoBOM
$key='HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\cn.jobpilot.local'
if((Test-Path $key) -and ((Get-Item $key).GetValue('') -ne $manifest)){throw 'Existing host in different location'}
New-Item -Path $key -Force | Out-Null
Set-Item -Path $key -Value $manifest
Write-Output $manifest
