using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

internal static partial class StudioApp
{
    private const int Port = 44281;
    private const string Host = "127.0.0.1:44281";
    private const string Origin = "http://" + Host;
    private static readonly ConcurrentDictionary<string, byte[]> Icons = new ConcurrentDictionary<string, byte[]>();
    private static readonly Dictionary<string, Resource> Files = new Dictionary<string, Resource>
    {
        { "/", new Resource("index.html", "text/html; charset=utf-8") },
        { "/editor.css", new Resource("editor.css", "text/css; charset=utf-8") },
        { "/modules.css", new Resource("modules.css", "text/css; charset=utf-8") },
        { "/runtime.js", new Resource("runtime.js", "text/javascript; charset=utf-8") },
        { "/editor.js", new Resource("editor.js", "text/javascript; charset=utf-8") },
        { "/export.js", new Resource("export.js", "text/javascript; charset=utf-8") },
        { "/starter.jpg", new Resource("starter.jpg", "image/jpeg") },
        { "/blackletter.ttf", new Resource("blackletter.ttf", "font/ttf") },
        { "/font-OFL.txt", new Resource("font-OFL.txt", "text/plain; charset=utf-8") },
        { "/NAudio-LICENSE.txt", new Resource("NAudio-LICENSE.txt", "text/plain; charset=utf-8") }
    };
    private static volatile byte[] snapshot;
    private static byte[] oldEnglish;
    private static string pairingCode;
    private static string pairingPath;

