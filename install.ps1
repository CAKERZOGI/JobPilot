$ErrorActionPreference='Stop'
$h=Join-Path $PSScriptRoot 'host'
$py=(Get-Command python.exe).Source
& $py -c 'import win32crypt,fitz,docx'
if($LASTEXITCODE){throw 'Please install pywin32 pymupdf python-docx'}
Set-Content "$h/start.cmd" ('@echo off'+"`r`n"+'@"'+$py+'" -X utf8 "%~dp0bridge.py"') -Encoding ascii

# Build a zero-window GUI-subsystem launcher (host/start.exe) so Edge never flashes a console/PowerShell window.
$hostPath=Join-Path $h 'start.cmd'
$csc='C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if(Test-Path $csc){
  $bridge=Join-Path $h 'bridge.py'
  $pyEsc=$py.Replace('\','\\').Replace('"','\"')
  $brEsc=$bridge.Replace('\','\\').Replace('"','\"')
  $cs=@"
using System;
using System.Runtime.InteropServices;
static class Start {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct STARTUPINFO {
    public int cb; public string lpReserved; public string lpDesktop; public string lpTitle;
    public int dwX, dwY, dwXSize, dwYSize, dwXCountChars, dwYCountChars, dwFillAttribute, dwFlags;
    public short wShowWindow, cbReserved2; public IntPtr lpReserved2, hStdInput, hStdOutput, hStdError;
  }
  [StructLayout(LayoutKind.Sequential)]
  struct PROCESS_INFORMATION { public IntPtr hProcess, hThread; public int dwProcessId, dwThreadId; }
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern bool CreateProcess(string app, string cmd, IntPtr pa, IntPtr ta, bool inherit, uint flags, IntPtr env, string dir, ref STARTUPINFO si, out PROCESS_INFORMATION pi);
  [DllImport("kernel32.dll")] static extern IntPtr GetStdHandle(int nStdHandle);
  [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr h, uint ms);
  [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr h, out uint code);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  static int Main() {
    var si = new STARTUPINFO {
      cb = Marshal.SizeOf(typeof(STARTUPINFO)),
      dwFlags = 0x00000100,
      hStdInput = GetStdHandle(-10),
      hStdOutput = GetStdHandle(-11),
      hStdError = GetStdHandle(-12)
    };
    PROCESS_INFORMATION pi;
    string cmd = "\"$pyEsc\" -X utf8 \"$brEsc\"";
    if (!CreateProcess("$pyEsc", cmd, IntPtr.Zero, IntPtr.Zero, true, 0x08000000, IntPtr.Zero, null, ref si, out pi)) return 1;
    WaitForSingleObject(pi.hProcess, 0xFFFFFFFF);
    uint code; GetExitCodeProcess(pi.hProcess, out code);
    CloseHandle(pi.hThread); CloseHandle(pi.hProcess);
    return (int)code;
  }
}
"@
  $csPath=Join-Path $h 'start.cs'
  $exePath=Join-Path $h 'start.exe'
  Set-Content $csPath $cs -Encoding utf8
  & $csc /nologo /target:winexe /optimize+ "/out:$exePath" $csPath | Out-Null
  Remove-Item $csPath -ErrorAction SilentlyContinue
  if((Test-Path $exePath) -and ($LASTEXITCODE -eq 0)){ $hostPath=$exePath }
}

$manifest=Join-Path $h 'host.json'
@{name='cn.jobpilot.local';description='JobPilot';path=$hostPath;type='stdio';allowed_origins=@('chrome-extension://dibjhlanaafdddcghhenoebfhoibdnep/')} | ConvertTo-Json | Set-Content $manifest -Encoding utf8NoBOM
$key='HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\cn.jobpilot.local'
if((Test-Path $key) -and ((Get-Item $key).GetValue('') -ne $manifest)){throw 'Existing host in different location'}
New-Item -Path $key -Force | Out-Null
Set-Item -Path $key -Value $manifest
Write-Output "$manifest -> $hostPath"
