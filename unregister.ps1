$key='HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\cn.jobpilot.local'
$expected=Join-Path $PSScriptRoot 'host\host.json'
if((Test-Path $key) -and ((Get-Item $key).GetValue('') -eq $expected)){
  Remove-Item -LiteralPath $key
  Write-Output 'JobPilot native host unregistered. Browser profile and data retained.'
}