    [STAThread]
    private static int Main(string[] args)
    {
        AppDomain.CurrentDomain.AssemblyResolve += (sender, eventArgs) => {
            if (new AssemblyName(eventArgs.Name).Name != "NAudio") return null;
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("NAudio.dll"))
            using (var memory = new MemoryStream())
            {
                if (stream == null) return null;
                stream.CopyTo(memory);
                return Assembly.Load(memory.ToArray());
            }
        };
        bool noBrowser = args.Contains("--no-browser");
        try
        {
            using (var instance = new Mutex(false, @"Local\WallpaperStudio-44281"))
            {
                try
                {
                    if (!instance.WaitOne(0))
                    {
                        if (!noBrowser) OpenEditor();
                        return 0;
                    }
                }
                catch (AbandonedMutexException) { }
                try
                {
                    pairingCode = LoadCode();
                    pairingPath = "/bridge/" + pairingCode + "/";
                    foreach (var resource in Files.Values) resource.Load();
                    oldEnglish = LoadOldEnglish();
                    var listener = new TcpListener(IPAddress.Loopback, Port);
                    listener.Server.ExclusiveAddressUse = true;
                    listener.Start(24);
                    var sampler = new Thread(SampleLoop) { IsBackground = true };
                    sampler.Start();
                    var media = new Thread(MediaLoop) { IsBackground = true };
                    media.SetApartmentState(ApartmentState.MTA);
                    media.Start();
                    var server = new Thread(() => Serve(listener)) { IsBackground = true };
                    server.Start();
                    if (noBrowser)
                    {
                        Thread.Sleep(Timeout.Infinite);
                        return 0;
                    }
                    try { RunTray(); }
                    finally { listener.Stop(); }
                    return 0;
                }
                finally { instance.ReleaseMutex(); }
            }
        }
        catch (Exception exception)
        {
            if (!noBrowser) MessageBox.Show("Не удалось запустить Wallpaper Studio.\n\n" + exception.Message, "Wallpaper Studio",
                MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    private static void OpenEditor()
    {
        Process.Start(new ProcessStartInfo(Origin + "/") { UseShellExecute = true });
    }

    private static byte[] LoadOldEnglish()
    {
        const string filename = "oldenglishtextmt.ttf";
        var profile = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        if (String.IsNullOrEmpty(profile)) profile = Environment.GetEnvironmentVariable("USERPROFILE") ?? "";
        var downloads = Path.Combine(profile, "Downloads");
        var candidates = new[] {
            Path.Combine(AppDomain.CurrentDomain.BaseDirectory, filename),
            Path.Combine(downloads, "old-english-text-mt", filename),
            Path.Combine(downloads, filename)
        };
        foreach (var path in candidates)
        {
            try
            {
                var file = new FileInfo(path);
                if (file.Exists && file.Length > 0 && file.Length <= 9 * 1024 * 1024)
                    return File.ReadAllBytes(path);
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }
        return null;
    }

    private static void RunTray()
    {
        using (var context = new ApplicationContext())
        using (var menu = new ContextMenuStrip())
        using (var iconStream = typeof(StudioApp).Assembly.GetManifestResourceStream("wallpaper-studio.ico"))
        using (var trayIcon = new Icon(iconStream, SystemInformation.SmallIconSize))
        using (var icon = new NotifyIcon())
        {
            menu.Items.Add("Открыть конструктор", null, (sender, args) => OpenEditor());
            menu.Items.Add("Выйти", null, (sender, args) => context.ExitThread());
            icon.Text = "Wallpaper Studio";
            icon.Icon = trayIcon;
            icon.ContextMenuStrip = menu;
            icon.DoubleClick += (sender, args) => OpenEditor();
            icon.Visible = true;
            OpenEditor();
            Application.Run(context);
            icon.Visible = false;
        }
    }

    private static void Serve(TcpListener listener)
    {
        try
        {
            while (true)
            {
                var client = listener.AcceptTcpClient();
                ThreadPool.QueueUserWorkItem(_ => Handle(client));
            }
        }
        catch (SocketException) { }
        catch (ObjectDisposedException) { }
    }

    private static string LoadCode()
    {
        var folder = Environment.GetEnvironmentVariable("WALLPAPER_STUDIO_DATA");
        if (String.IsNullOrWhiteSpace(folder))
            folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "WallpaperStudio");
        Directory.CreateDirectory(folder);
        var file = Path.Combine(folder, "pairing-key.txt");
        var code = File.Exists(file) ? File.ReadAllText(file).Trim() : "";
        if (Regex.IsMatch(code, "^[0-9a-f]{48}$")) return code;
        byte[] random = new byte[24];
        using (var source = RandomNumberGenerator.Create()) source.GetBytes(random);
        code = BitConverter.ToString(random).Replace("-", "").ToLowerInvariant();
        File.WriteAllText(file, code, new UTF8Encoding(false));
        return code;
    }

    private static void SampleLoop()
    {
        var json = new JavaScriptSerializer { MaxJsonLength = 4000000 };
        while (true)
        {
            try
            {
                using (var sampler = new Sampler())
                {
                    // Wallpaper Engine freezes web wallpapers while the desktop is covered.
                    // Keep the counters warm and the latest snapshot ready independently.
                    while (true)
                    {
                        snapshot = Encoding.UTF8.GetBytes(json.Serialize(sampler.Sample()));
                        Thread.Sleep(2000);
                    }
                }
            }
            catch (Exception)
            {
                // Keep the last successful sample during recovery. Its timestamp lets
                // clients distinguish stale readings from current measurements.
                Thread.Sleep(3000);
            }
        }
    }

    private static void Handle(TcpClient client)
    {
        using (client)
        {
            try
            {
                client.ReceiveTimeout = 1250;
                client.SendTimeout = 2500;
                var stream = client.GetStream();
                var header = new StringBuilder();
                while (header.Length < 8192)
                {
                    int next = stream.ReadByte();
                    if (next < 0) return;
                    header.Append((char)next);
                    int end = header.Length - 1;
                    if (end >= 3 && header[end] == '\n' && header[end - 1] == '\r' &&
                        header[end - 2] == '\n' && header[end - 3] == '\r') break;
                }
                var lines = header.ToString().Split(new[] { "\r\n" }, StringSplitOptions.None);
                var request = lines[0].Split(' ');
                if (request.Length != 3 || Header(lines, "Host") != Host) { Reject(stream); return; }
                var source = Header(lines, "Origin");
                var method = request[0];
                var path = request[1].Split('?')[0];
                if (method == "POST" && path == "/api/install")
                {
                    if (source != Origin || Header(lines, "X-Wallpaper-Studio") != pairingCode ||
                        Header(lines, "Content-Type") != "application/zip") { Reject(stream); return; }
                    InstallRequest(client, stream, lines);
                    return;
                }
                if (method == "GET" && path == "/old-english.ttf")
                {
                    if (oldEnglish == null || (source != null && source != Origin)) Reject(stream);
                    else Reply(stream, "200 OK", "font/ttf", oldEnglish, null, false, true);
                    return;
                }
                if (method == "GET" && path == "/api/pairing" && Header(lines, "X-Wallpaper-Studio") == "editor" &&
                    (source == null || source == Origin))
                {
                    Reply(stream, "200 OK", "application/json", Encoding.UTF8.GetBytes("{\"key\":\"" + pairingCode + "\"}"));
                    return;
                }

                if (path.StartsWith(pairingPath, StringComparison.Ordinal) &&
                    (source == null || source == "null" || source == Origin))
                {
                    var suffix = path.Substring(pairingPath.Length);
                    var cors = source == "null" ? "null" : Origin;
                    if (method == "GET" && (suffix == "audio" || suffix == "media"))
                    {
                        Interlocked.Exchange(ref lastMediaRequest, DateTime.UtcNow.Ticks);
                        Reply(stream, "200 OK", "application/json; charset=utf-8", suffix == "audio" ? AudioSnapshot() : mediaSnapshot, cors);
                        return;
                    }
                    if (method == "OPTIONS" && (suffix == "stats" || suffix == "audio" || suffix == "media"))
                    {
                        Reply(stream, "204 No Content", "text/plain", new byte[0], cors);
                        return;
                    }
                    if (method == "GET" && suffix == "stats")
                    {
                        var data = snapshot;
                        if (data == null) Reply(stream, "503 Service Unavailable", "application/json", new byte[0], cors);
                        else Reply(stream, "200 OK", "application/json; charset=utf-8", data, cors);
                        return;
                    }
                    byte[] icon;
                    if (method == "GET" && suffix.StartsWith("icon/") && Icons.TryGetValue(suffix.Substring(5), out icon))
                    {
                        Reply(stream, "200 OK", "image/png", icon, cors, true);
                        return;
                    }
                }

                Resource resource;
                if (method == "GET" && Files.TryGetValue(path, out resource))
                {
                    Reply(stream, "200 OK", resource.Type, resource.Data, null, resource.Type == "image/jpeg");
                    return;
                }
                Reject(stream);
            }
            catch (IOException) { }
            catch (SocketException) { }
            catch (ObjectDisposedException) { }
        }
    }

    private static string Header(string[] lines, string name)
    {
        var prefix = name + ":";
        var line = lines.FirstOrDefault(x => x.StartsWith(prefix, StringComparison.OrdinalIgnoreCase));
        return line == null ? null : line.Substring(prefix.Length).Trim();
    }

    private static void Reject(Stream stream) { Reply(stream, "404 Not Found", "text/plain", new byte[0]); }

    private static void Reply(Stream stream, string status, string type, byte[] data, string cors = null, bool cache = false, bool sameOrigin = false)
    {
        var header = "HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + data.Length +
            "\r\nCache-Control: " + (cache ? "private, max-age=900" : "no-store") +
            "\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n";
        if (type.StartsWith("text/html"))
            header += "X-Frame-Options: DENY\r\nContent-Security-Policy: default-src 'self'; " +
                "script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' blob:; " +
                "media-src blob:; connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com; " +
                "base-uri 'none'; frame-ancestors 'none'; object-src 'none'\r\n";
        if (sameOrigin) header += "Cross-Origin-Resource-Policy: same-origin\r\n";
        if (cors != null)
            header += "Access-Control-Allow-Origin: " + cors + "\r\nVary: Origin\r\nAccess-Control-Allow-Methods: GET, OPTIONS\r\nAccess-Control-Allow-Private-Network: true\r\n";
        var bytes = Encoding.ASCII.GetBytes(header + "\r\n");
        stream.Write(bytes, 0, bytes.Length);
        stream.Write(data, 0, data.Length);
    }

    private sealed class Resource
    {
        private readonly string name;
        public readonly string Type;
        public byte[] Data { get; private set; }

        public Resource(string name, string type)
        {
            this.name = name;
            Type = type;
        }

        public void Load()
        {
            using (var resource = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
            using (var memory = new MemoryStream())
            {
                if (resource == null) throw new InvalidDataException("Missing resource " + name);
                resource.CopyTo(memory);
                Data = memory.ToArray();
            }
        }
    }
}
