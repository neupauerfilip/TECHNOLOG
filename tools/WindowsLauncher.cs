// Adaptér pro Windows .NET Framework. Nesmí záviset na kontrolované kopii Electronu.
using System;
using System.IO;
using System.Diagnostics;
using System.Threading;
using System.Windows.Forms;
using System.Security.Cryptography;
using System.Reflection;
using System.Web.Script.Serialization;

internal static class WindowsLauncher
{
    // Nepřecházet přes odkazy do složek mimo instalaci.
    static int CountFiles(string directory) {
        if ((File.GetAttributes(directory) & FileAttributes.ReparsePoint) != 0)
            throw new InvalidDataException();
        int count = 0;
        foreach (var path in Directory.GetFileSystemEntries(directory)) {
            var attrs = File.GetAttributes(path);
            if ((attrs & FileAttributes.ReparsePoint) != 0) throw new InvalidDataException();
            count += (attrs & FileAttributes.Directory) != 0 ? CountFiles(path) : 1;
        }
        return count;
    }

    // Otisky jsou součástí tohoto EXE a nevznikají z již nainstalovaných dat.
    static bool Verified(string directory, string version) {
        try {
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(version))
            using (var reader = new StreamReader(stream))
            using (var sha = SHA256.Create()) {
                var files = new JavaScriptSerializer().Deserialize<string[][]>(reader.ReadToEnd());
                if (CountFiles(directory) != files.Length) return false;
                foreach (var entry in files) {
                    using (var file = File.OpenRead(Path.Combine(directory,entry[0]))) {
                        var hash = BitConverter.ToString(sha.ComputeHash(file)).Replace("-", "");
                        if (!String.Equals(hash, entry[1], StringComparison.OrdinalIgnoreCase)) return false;
                    }
                }
                return true;
            }
        } catch (IOException) { return false; }
          catch (UnauthorizedAccessException) { return false; }
    }

    // Opakovat lze jen před převzetím okna a po potvrzeném konci procesu.
    static bool Open(string directory, bool previous) {
        var info = new ProcessStartInfo(Path.Combine(directory, "TECHNOLOG.exe"));
        info.WorkingDirectory = directory;
        info.UseShellExecute = false;
        info.EnvironmentVariables["TECHNOLOG_LAUNCH"] = previous ? "previous" : "current";
        using (var child = Process.Start(info)) {
            var timer = Stopwatch.StartNew();
            while (!child.WaitForExit(150)) {
                child.Refresh();
                if (child.MainWindowHandle != IntPtr.Zero) {
                    // Hlavní okno je zobrazeno až po inicializaci editoru.
                    child.WaitForExit();
                    return true;
                }
                if (timer.ElapsedMilliseconds > 45000) {
                    child.Refresh();
                    if (child.MainWindowHandle != IntPtr.Zero) continue;
                    if (!child.CloseMainWindow() || !child.WaitForExit(3000)) {
                        if (!child.HasExited) child.Kill();
                        if (!child.WaitForExit(10000)) throw new TimeoutException();
                    }
                    return false;
                }
            }
            return child.ExitCode == 0;
        }
    }

    [STAThread]
    static int Main() {
        bool owner;
        using (var guard = new Mutex(true, @"Local\TECHNOLOG-Test-Start", out owner)) {
            if (!owner) {
                MessageBox.Show("TECHNOLOG už běží nebo se spouští.", "TECHNOLOG");
                return 2;
            }
            try {
                string root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","TECHNOLOG-Test");
                string[] versions = {"0.0.2","0.0.1"};
                foreach (string version in versions) {
                    string directory = Path.Combine(root,version,"app");
                    if (!Verified(directory,version)) continue;
                    if (Open(directory,version!=versions[0])) return 0;
                }
                MessageBox.Show("Žádnou ověřenou verzi se nepodařilo otevřít. Zkontrolujte instalaci.", "TECHNOLOG");
                return 3;
            } catch (Exception) {
                MessageBox.Show("Spuštění nelze bezpečně dokončit. Zavřete TECHNOLOG a zkontrolujte instalaci.", "TECHNOLOG");
                return 4;
            }
        }
    }
}
