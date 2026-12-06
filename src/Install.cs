using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using Microsoft.Win32;

internal static partial class StudioApp
{
    private static readonly object installLock = new object();
    private const int MaxInstallBytes = 100 * 1024 * 1024;
    private static readonly HashSet<string> ProjectFiles = new HashSet<string>(StringComparer.Ordinal)
    {
        "index.html", "project.json", "layout.js", "runtime.js", "wallpaper.css", "preview.jpg", "font-OFL.txt"
    };

    private static void InstallRequest(TcpClient client, Stream stream, string[] headers)
    {
        var json = new JavaScriptSerializer { MaxJsonLength = 4000000 };
        if (!Monitor.TryEnter(installLock))
        {
            Reply(stream, "409 Conflict", "application/json", Encoding.UTF8.GetBytes(json.Serialize(new { error = "Дождись завершения текущей установки." })));
            return;
        }
        try
        {
            var id = Header(headers, "X-Wallpaper-Project");
            int length;
            if (id == null || !Regex.IsMatch(id, "^[0-9a-f]{32}$") ||
                !Int32.TryParse(Header(headers, "Content-Length"), out length) || length < 22 || length > MaxInstallBytes)
                throw new InvalidDataException("Проект слишком большой или имеет неверный формат.");
            var engine = FindEngine();
            client.ReceiveTimeout = 15000;
            var bytes = new byte[length];
            int received = 0;
            while (received < length)
            {
                int count = stream.Read(bytes, received, length - received);
                if (count == 0) throw new IOException("Загрузка проекта прервалась. Попробуй ещё раз.");
                received += count;
            }
            var files = ReadProject(bytes);
            var manifest = json.Deserialize<Dictionary<string, object>>(Encoding.UTF8.GetString(files["project.json"]));
            if (manifest == null || Convert.ToString(manifest["type"]) != "web" || Convert.ToString(manifest["file"]) != "index.html")
                throw new InvalidDataException("Ожидается веб-проект Wallpaper Studio.");
            var root = Path.Combine(Path.GetDirectoryName(engine), "projects", "myprojects", "studio-" + id);
            // Each revision is immutable so a failed copy cannot damage the active wallpaper.
            Directory.CreateDirectory(root);
            if ((File.GetAttributes(root) & FileAttributes.ReparsePoint) != 0)
                throw new IOException("Папка проекта перенаправлена. Выбери новый макет.");
            string revision = "v-" + Guid.NewGuid().ToString("N");
            var directory = Path.Combine(root, revision);
            Directory.CreateDirectory(directory);
            foreach (var file in files)
            {
                if (file.Key == "project.json") continue;
                var target = Path.Combine(directory, file.Key.Replace('/', Path.DirectorySeparatorChar));
                Directory.CreateDirectory(Path.GetDirectoryName(target));
                File.WriteAllBytes(target, file.Value);
            }
            var project = Path.Combine(root, "project.json");
            if (File.Exists(project))
            {
                var original = json.Deserialize<Dictionary<string, object>>(File.ReadAllText(project));
                foreach (var key in new[] { "workshopid", "visibility" })
                    if (original != null && original.ContainsKey(key)) manifest[key] = original[key];
            }
            manifest["file"] = revision + "/index.html";
            manifest["preview"] = revision + "/preview.jpg";
            var temporary = Path.Combine(root, "project-" + Guid.NewGuid().ToString("N") + ".tmp");
            File.WriteAllText(temporary, json.Serialize(manifest), new UTF8Encoding(false));
            if (File.Exists(project)) File.Replace(temporary, project, null);
            else File.Move(temporary, project);

            EnsureEngineRunning(engine);
            RunEngine(engine, "-control openWallpaper -file " + Quote(project) + " -monitor 0");
            bool applied = false;
            for (int attempt = 0; attempt < 8; attempt++)
            {
                Thread.Sleep(650);
                var current = RunEngine(engine, "-control getWallpaper -monitor 0");
                if (SameWallpaper(current.Trim().Trim('"'), project) || ConfigUsesProject(engine, project))
                {
                    applied = true;
                    break;
                }
                if (attempt == 3)
                    RunEngine(engine, "-control openWallpaper -file " + Quote(project) + " -monitor 0");
            }
            var general = manifest["general"] as Dictionary<string, object>;
            var properties = general == null ? null : general["properties"] as Dictionary<string, object>;
            bool monitoring = properties != null && properties.ContainsKey("studiokey");
            if (monitoring)
                RunEngine(engine, "-control applyProperties -properties RAW~({\"studiokey\":\"" + pairingCode + "\"})~END -monitor 0");
            Reply(stream, "200 OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(json.Serialize(new {
                applied = applied,
                message = applied ? "Обои установлены на монитор 1." :
                    "Проект сохранён, команда отправлена в Wallpaper Engine. Подтвердить смену обоев не удалось. Проверь рабочий стол."
            })));
        }
        catch (Exception exception)
        {
            var message = exception is UnauthorizedAccessException ?
                "Нет доступа к папке Wallpaper Engine. Разреши запись в папку projects/myprojects и повтори установку." :
                exception.Message;
            Reply(stream, "400 Bad Request", "application/json; charset=utf-8",
                Encoding.UTF8.GetBytes(json.Serialize(new { error = message })));
        }
        finally { Monitor.Exit(installLock); }
    }

    private static Dictionary<string, byte[]> ReadProject(byte[] bytes)
    {
        var files = new Dictionary<string, byte[]>(StringComparer.Ordinal);
        using (var buffer = new MemoryStream(bytes, false))
        using (var zip = new ZipArchive(buffer, ZipArchiveMode.Read))
        {
            if (zip.Entries.Count > 150) throw new InvalidDataException("В проекте слишком много файлов.");
            long total = 0;
            foreach (var entry in zip.Entries)
            {
                if (!ProjectFiles.Contains(entry.FullName) &&
                    !Regex.IsMatch(entry.FullName, @"^assets/(starter|a[0-9a-f]{32})\.(jpg|png|gif|webp|avif)$"))
                    throw new InvalidDataException("Архив содержит неподдерживаемый файл.");
                total += entry.Length;
                if (total > MaxInstallBytes || entry.Length > MaxInstallBytes || files.ContainsKey(entry.FullName))
                    throw new InvalidDataException("Неверный размер или повторяющиеся файлы проекта.");
                using (var content = entry.Open())
                {
                    var data = new byte[(int)entry.Length];
                    int count = 0;
                    while (count < data.Length)
                    {
                        int next = content.Read(data, count, data.Length - count);
                        if (next == 0) throw new InvalidDataException("Архив повреждён.");
                        count += next;
                    }
                    files.Add(entry.FullName, data);
                }
            }
        }
        foreach (var required in new[] { "index.html", "project.json", "layout.js", "runtime.js", "wallpaper.css", "preview.jpg" })
            if (!files.ContainsKey(required)) throw new InvalidDataException("В проекте отсутствует файл " + required);
        return files;
    }

    private static string FindEngine()
    {
#if STUDIO_TEST
        var fixture = Environment.GetEnvironmentVariable("WALLPAPER_STUDIO_TEST_ENGINE");
        if (!String.IsNullOrEmpty(fixture)) return fixture;
#endif
        foreach (var name in new[] { "wallpaper64", "wallpaper32" })
        {
            foreach (var process in Process.GetProcessesByName(name))
            {
                using (process)
                {
                    try
                    {
                        var path = process.MainModule.FileName;
                        if (File.Exists(path)) return path;
                    }
                    catch (System.ComponentModel.Win32Exception) { }
                    catch (InvalidOperationException) { }
                }
            }
        }
        var steamRoots = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        using (var registry = Registry.CurrentUser.OpenSubKey(@"Software\Valve\Steam"))
        {
            if (registry != null)
            {
                var path = registry.GetValue("SteamPath") as string;
                if (!String.IsNullOrWhiteSpace(path)) steamRoots.Add(path);
            }
        }
        steamRoots.Add(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Steam"));
        var libraries = new HashSet<string>(steamRoots, StringComparer.OrdinalIgnoreCase);
        foreach (var root in steamRoots)
        {
            var vdf = Path.Combine(root, "steamapps", "libraryfolders.vdf");
            if (!File.Exists(vdf)) continue;
            foreach (Match match in Regex.Matches(File.ReadAllText(vdf), "(?m)^\\s*\"path\"\\s+\"([^\"]+)\""))
                libraries.Add(match.Groups[1].Value.Replace(@"\\", @"\"));
        }
        foreach (var root in libraries)
        {
            foreach (var exe in new[] { "wallpaper64.exe", "wallpaper32.exe" })
            {
                var path = Path.Combine(root, "steamapps", "common", "wallpaper_engine", exe);
                if (File.Exists(path)) return path;
            }
        }
        throw new FileNotFoundException("Wallpaper Engine не найден. Установи и запусти его через Steam, затем нажми кнопку ещё раз.");
    }

    private static void EnsureEngineRunning(string engine)
    {
#if STUDIO_TEST
        if (!String.IsNullOrEmpty(Environment.GetEnvironmentVariable("WALLPAPER_STUDIO_TEST_ENGINE"))) return;
#endif
        var name = Path.GetFileNameWithoutExtension(engine);
        var processes = Process.GetProcessesByName(name);
        bool running = processes.Length > 0;
        foreach (var process in processes) process.Dispose();
        if (running) return;
        using (Process.Start(new ProcessStartInfo(engine) {
            WorkingDirectory = Path.GetDirectoryName(engine), UseShellExecute = false, CreateNoWindow = true
        })) { }
        Thread.Sleep(4500);
    }

    private static string RunEngine(string engine, string arguments)
    {
        using (var process = Process.Start(new ProcessStartInfo(engine, arguments) {
            WorkingDirectory = Path.GetDirectoryName(engine), UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardOutput = true, RedirectStandardError = true, StandardOutputEncoding = Encoding.UTF8
        }))
        {
            var output = process.StandardOutput.ReadToEndAsync();
            var errors = process.StandardError.ReadToEndAsync();
            if (!process.WaitForExit(3500)) throw new IOException("Wallpaper Engine не отвечает. Запусти его через Steam и повтори установку.");
            if (process.ExitCode != 0) throw new IOException("Wallpaper Engine отклонил команду установки. Запусти его через Steam и повтори.");
            // Read both streams to avoid blocking on a full pipe.
            System.Threading.Tasks.Task.WaitAll(new System.Threading.Tasks.Task[] { output, errors }, 1000);
            return output.IsCompleted ? output.Result : "";
        }
    }

    private static string Quote(string value) { return "\"" + value.Replace("\"", "") + "\""; }

    private static bool SameWallpaper(string value, string project)
    {
        if (String.IsNullOrWhiteSpace(value)) return false;
        return String.Equals(value.Replace('/', '\\'), project.Replace('/', '\\'), StringComparison.OrdinalIgnoreCase);
    }

    private static bool ConfigUsesProject(string engine, string project)
    {
        try
        {
            var file = Path.Combine(Path.GetDirectoryName(engine), "config.json");
            if (!File.Exists(file)) return false;
            var config = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(file));
            foreach (var value in config.Values.OfType<Dictionary<string, object>>())
            {
                object general, setup, selected, monitor, path;
                var settings = value;
                if (settings.TryGetValue("general", out general) &&
                    (settings = general as Dictionary<string, object>) != null && settings.TryGetValue("wallpaperconfig", out setup) &&
                    (settings = setup as Dictionary<string, object>) != null && settings.TryGetValue("selectedwallpapers", out selected) &&
                    (settings = selected as Dictionary<string, object>) != null && settings.TryGetValue("Monitor0", out monitor) &&
                    (settings = monitor as Dictionary<string, object>) != null && settings.TryGetValue("file", out path) &&
                    SameWallpaper(Convert.ToString(path), project)) return true;
            }
        }
        catch (IOException) { }
        catch (ArgumentException) { }
        catch (InvalidOperationException) { }
        return false;
    }
}
