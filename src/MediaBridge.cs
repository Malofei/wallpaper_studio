using System;
using System.IO;
using System.Linq;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
using System.Web.Script.Serialization;
using Windows.Foundation;
using Windows.Media.Control;
using Windows.Storage.Streams;
using NAudio.CoreAudioApi;
using NAudio.Dsp;
using NAudio.Wave;

internal static partial class StudioApp
{
    private static long lastMediaRequest;
    private static volatile byte[] mediaSnapshot = System.Text.Encoding.UTF8.GetBytes("{\"available\":false}");
    private static volatile byte[] audioSnapshot = System.Text.Encoding.UTF8.GetBytes("{\"available\":false,\"levels\":[]}");
    private static volatile OutputSpectrum activeSpectrum;

    private static byte[] AudioSnapshot()
    {
        var audio = activeSpectrum;
        if (audio == null) return audioSnapshot;
        var json = new JavaScriptSerializer();
        return System.Text.Encoding.UTF8.GetBytes(json.Serialize(new { available = audio.Available, levels = audio.Read() }));
    }

    private static T Complete<T>(IAsyncOperation<T> operation)
    {
        var deadline = DateTime.UtcNow.AddSeconds(3);
        while (operation.Status == AsyncStatus.Started && DateTime.UtcNow < deadline) Thread.Sleep(20);
        if (operation.Status == AsyncStatus.Started) { operation.Cancel(); throw new TimeoutException(); }
        try { return operation.GetResults(); }
        finally { operation.Close(); }
    }

    private static void MediaLoop()
    {
        var json = new JavaScriptSerializer { MaxJsonLength = 4000000 };
        while (true)
        {
            if (DateTime.UtcNow.Ticks - Interlocked.Read(ref lastMediaRequest) > TimeSpan.FromSeconds(5).Ticks)
            {
                Thread.Sleep(400);
                continue;
            }
            try
            {
                using (var audio = new OutputSpectrum())
                {
                    activeSpectrum = audio;
                    GlobalSystemMediaTransportControlsSessionManager manager = null;
                    DateTime nextMetadata = DateTime.MinValue, nextDevice = DateTime.MinValue, nextManager = DateTime.MinValue;
                    while (DateTime.UtcNow.Ticks - Interlocked.Read(ref lastMediaRequest) < TimeSpan.FromSeconds(5).Ticks)
                    {
                        audioSnapshot = System.Text.Encoding.UTF8.GetBytes(json.Serialize(new {
                            available = audio.Available, timestamp = DateTime.UtcNow.Ticks, levels = audio.Read()
                        }));
                        if (DateTime.UtcNow >= nextMetadata)
                        {
                            nextMetadata = DateTime.UtcNow.AddSeconds(1.3);
                            try
                            {
                                if (manager == null && DateTime.UtcNow >= nextManager)
                                    manager = Complete(GlobalSystemMediaTransportControlsSessionManager.RequestAsync());
                                var session = manager == null ? null : manager.GetCurrentSession();
                                if (session == null)
                                    mediaSnapshot = System.Text.Encoding.UTF8.GetBytes(json.Serialize(audio.Source()));
                                else
                                {
                                    var info = Complete(session.TryGetMediaPropertiesAsync());
                                    var state = session.GetPlaybackInfo().PlaybackStatus.ToString().ToLowerInvariant();
                                    var cover = "";
                                    if (info.Thumbnail != null)
                                    {
                                        using (var image = Complete(info.Thumbnail.OpenReadAsync()))
                                        {
                                            if (image.Size > 0 && image.Size < 1500000)
                                            {
                                                using (var reader = new DataReader(image))
                                                {
                                                    Complete(reader.LoadAsync((uint)image.Size));
                                                    var bytes = new byte[(int)image.Size];
                                                    reader.ReadBytes(bytes);
                                                    var mime = image.ContentType;
                                                    if (mime == "image/png" || mime == "image/jpeg" || mime == "image/webp")
                                                        cover = "data:" + mime + ";base64," + Convert.ToBase64String(bytes);
                                                }
                                            }
                                        }
                                    }
                                    mediaSnapshot = System.Text.Encoding.UTF8.GetBytes(json.Serialize(new {
                                        available = true, title = info.Title, artist = info.Artist, cover = cover, state = state,
                                        source = session.SourceAppUserModelId
                                    }));
                                }
                            }
                            catch (Exception)
                            {
                                manager = null;
                                nextManager = DateTime.UtcNow.AddSeconds(12);
                                mediaSnapshot = System.Text.Encoding.UTF8.GetBytes(json.Serialize(audio.Source()));
                            }
                        }
                        if (DateTime.UtcNow >= nextDevice)
                        {
                            audio.RefreshDevice();
                            nextDevice = DateTime.UtcNow.AddSeconds(2);
                        }
                        Thread.Sleep(40);
                    }
                }
            }
            catch (Exception)
            {
                audioSnapshot = System.Text.Encoding.UTF8.GetBytes("{\"available\":false,\"levels\":[]}");
                Thread.Sleep(2000);
            }
            finally { activeSpectrum = null; }
        }
    }

