"""Resolve the current user's registered Store package on each invocation."""
import ctypes as ct
import os
from pathlib import Path
import re
import subprocess
import time

FAMILY='OpenAI.Codex_2p2nqsd0c76g0'
RELATIVE=Path('app/resources/codex.exe')


def registered():
    kernel=ct.WinDLL('kernel32')
    packages=kernel.GetPackagesByPackageFamily
    packages.argtypes=[ct.c_wchar_p,ct.POINTER(ct.c_uint32),ct.POINTER(ct.c_wchar_p),
                       ct.POINTER(ct.c_uint32),ct.c_wchar_p]
    path_for=kernel.GetPackagePathByFullName
    path_for.argtypes=[ct.c_wchar_p,ct.POINTER(ct.c_uint32),ct.c_wchar_p]
    count,length=ct.c_uint32(),ct.c_uint32()
    if packages(FAMILY,ct.byref(count),None,ct.byref(length),None)!=122:
        return []
    names=(ct.c_wchar_p*count.value)()
    buf=ct.create_unicode_buffer(length.value)
    if packages(FAMILY,ct.byref(count),names,ct.byref(length),buf):
        return []
    results=[]
    for name in names:
        m=re.fullmatch(r'OpenAI\.Codex_(\d+\.\d+\.\d+\.\d+)_[^_]+__2p2nqsd0c76g0',name or '')
        if not m:continue
        n=ct.c_uint32(32768)
        path=ct.create_unicode_buffer(n.value)
        if not path_for(name,ct.byref(n),path):
            results.append((tuple(map(int,m[1].split('.'))),Path(path.value)))
    return results


def resolve():
    try:
        entries=registered()
    except (AttributeError,OSError):
        entries=[]
    for _,folder in sorted(entries,reverse=True):
        if (folder/RELATIVE).is_file():
            return str(folder/RELATIVE)
    # Alternative lookup for Windows hosts without the package-query API.
    ps=Path(os.environ['SystemRoot'])/'System32/WindowsPowerShell/v1.0/powershell.exe'
    cmd="[Console]::OutputEncoding=[Text.Encoding]::UTF8; (Get-AppxPackage OpenAI.Codex | Where-Object {$_.PackageFamilyName -eq '"+FAMILY+"'} | Sort-Object Version -Descending | Select-Object -First 1).InstallLocation"
    proc=subprocess.run([str(ps),'-NoProfile','-NonInteractive','-Command',cmd],
                        capture_output=True,timeout=15,creationflags=subprocess.CREATE_NO_WINDOW)
    root=proc.stdout.decode('utf-8-sig','replace').strip()
    if root and Path(root).is_absolute() and (Path(root)/RELATIVE).is_file():
        return str(Path(root)/RELATIVE)
    raise FileNotFoundError('Codex')


def launch(args,**options):
    # Retry only before the child has started. Never replay a submitted prompt.
    for attempt in range(2):
        try:
            return subprocess.Popen([resolve(),*args],**options)
        except (FileNotFoundError,PermissionError,subprocess.TimeoutExpired):
            if attempt:raise ValueError('Codex 正在更新或未找到桌面应用，请稍后重试。') from None
            time.sleep(0.7)
