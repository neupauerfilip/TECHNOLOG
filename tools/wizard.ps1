# Ovládání pouze oken našeho testovacího průvodce na jednorázovém runneru.
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_OS -ne 'Windows') { throw 'CI only' }
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class WizardUI {
    public delegate bool Visit(IntPtr window, IntPtr state);
    [DllImport("user32.dll")] static extern bool EnumWindows(Visit visit, IntPtr state);
    [DllImport("user32.dll")] static extern IntPtr GetDlgItem(IntPtr window, int id);
    [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr window);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int length);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr window,uint msg,IntPtr w,StringBuilder text,uint flags,uint timeout,out IntPtr count);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window, uint msg, IntPtr w, IntPtr l);
    // MUI i potvrzovací dialogy používají standardní tlačítka Windows.
    public static string Click(int id, string pattern) {
        string clicked=null;
        EnumWindows(delegate(IntPtr window,IntPtr unused) {
            var title=new StringBuilder(256);
            GetWindowText(window,title,256);
            if(!title.ToString().Contains("TECHNOLOG Test 0.0.2") || !IsWindowVisible(window) || !IsWindowEnabled(window)) return true;
            IntPtr button=GetDlgItem(window,id);
            if(button==IntPtr.Zero || !IsWindowEnabled(button) || !IsWindowVisible(button)) return true;
            var text=new StringBuilder(128);
            IntPtr count;
            SendMessageTimeout(button,13,(IntPtr)128,text,2,1000,out count);
            string label=text.ToString().Replace("&","").Trim();
            if(!System.Text.RegularExpressions.Regex.IsMatch(label,pattern)) return true;
            if(PostMessage(button,0xF5,IntPtr.Zero,IntPtr.Zero))clicked=label;
            return false;
        },IntPtr.Zero);
        return clicked;
    }
}
'@
function Select-WizardButton([int]$Id,[string]$Pattern,[int]$Seconds=45) {
  $timer = [Diagnostics.Stopwatch]::StartNew()
  do {
    $label = [WizardUI]::Click($Id,$Pattern)
    if ($label) { Write-Host "WIZARD BUTTON $label"; return }
    Start-Sleep -Milliseconds 200
  } while ($timer.Elapsed.TotalSeconds -lt $Seconds)
  throw "Wizard did not offer $Pattern"
}
function Invoke-TestWizard([string]$File,[ValidateSet('cancel','install','remove')]$Mode) {
  $process = Start-Process -FilePath $File -PassThru
  if ($Mode -eq 'cancel') {
    Select-WizardButton 2 '^(Storno|Zrušit)'
    if (!$process.WaitForExit(1500)) { Select-WizardButton 6 '.+' 10 }
  } else {
    if ($Mode -eq 'install') { Select-WizardButton 1 '^(Instalovat|Nainstalovat|Další)' }
    else { Select-WizardButton 1 '^(Odinstalovat|Odebrat)' }
    Select-WizardButton 1 '^(Dokončit|Zavřít|Ukončit|Hotovo)' 120
  }
  if (!$process.WaitForExit(30000)) { throw "Wizard still open ($Mode)" }
  if ($Mode -ne 'cancel' -and $process.ExitCode -ne 0) { throw "Wizard failed ($Mode)" }
}