    private sealed class OutputSpectrum : IDisposable
    {
        private readonly object sync = new object();
        private readonly float[] ring = new float[2048];
        private int position, sampleRate = 48000;
        private DateTime lastData;
        private WasapiLoopbackCapture capture;
        private string deviceId;
        private volatile bool available;
        public bool Available { get { return available; } }

        public OutputSpectrum() { RefreshDevice(); }

        public void RefreshDevice()
        {
            try
            {
                using (var devices = new MMDeviceEnumerator())
                using (var device = devices.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia))
                {
                    if (device.ID == deviceId && capture != null && available) return;
                    DisposeCapture();
                    var stream = new WasapiLoopbackCapture(device);
                    var format = stream.WaveFormat;
                    bool floating = format.Encoding == WaveFormatEncoding.IeeeFloat;
                    var extended = format as WaveFormatExtensible;
                    if (extended != null) floating = extended.SubFormat == new Guid("00000003-0000-0010-8000-00aa00389b71");
                    if (format.BitsPerSample != 16 && format.BitsPerSample != 24 && format.BitsPerSample != 32)
                    { stream.Dispose(); return; }
                    capture = stream;
                    sampleRate = format.SampleRate;
                    int stride = format.BitsPerSample / 8;
                    int channels = format.Channels;
                    stream.DataAvailable += (sender, args) => {
                        lock (sync)
                        {
                            for (int offset = 0; offset + format.BlockAlign <= args.BytesRecorded; offset += format.BlockAlign)
                            {
                                float sum = 0;
                                for (int channel = 0; channel < channels; channel++)
                                {
                                    int index = offset + channel * stride;
                                    if (floating) sum += BitConverter.ToSingle(args.Buffer, index);
                                    else if (stride == 2) sum += BitConverter.ToInt16(args.Buffer, index) / 32768f;
                                    else if (stride == 3)
                                    {
                                        int value = args.Buffer[index] | args.Buffer[index + 1] << 8 | args.Buffer[index + 2] << 16;
                                        if ((value & 0x800000) != 0) value |= unchecked((int)0xff000000);
                                        sum += value / 8388608f;
                                    }
                                    else sum += BitConverter.ToInt32(args.Buffer, index) / 2147483648f;
                                }
                                ring[position] = sum / channels;
                                position = (position + 1) % ring.Length;
                            }
                            lastData = DateTime.UtcNow;
                        }
                    };
                    stream.RecordingStopped += (sender, args) => available = false;
                    stream.StartRecording();
                    deviceId = device.ID;
                    available = true;
                }
            }
            catch (Exception) { DisposeCapture(); }
        }

        public double[] Read()
        {
            var result = new double[128];
            var fft = new Complex[ring.Length];
            lock (sync)
            {
                if (!available || DateTime.UtcNow - lastData > TimeSpan.FromMilliseconds(250)) return result;
                for (int i = 0; i < fft.Length; i++)
                    fft[i].X = ring[(position + i) % ring.Length] * (float)FastFourierTransform.HannWindow(i, fft.Length);
            }
            FastFourierTransform.FFT(true, 11, fft);
            for (int band = 0; band < 64; band++)
            {
                double low = 30 * Math.Pow(600, band / 64.0);
                double high = 30 * Math.Pow(600, (band + 1) / 64.0);
                int first = Math.Max(1, (int)(low * fft.Length / sampleRate));
                int end = Math.Min(fft.Length / 2, Math.Max(first + 1, (int)(high * fft.Length / sampleRate)));
                double peak = 0;
                for (int bin = first; bin < end; bin++)
                    peak = Math.Max(peak, Math.Sqrt(fft[bin].X * fft[bin].X + fft[bin].Y * fft[bin].Y));
                result[band] = result[band + 64] = Math.Round(Math.Min(1, peak * 16), 5);
            }
            return result;
        }

        public object Source()
        {
            string title = "";
            try
            {
                using (var devices = new MMDeviceEnumerator())
                using (var device = devices.GetDefaultAudioEndpoint(DataFlow.Render, Role.Multimedia))
                {
                    var sessions = device.AudioSessionManager.Sessions;
                    float peak = .001f;
                    int processId = 0;
                    for (int i = 0; i < sessions.Count; i++)
                    {
                        using (var session = sessions[i])
                        {
                            float level = session.AudioMeterInformation.MasterPeakValue;
                            if (!session.IsSystemSoundsSession && level > peak)
                            { peak = level; processId = (int)session.GetProcessID; }
                        }
                    }
                    if (processId > 0)
                    {
                        using (var process = Process.GetProcessById(processId))
                        {
                            title = process.MainWindowTitle;
                            if (String.IsNullOrWhiteSpace(title)) title = process.ProcessName;
                        }
                    }
                }
            }
            catch (Exception) { }
            return new { available = true, title = title, artist = "", cover = "", source = title,
                state = String.IsNullOrWhiteSpace(title) ? "stopped" : "playing" };
        }

        private void DisposeCapture()
        {
            available = false;
            if (capture != null) { capture.Dispose(); capture = null; }
            deviceId = null;
            lock (sync) { Array.Clear(ring, 0, ring.Length); position = 0; }
        }
        public void Dispose() { DisposeCapture(); }
    }
}
