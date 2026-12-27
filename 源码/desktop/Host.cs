using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Skyveil
{
    internal static class Program
    {
        internal static readonly string DataDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Skyveil");
        internal static readonly string LogPath = Path.Combine(DataDir, "error.log");

        internal static string StartQuery = "";

        private static string ParseQuery(string[] args)
        {
            string q = "";
            for (int i = 0; i < args.Length; i++)
            {
                string a = args[i] ?? "";
                if (a.StartsWith("--src=")) q += "&src=" + a.Substring(6);
                else if (a.StartsWith("--demo=")) q += "&demo=1&scene=" + a.Substring(7);
                else if (a.StartsWith("--panel=")) q += "&panel=" + a.Substring(8);
            }
            return q.Length == 0 ? "" : "?x=1" + q;
        }

        internal static void Log(string text)
        {
            try
            {
                Directory.CreateDirectory(DataDir);
                File.AppendAllText(LogPath, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "  " + text + Environment.NewLine);
            }
            catch { }
        }

        [STAThread]
        private static void Main()
        {
            Program.StartQuery = ParseQuery(Environment.GetCommandLineArgs());
            AppDomain.CurrentDomain.UnhandledException += delegate(object s, UnhandledExceptionEventArgs e)
            {
                Log("UNHANDLED: " + (e.ExceptionObject == null ? "null" : e.ExceptionObject.ToString()));
            };
            Application.ThreadException += delegate(object s, System.Threading.ThreadExceptionEventArgs e)
            {
                Log("THREAD: " + (e.Exception == null ? "null" : e.Exception.ToString()));
            };
            try
            {
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new MainForm());
            }
            catch (Exception ex)
            {
                Log("MAIN: " + ex.ToString());
                MessageBox.Show("启动失败：\n\n" + ex.Message, "天幕天气", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }

    public class MainForm : Form
    {
        private WebView2 web;
        private readonly string assetsDir;
        private readonly string sizePath = Path.Combine(Program.DataDir, "window.txt");

        private const int WM_NCHITTEST = 0x0084;
        private const int HTCLIENT = 1, HTLEFT = 10, HTRIGHT = 11, HTTOP = 12, HTTOPLEFT = 13,
            HTTOPRIGHT = 14, HTBOTTOM = 15, HTBOTTOMLEFT = 16, HTBOTTOMRIGHT = 17, HTCAPTION = 2;
        private const int WM_NCLBUTTONDOWN = 0x00A1;

        [System.Runtime.InteropServices.DllImport("user32.dll")]
        private static extern bool ReleaseCapture();
        [System.Runtime.InteropServices.DllImport("user32.dll")]
        private static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

        public MainForm()
        {
            assetsDir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app");

            FormBorderStyle = FormBorderStyle.None;
            Text = "天幕天气";
            ClientSize = new Size(1240, 880);
            MinimumSize = new Size(980, 720);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(9, 18, 32);
            AutoScaleMode = AutoScaleMode.None;
            RestoreSize();
            try
            {
                string ico = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "icon.ico");
                if (File.Exists(ico)) Icon = new Icon(ico);
            }
            catch { }

            web = new WebView2();
            web.Dock = DockStyle.Fill;
            web.DefaultBackgroundColor = Color.FromArgb(9, 18, 32);
            Controls.Add(web);
            Load += OnLoaded;
            FormClosing += OnClosing;
        }

        private void RestoreSize()
        {
            try
            {
                if (!File.Exists(sizePath)) return;
                string[] p = File.ReadAllText(sizePath).Split(',');
                int w, h;
                if (p.Length >= 2 && int.TryParse(p[0], out w) && int.TryParse(p[1], out h) && w >= 980 && h >= 720)
                {
                    ClientSize = new Size(w, h);
                    StartPosition = FormStartPosition.Manual;
                    Rectangle wa = Screen.PrimaryScreen.WorkingArea;
                    Location = new Point(wa.X + Math.Max(0, (wa.Width - w) / 2), wa.Y + Math.Max(0, (wa.Height - h) / 2));
                }
            }
            catch { }
        }

        private void OnClosing(object sender, FormClosingEventArgs e)
        {
            try
            {
                Directory.CreateDirectory(Program.DataDir);
                File.WriteAllText(sizePath, ClientSize.Width + "," + ClientSize.Height);
            }
            catch { }
        }

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == WM_NCHITTEST)
            {
                base.WndProc(ref m);
                if ((int)m.Result == HTCLIENT && WindowState == FormWindowState.Normal)
                {
                    int lp = m.LParam.ToInt32();
                    Point p = PointToClient(new Point(lp & 0xFFFF, (lp >> 16) & 0xFFFF));
                    int b = 6;
                    bool l = p.X <= b, r = p.X >= ClientSize.Width - b;
                    bool t = p.Y <= b, bo = p.Y >= ClientSize.Height - b;
                    if (t && l) m.Result = (IntPtr)HTTOPLEFT;
                    else if (t && r) m.Result = (IntPtr)HTTOPRIGHT;
                    else if (bo && l) m.Result = (IntPtr)HTBOTTOMLEFT;
                    else if (bo && r) m.Result = (IntPtr)HTBOTTOMRIGHT;
                    else if (l) m.Result = (IntPtr)HTLEFT;
                    else if (r) m.Result = (IntPtr)HTRIGHT;
                    else if (t) m.Result = (IntPtr)HTTOP;
                    else if (bo) m.Result = (IntPtr)HTBOTTOM;
                }
                return;
            }
            base.WndProc(ref m);
        }

        private void OnWebMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            string msg;
            try { msg = e.TryGetWebMessageAsString(); }
            catch { return; }
            if (msg == null) return;
            switch (msg)
            {
                case "drag":
                    ReleaseCapture();
                    SendMessage(Handle, WM_NCLBUTTONDOWN, (IntPtr)HTCAPTION, IntPtr.Zero);
                    break;
                case "min":
                    WindowState = FormWindowState.Minimized;
                    break;
                case "max":
                    ToggleMaximize();
                    break;
                case "close":
                    Close();
                    break;
            }
        }

        private void ToggleMaximize()
        {
            if (WindowState == FormWindowState.Maximized) WindowState = FormWindowState.Normal;
            else
            {
                MaximizedBounds = Screen.FromControl(this).WorkingArea;
                WindowState = FormWindowState.Maximized;
            }
        }

        private async void OnLoaded(object sender, EventArgs e)
        {
            try
            {
                string cacheDir = Path.Combine(Program.DataDir, "WebView2");
                Directory.CreateDirectory(cacheDir);

                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, cacheDir);
                await web.EnsureCoreWebView2Async(env);

                CoreWebView2 core = web.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.IsPasswordAutosaveEnabled = false;
                core.Settings.IsGeneralAutofillEnabled = false;
                core.Settings.IsSwipeNavigationEnabled = false;

                core.NewWindowRequested += OnNewWindow;
                core.NavigationCompleted += OnNavDone;
                core.WebMessageReceived += OnWebMessage;

                core.AddHostObjectToScript("cnweather", new CnBridge());
                core.AddHostObjectToScript("net", new NetBridge());

                if (!Directory.Exists(assetsDir))
                {
                    MessageBox.Show(this, "缺少 app 资源目录：" + assetsDir, "天幕天气", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    return;
                }

                core.SetVirtualHostNameToFolderMapping("skyveil.app", assetsDir, CoreWebView2HostResourceAccessKind.Allow);
                core.Navigate("https://skyveil.app/index.html" + Program.StartQuery);
            }
            catch (Exception ex)
            {
                Program.Log("WEBVIEW: " + ex.ToString());
                MessageBox.Show(this,
                    "无法启动内置浏览器内核（WebView2）。\n\n" + ex.Message +
                    "\n\n请确认系统已安装 Microsoft Edge WebView2 Runtime。",
                    "天幕天气", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private void OnNavDone(object sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            if (!e.IsSuccess) Program.Log("NAV fail: " + e.WebErrorStatus);
        }

        private void OnNewWindow(object sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            e.Handled = true;
            try { Process.Start(e.Uri); } catch { }
        }
    }

    /* 中国天气网接口（http）由宿主代抓，绕开混合内容限制 */
    [System.Runtime.InteropServices.ComVisible(true)]
    [System.Runtime.InteropServices.ClassInterface(System.Runtime.InteropServices.ClassInterfaceType.AutoDual)]
    public class CnBridge
    {
        public string Fetch(string code)
        {
            if (!IsDigits(code)) return "{\"status\":\"error\",\"message\":\"invalid city code\"}";
            try
            {
                return NetBridge.GetText("http://t.weather.itboy.net/api/weather/city/" + code);
            }
            catch (Exception ex)
            {
                Program.Log("CN fail " + code + ": " + ex.Message);
                return Err(ex.Message);
            }
        }

        private static bool IsDigits(string s)
        {
            if (string.IsNullOrEmpty(s) || s.Length < 6 || s.Length > 12) return false;
            for (int i = 0; i < s.Length; i++) if (s[i] < '0' || s[i] > '9') return false;
            return true;
        }

        private static string Err(string msg)
        {
            return "{\"status\":\"error\",\"message\":\"" +
                (msg ?? "unknown").Replace("\\", "/").Replace("\"", "'").Replace("\r", " ").Replace("\n", " ") + "\"}";
        }
    }

    /* 通用取数桥：白名单免注册数据源 */
    [System.Runtime.InteropServices.ComVisible(true)]
    [System.Runtime.InteropServices.ClassInterface(System.Runtime.InteropServices.ClassInterfaceType.AutoDual)]
    public class NetBridge
    {
        private static readonly string[] Allowed =
        {
            "https://api.open-meteo.com/v1/",
            "https://air-quality-api.open-meteo.com/v1/",
            "https://geocoding-api.open-meteo.com/v1/",
            "https://api.met.no/weatherapi/",
            "http://t.weather.itboy.net/api/weather/city/"
        };

        private const string UA = "Skyveil/1.0 (desktop weather client)";

        static NetBridge()
        {
            try
            {
                ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072 | (SecurityProtocolType)768 | SecurityProtocolType.Tls;
            }
            catch { }
        }

        public string Get(string url)
        {
            if (string.IsNullOrEmpty(url)) return Err("empty url");
            bool ok = false;
            for (int i = 0; i < Allowed.Length; i++)
            {
                if (url.StartsWith(Allowed[i], StringComparison.OrdinalIgnoreCase)) { ok = true; break; }
            }
            if (!ok) return Err("blocked host");

            try { return GetText(url); }
            catch (Exception ex)
            {
                Program.Log("NET fail " + url + " : " + ex.Message);
                return Err(ex.Message);
            }
        }

        internal static string GetText(string url)
        {
            HttpWebRequest req = (HttpWebRequest)WebRequest.Create(url);
            req.UserAgent = UA;
            req.Accept = "application/json,*/*";
            req.Headers["Accept-Encoding"] = "identity";
            req.Timeout = 12000;
            req.ReadWriteTimeout = 12000;
            using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
            using (StreamReader sr = new StreamReader(resp.GetResponseStream(), System.Text.Encoding.UTF8))
            {
                return sr.ReadToEnd();
            }
        }

        private static string Err(string msg)
        {
            return "{\"__error\":\"" + (msg ?? "unknown").Replace("\\", "/").Replace("\"", "'").Replace("\r", " ").Replace("\n", " ") + "\"}";
        }
    }
}
