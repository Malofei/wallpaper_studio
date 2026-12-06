using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using Microsoft.Win32;

internal static partial class StudioApp
{
    internal sealed class Sampler : IDisposable
    {
        private readonly PerfCounters perf = new PerfCounters();
        private readonly Stopwatch time = Stopwatch.StartNew();
        private readonly Dictionary<string, AppDetails> details = new Dictionary<string, AppDetails>(StringComparer.OrdinalIgnoreCase);
        private Dictionary<int, ProcessSample> previous = new Dictionary<int, ProcessSample>();
        private ulong lastIdle, lastTotal;
        private double lastTime;
        private string lastAdapter;
        private long lastRx, lastTx;
        private readonly string cpuName = ReadRegistry(@"HARDWARE\DESCRIPTION\System\CentralProcessor\0", "ProcessorNameString");
        private readonly string windowsBuild = ReadRegistry(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion", "CurrentBuild");
        private readonly DisplayDevice[] displays = ReadDisplays();
        private readonly Queue<HistorySample> history = new Queue<HistorySample>();

        private sealed class HistorySample
        {
            public long timestamp;
            public double? cpu, gpu, ram, disk, rx, tx;
        }

        public object Sample()
        {
            double now = time.Elapsed.TotalSeconds;
            double elapsed = now - lastTime;
            bool warm = lastTime > 0;
            lastTime = now;
            perf.Read();

            double? cpu = null;
            ulong idle, kernel, user;
            if (Native.GetSystemTimes(out idle, out kernel, out user))
            {
                ulong total = kernel + user;
                if (warm && total > lastTotal && idle >= lastIdle)
                    cpu = Percent(100.0 * (1.0 - (double)(idle - lastIdle) / (total - lastTotal)));
                lastIdle = idle;
                lastTotal = total;
            }
            var mem = new Native.MemoryStatus { Length = (uint)Marshal.SizeOf(typeof(Native.MemoryStatus)) };
            bool memoryAvailable = Native.GlobalMemoryStatusEx(ref mem);
            var gpuRows = perf.Array(perf.Gpu, true);
            var vramRows = perf.Array(perf.Vram, true);
            var gpuByEngine = new Dictionary<string, double>();
            var gpuByPid = new Dictionary<int, Dictionary<string, double>>();
            if (gpuRows != null)
            {
                foreach (var row in gpuRows)
                {
                    int separator = row.Key.IndexOf("_luid_", StringComparison.Ordinal);
                    int pid;
                    if (separator <= 4 || !row.Key.StartsWith("pid_") || !Int32.TryParse(row.Key.Substring(4, separator - 4), out pid))
                        continue;
                    string engine = row.Key.Substring(separator + 1);
                    Add(gpuByEngine, engine, row.Value);
                    Dictionary<string, double> engines;
                    if (!gpuByPid.TryGetValue(pid, out engines))
                        gpuByPid[pid] = engines = new Dictionary<string, double>();
                    Add(engines, engine, row.Value);
                }
            }
            var network = ReadNetwork(elapsed);
            var groups = ReadProcesses(elapsed, warm, gpuRows != null, gpuByPid);
            long timestamp = (DateTime.UtcNow.Ticks - 621355968000000000L) / TimeSpan.TicksPerMillisecond;
            double? gpu = gpuRows == null ? null : (double?)Percent(gpuByEngine.Values.DefaultIfEmpty(0).Max());
            double? disk = perf.Value(perf.Disk, false);
            history.Enqueue(new HistorySample {
                timestamp = timestamp, cpu = cpu, gpu = gpu, disk = disk,
                ram = memoryAvailable && mem.TotalPhysical > 0
                    ? (double?)(100.0 * (mem.TotalPhysical - mem.AvailablePhysical) / mem.TotalPhysical) : null,
                rx = network.Rx, tx = network.Tx
            });
            while (history.Count > 64 || history.Peek().timestamp < timestamp - 120000) history.Dequeue();
            return new
            {
                timestamp = timestamp, history = history.ToArray(),
                cpu = cpu, cpuName = cpuName, logicalProcessors = Environment.ProcessorCount,
                memoryUsed = memoryAvailable ? (ulong?)(mem.TotalPhysical - mem.AvailablePhysical) : null,
                memoryTotal = memoryAvailable ? (ulong?)mem.TotalPhysical : null,
                gpu = gpu,
                gpuName = string.Join(" / ", displays.Select(x => x.Name)),
                vramUsed = vramRows == null ? null : (long?)vramRows.Values.Sum(),
                vramTotal = (long)displays.Sum(x => x.Memory),
                disk = disk, diskRead = perf.Value(perf.DiskRead, true),
                diskWrite = perf.Value(perf.DiskWrite, true),
                rx = network.Rx, tx = network.Tx, adapter = network.Name,
                osBuild = windowsBuild, uptime = Native.GetTickCount64() / 1000,
                groups = groups
            };
        }

        private IEnumerable<AppGroup> ReadProcesses(double elapsed, bool warm, bool gpuAvailable,
            Dictionary<int, Dictionary<string, double>> gpuByPid)
        {
            var next = new Dictionary<int, ProcessSample>();
            var groups = new Dictionary<string, AppGroup>(StringComparer.OrdinalIgnoreCase);
            int currentSession;
            using (var current = Process.GetCurrentProcess()) currentSession = current.SessionId;
            foreach (var proc in Process.GetProcesses())
            {
                using (proc)
                {
                    if (proc.Id == 0) continue;
                    string name;
                    try { name = proc.ProcessName; }
                    catch (InvalidOperationException) { continue; }
                    catch (System.ComponentModel.Win32Exception) { continue; }
                    long? mem = ReadProcess(() => proc.WorkingSet64);
                    bool window = ReadProcess(() => proc.MainWindowHandle != IntPtr.Zero).GetValueOrDefault();
                    int? session = ReadProcess(() => proc.SessionId);
                    var native = Native.OpenProcess(0x1000, false, proc.Id);
                    long? cpu = null;
                    ulong? io = null;
                    ulong creation = 0;
                    string image = null;
                    if (native != IntPtr.Zero)
                    {
                        try
                        {
                            ulong exit, kernel, user;
                            if (Native.GetProcessTimes(native, out creation, out exit, out kernel, out user))
                                cpu = (long)(kernel + user);
                            Native.IoCounters counters;
                            if (Native.GetProcessIoCounters(native, out counters))
                                io = counters.ReadBytes + counters.WriteBytes;
                            var buffer = new StringBuilder(1024);
                            int length = buffer.Capacity;
                            if (Native.QueryFullProcessImageName(native, 0, buffer, ref length)) image = buffer.ToString();
                        }
                        finally { Native.CloseHandle(native); }
                    }
                    string key = image ?? (name + "|" + session);
                    AppGroup group;
                    if (!groups.TryGetValue(key, out group))
                    {
                        var info = Describe(key, name, image, session == currentSession);
                        groups[key] = group = new AppGroup { key = info.Id, name = info.Name, icon = info.Icon,
                            image = name + (name == "System" ? "" : ".exe") };
                    }

                    var item = new ProcessRow { pid = proc.Id, cpu = null, memory = mem,
                        io = null, gpu = gpuAvailable ? (double?)0 : null, window = window };
                    ProcessSample old;
                    if (warm && creation != 0 && previous.TryGetValue(proc.Id, out old) && old.Creation == creation)
                    {
                        if (cpu.HasValue && old.Cpu.HasValue && cpu >= old.Cpu)
                            item.cpu = Round(100.0 * (cpu.Value - old.Cpu.Value) / (elapsed * TimeSpan.TicksPerSecond * Environment.ProcessorCount));
                        if (io.HasValue && old.Io.HasValue && io >= old.Io)
                            item.io = Round((io.Value - old.Io.Value) / elapsed);
                    }
                    next[proc.Id] = new ProcessSample { Creation = creation, Cpu = cpu, Io = io };
                    Dictionary<string, double> engines;
                    if (gpuByPid.TryGetValue(proc.Id, out engines))
                    {
                        item.gpu = Percent(engines.Values.Max());
                        foreach (var engine in engines) Add(group.Engines, engine.Key, engine.Value);
                    }
                    group.items.Add(item);
                }
            }
            previous = next;
            foreach (var group in groups.Values)
            {
                group.window = group.items.Any(x => x.window);
                group.memory = group.items.Any(x => x.memory.HasValue) ? (long?)group.items.Sum(x => x.memory) : null;
                group.cpu = Sum(group.items.Select(x => x.cpu), true);
                group.io = Sum(group.items.Select(x => x.io), false);
                group.gpu = gpuAvailable ? (double?)Percent(group.Engines.Values.DefaultIfEmpty(0).Max()) : null;
            }
            return groups.Values.OrderByDescending(x => x.memory.GetValueOrDefault()).ToArray();
        }

        private AppDetails Describe(string key, string name, string path, bool sameSession)
        {
            AppDetails info;
            if (details.TryGetValue(key, out info)) return info;
            string id;
            using (var hash = SHA256.Create())
                id = BitConverter.ToString(hash.ComputeHash(Encoding.UTF8.GetBytes(key.ToUpperInvariant()))).Replace("-", "");
            info = new AppDetails { Name = name, Id = id };
            if (path != null)
            {
                try
                {
                    var description = FileVersionInfo.GetVersionInfo(path).FileDescription;
                    if (!string.IsNullOrWhiteSpace(description)) info.Name = description.Trim();
                    if (sameSession && !path.StartsWith(@"\\", StringComparison.Ordinal) && Icons.Count < 256)
                    {
                        if (!Icons.ContainsKey(id))
                        {
                            using (var icon = Icon.ExtractAssociatedIcon(path))
                            using (var png = new MemoryStream())
                            {
                                if (icon != null)
                                {
                                    using (var image = icon.ToBitmap()) image.Save(png, ImageFormat.Png);
                                    Icons.TryAdd(id, png.ToArray());
                                }
                            }
                        }
                        if (Icons.ContainsKey(id)) info.Icon = id;
                    }
                }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
                catch (ArgumentException) { }
                catch (System.ComponentModel.Win32Exception) { }
                catch (ExternalException) { }
            }
            if (details.Count >= 512) details.Clear();
            details[key] = info;
            return info;
        }

        private NetworkSample ReadNetwork(double elapsed)
        {
            uint index;
            var reading = new NetworkSample();
            try
            {
                var active = NetworkInterface.GetAllNetworkInterfaces().Where(n => n.OperationalStatus == OperationalStatus.Up &&
                    n.NetworkInterfaceType != NetworkInterfaceType.Loopback);
                NetworkInterface adapter = null;
                if (Native.GetBestInterface(BitConverter.ToUInt32(new byte[] { 1, 1, 1, 1 }, 0), out index) == 0)
                    adapter = active.FirstOrDefault(n => GetInterfaceIndex(n) == index);
                if (adapter == null) adapter = active.FirstOrDefault(n => n.GetIPProperties().GatewayAddresses.Count > 0);
                if (adapter == null) { lastAdapter = null; return reading; }
                var stats = adapter.GetIPStatistics();
                reading.Name = adapter.Name;
                if (lastAdapter == adapter.Id)
                {
                    reading.Rx = Round(Math.Max(0, stats.BytesReceived - lastRx) / elapsed);
                    reading.Tx = Round(Math.Max(0, stats.BytesSent - lastTx) / elapsed);
                }
                lastAdapter = adapter.Id;
                lastRx = stats.BytesReceived;
                lastTx = stats.BytesSent;
            }
            catch (NetworkInformationException) { lastAdapter = null; }
            return reading;
        }

        private static int GetInterfaceIndex(NetworkInterface adapter)
        {
            try
            {
                var ipv4 = adapter.GetIPProperties().GetIPv4Properties();
                return ipv4 == null ? -1 : ipv4.Index;
            }
            catch (NetworkInformationException) { return -1; }
        }

        public void Dispose() { perf.Dispose(); }
    }

