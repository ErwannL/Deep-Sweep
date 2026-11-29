// Deep Sweep - lanceur "un clic" : installe en silence (barre de progression seule) puis le jeu demarre.
// Le setup Inno est colle a la fin de cet exe : [stub][setup][8 octets = taille du setup].
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using Microsoft.Win32;
using System.Windows.Forms;

[assembly: AssemblyTitle("Deep Sweep")]
[assembly: AssemblyProduct("Deep Sweep")]
static class P
{
    const string Key = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\{8C2F5E7A-3D41-4B8E-9A6C-DEE95EE7A001}_is1";
    [STAThread]
    static int Main(string[] args)
    {
        try
        {
            string ver = Version;
            // Deja installe dans cette version : on lance directement le jeu.
            if (args.Length == 0)
            {
                using (var k = Registry.CurrentUser.OpenSubKey(Key))
                {
                    if (k != null && (k.GetValue("DisplayVersion") as string) == ver)
                    {
                        string dir = k.GetValue("InstallLocation") as string;
                        if (dir != null && File.Exists(Path.Combine(dir, "DeepSweep.exe")))
                        {
                            Process.Start(new ProcessStartInfo(Path.Combine(dir, "DeepSweep.exe")) { WorkingDirectory = dir });
                            return 0;
                        }
                    }
                }
            }
            string self = Assembly.GetExecutingAssembly().Location;
            string outp = Path.Combine(Path.GetTempPath(), "DeepSweep-Setup-" + ver + ".exe");
            using (var f = File.OpenRead(self))
            {
                var b = new byte[8];
                f.Seek(-8, SeekOrigin.End); f.Read(b, 0, 8);
                long len = BitConverter.ToInt64(b, 0);
                f.Seek(f.Length - 8 - len, SeekOrigin.Begin);
                using (var o = File.Create(outp))
                {
                    var buf = new byte[1 << 20]; long left = len;
                    while (left > 0) { int n = f.Read(buf, 0, (int)Math.Min(buf.Length, left)); if (n <= 0) break; o.Write(buf, 0, n); left -= n; }
                }
            }
            string a = args.Length > 0 ? string.Join(" ", Array.ConvertAll(args, x => x.Contains(" ") ? "\"" + x + "\"" : x))
                                       : "/SILENT /SUPPRESSMSGBOXES /NORESTART /SP-";
            Process.Start(outp, a);
            return 0;
        }
        catch (Exception e)
        {
            MessageBox.Show("Impossible de lancer Deep Sweep :\n" + e.Message, "Deep Sweep");
            return 1;
        }
    }
    const string Version = "__VER__";
}