    private static T? ReadProcess<T>(Func<T> read) where T : struct
    {
        try { return read(); }
        catch (InvalidOperationException) { return null; }
        catch (System.ComponentModel.Win32Exception) { return null; }
    }

    private static string ReadRegistry(string key, string value)
    {
        using (var sub = Registry.LocalMachine.OpenSubKey(key))
            return sub == null ? "" : Convert.ToString(sub.GetValue(value), CultureInfo.InvariantCulture).Trim();
    }

    private static DisplayDevice[] ReadDisplays()
    {
        var values = new Dictionary<string, DisplayDevice>();
        var names = new HashSet<string>();
        for (uint index = 0; ; index++)
        {
            var display = new Native.DisplayDevice { Size = Marshal.SizeOf(typeof(Native.DisplayDevice)) };
            if (!Native.EnumDisplayDevices(null, index, ref display, 0)) break;
            if ((display.Flags & 1) != 0 && !String.IsNullOrWhiteSpace(display.Description)) names.Add(display.Description);
        }
        try
        {
            using (var video = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}"))
            {
                if (video != null)
                {
                    foreach (var key in video.GetSubKeyNames().Where(x => Regex.IsMatch(x, @"^\d{4}$")))
                    {
                        using (var entry = video.OpenSubKey(key))
                        {
                            if (entry == null) continue;
                            var name = entry.GetValue("DriverDesc") as string;
                            if (String.IsNullOrWhiteSpace(name) || name.IndexOf("remote", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                name.IndexOf("virtual", StringComparison.OrdinalIgnoreCase) >= 0 || name.Contains("Basic Display")) continue;
                            object memory = entry.GetValue("HardwareInformation.qwMemorySize");
                            values[name] = new DisplayDevice { Name = name, Memory = memory is long ? (long)memory : 0 };
                        }
                    }
                }
            }
        }
        catch (System.Security.SecurityException) { }
        catch (UnauthorizedAccessException) { }
        foreach (var name in names)
            if (!values.ContainsKey(name)) values.Add(name, new DisplayDevice { Name = name });
        return values.Values.ToArray();
    }

    private static double? Sum(IEnumerable<double?> series, bool percent)
    {
        var numbers = series.Where(x => x.HasValue).Select(x => x.Value).ToArray();
        if (numbers.Length == 0) return null;
        return percent ? Percent(numbers.Sum()) : Round(numbers.Sum());
    }

    private static double Percent(double n) { return Round(Math.Min(100, n)); }
    private static double Round(double n) { return Math.Round(Math.Max(0, n), 2); }

    private static void Add(Dictionary<string, double> values, string name, double value)
    {
        double previous;
        values.TryGetValue(name, out previous);
        values[name] = previous + value;
    }

    private sealed class AppDetails { public string Name, Icon, Id; }
    private sealed class DisplayDevice { public string Name; public long Memory; }
    private sealed class NetworkSample { public string Name; public double? Rx, Tx; }
    private struct ProcessSample { public ulong Creation; public long? Cpu; public ulong? Io; }

    private sealed class AppGroup
    {
        public string key, name, image, icon;
        public bool window;
        public double? cpu, gpu, io;
        public long? memory;
        public readonly List<ProcessRow> items = new List<ProcessRow>();
        [ScriptIgnore] public readonly Dictionary<string, double> Engines = new Dictionary<string, double>();
    }

    private sealed class ProcessRow
    {
        public int pid;
        public double? cpu, gpu, io;
        public long? memory;
        public bool window;
    }

    private sealed class PerfCounters : IDisposable
    {
        private const uint MoreData = 0x800007d2;
        private const uint DoubleValue = 0x200;
        private const uint NoCap = 0x8000;
        private readonly IntPtr query;
        private bool collected;
        public readonly IntPtr Gpu, Vram, Disk, DiskRead, DiskWrite;

        public PerfCounters()
        {
            if (Native.PdhOpenQuery(null, IntPtr.Zero, out query) != 0) return;
            Gpu = Counter(@"\GPU Engine(*)\Utilization Percentage");
            Vram = Counter(@"\GPU Adapter Memory(*)\Dedicated Usage");
            Disk = Counter(@"\PhysicalDisk(_Total)\% Disk Time");
            DiskRead = Counter(@"\PhysicalDisk(_Total)\Disk Read Bytes/sec");
            DiskWrite = Counter(@"\PhysicalDisk(_Total)\Disk Write Bytes/sec");
        }

        private IntPtr Counter(string path)
        {
            IntPtr counter;
            return Native.PdhAddEnglishCounter(query, path, IntPtr.Zero, out counter) == 0 ? counter : IntPtr.Zero;
        }

        public void Read() { collected = query != IntPtr.Zero && Native.PdhCollectQueryData(query) == 0; }

        public double? Value(IntPtr counter, bool uncapped)
        {
            if (!collected || counter == IntPtr.Zero) return null;
            Native.CounterValue data;
            if (Native.PdhGetFormattedCounterValue(counter, DoubleValue | (uncapped ? NoCap : 0), IntPtr.Zero, out data) != 0 ||
                data.Status > 1 || Double.IsNaN(data.Value) || Double.IsInfinity(data.Value)) return null;
            return Round(data.Value);
        }

        public Dictionary<string, double> Array(IntPtr counter, bool uncapped)
        {
            if (!collected || counter == IntPtr.Zero) return null;
            uint size = 0, count = 0;
            uint format = DoubleValue | (uncapped ? NoCap : 0);
            uint result = Native.PdhGetFormattedCounterArray(counter, format, ref size, ref count, IntPtr.Zero);
            if (result != MoreData || size == 0) return null;
            var buffer = Marshal.AllocHGlobal((int)size);
            try
            {
                if (Native.PdhGetFormattedCounterArray(counter, format, ref size, ref count, buffer) != 0) return null;
                var values = new Dictionary<string, double>();
                int stride = Marshal.SizeOf(typeof(Native.CounterItem));
                for (int i = 0; i < count; i++)
                {
                    var item = (Native.CounterItem)Marshal.PtrToStructure(IntPtr.Add(buffer, stride * i), typeof(Native.CounterItem));
                    if (item.Name != IntPtr.Zero && item.Data.Status <= 1 &&
                        !Double.IsNaN(item.Data.Value) && !Double.IsInfinity(item.Data.Value))
                        values[Marshal.PtrToStringUni(item.Name)] = Math.Max(0, item.Data.Value);
                }
                return values.Count == 0 ? null : values;
            }
            finally { Marshal.FreeHGlobal(buffer); }
        }

        public void Dispose() { if (query != IntPtr.Zero) Native.PdhCloseQuery(query); }
    }

    private static class Native
    {
        [StructLayout(LayoutKind.Sequential)] public struct MemoryStatus
        {
            public uint Length, Load;
            public ulong TotalPhysical, AvailablePhysical, TotalPageFile, AvailablePageFile;
            public ulong TotalVirtual, AvailableVirtual, AvailableExtended;
        }
        [StructLayout(LayoutKind.Sequential)] public struct IoCounters
        {
            public ulong ReadOperations, WriteOperations, OtherOperations, ReadBytes, WriteBytes, OtherBytes;
        }
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct DisplayDevice
        {
            public int Size;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string Name;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string Description;
            public int Flags;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceId;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string RegistryKey;
        }
        [StructLayout(LayoutKind.Explicit, Size = 16)] public struct CounterValue
        {
            [FieldOffset(0)] public uint Status;
            [FieldOffset(8)] public double Value;
        }
        [StructLayout(LayoutKind.Sequential)] public struct CounterItem
        {
            public IntPtr Name;
            public CounterValue Data;
        }

        [DllImport("kernel32.dll")] public static extern bool GetSystemTimes(out ulong idle, out ulong kernel, out ulong user);
        [DllImport("kernel32.dll")] public static extern ulong GetTickCount64();
        [DllImport("kernel32.dll")] public static extern bool GlobalMemoryStatusEx(ref MemoryStatus status);
        [DllImport("kernel32.dll")] public static extern IntPtr OpenProcess(uint access, bool inherit, int id);
        [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr handle);
        [DllImport("kernel32.dll")] public static extern bool GetProcessTimes(IntPtr process, out ulong creation, out ulong exit, out ulong kernel, out ulong user);
        [DllImport("kernel32.dll")] public static extern bool GetProcessIoCounters(IntPtr process, out IoCounters counters);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern bool QueryFullProcessImageName(IntPtr process, int flags, StringBuilder name, ref int length);
        [DllImport("iphlpapi.dll")] public static extern uint GetBestInterface(uint address, out uint index);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool EnumDisplayDevices(string name, uint index, ref DisplayDevice display, uint flags);
        [DllImport("pdh.dll", CharSet = CharSet.Unicode)] public static extern uint PdhOpenQuery(string source, IntPtr user, out IntPtr query);
        [DllImport("pdh.dll", CharSet = CharSet.Unicode)] public static extern uint PdhAddEnglishCounter(IntPtr query, string path, IntPtr user, out IntPtr counter);
        [DllImport("pdh.dll")] public static extern uint PdhCollectQueryData(IntPtr query);
        [DllImport("pdh.dll")] public static extern uint PdhCloseQuery(IntPtr query);
        [DllImport("pdh.dll")] public static extern uint PdhGetFormattedCounterValue(IntPtr counter, uint format, IntPtr type, out CounterValue value);
        [DllImport("pdh.dll", CharSet = CharSet.Unicode)] public static extern uint PdhGetFormattedCounterArray(IntPtr counter, uint format, ref uint size, ref uint count, IntPtr buffer);
    }
}
