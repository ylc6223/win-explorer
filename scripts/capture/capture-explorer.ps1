#Requires -Version 5.1
[CmdletBinding()]
param(
    [string[]]$Only,
    [switch]$AllowDifferentWindowsVersion
)

$ErrorActionPreference = 'Stop'
if (![Environment]::UserInteractive -or (Get-Process -Id $PID).SessionId -eq 0) {
    throw '请在已登录的交互式桌面会话中运行。'
}
$os = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'
if ($os.DisplayVersion -ne '24H2' -and !$AllowDifferentWindowsVersion) {
    throw "需要 Windows 11 24H2。当前版本为 $($os.DisplayVersion)。"
}

Add-Type -AssemblyName System.Drawing,System.Windows.Forms,UIAutomationClient,UIAutomationTypes,WindowsBase
if (!('ExplorerCaptureNative' -as [type])) {
    Add-Type -AssemblyName Accessibility
    $references = @([Accessibility.IAccessible].Assembly.Location)
    if ($PSVersionTable.PSEdition -eq 'Core') {
        $references += @('System.Runtime.dll', 'System.Runtime.InteropServices.dll', 'System.Collections.dll')
    }
    Add-Type -WarningAction SilentlyContinue -IgnoreWarnings -ReferencedAssemblies $references @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class ExplorerCaptureNative {
    [StructLayout(LayoutKind.Sequential)]
    public struct Rect { public int Left, Top, Right, Bottom; }

    [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr window);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll", SetLastError=true)] public static extern bool PostMessage(IntPtr window, uint message, UIntPtr w, IntPtr l);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr window);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int w, int h, uint flags);
    [DllImport("user32.dll")] public static extern void SwitchToThisWindow(IntPtr window, bool altTab);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, IntPtr processId);
    [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint first, uint second, bool attach);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr window, int x, int y, int width, int height, bool repaint);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window, out Rect rect);
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr window, int attribute, out Rect rect, int size);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, int x, int y, uint data, UIntPtr extra);
    [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr SendMessageTimeout(IntPtr window, uint message, UIntPtr w, string l, uint flags, uint timeout, out UIntPtr result);


    [StructLayout(LayoutKind.Sequential)] private struct KeyInput {
        public ushort Key, Scan;
        public uint Flags, Time;
        public UIntPtr Extra;
    }
    [StructLayout(LayoutKind.Sequential)] private struct MouseInput {
        public int X, Y;
        public uint Data, Flags, Time;
        public UIntPtr Extra;
    }
    [StructLayout(LayoutKind.Explicit)] private struct InputData {
        [FieldOffset(0)] public KeyInput Key;
        [FieldOffset(0)] public MouseInput Mouse;
    }
    [StructLayout(LayoutKind.Sequential)] private struct Input {
        public uint Type;
        public InputData Data;
    }
    [DllImport("user32.dll", SetLastError=true)] private static extern uint SendInput(uint count, Input[] inputs, int size);

    public static void TypeText(string text) {
        var inputs = new List<Input>();
        foreach (char ch in text) {
            inputs.Add(new Input { Type = 1, Data = new InputData { Key = new KeyInput { Scan = ch, Flags = 4 } } });
            inputs.Add(new Input { Type = 1, Data = new InputData { Key = new KeyInput { Scan = ch, Flags = 6 } } });
        }
        if (SendInput((uint)inputs.Count, inputs.ToArray(), Marshal.SizeOf(typeof(Input))) != inputs.Count) {
            throw new InvalidOperationException("SendInput failed: " + Marshal.GetLastWin32Error());
        }
    }
    public static Rect Frame(IntPtr window) {
        Rect rect;
        Marshal.ThrowExceptionForHR(DwmGetWindowAttribute(window, 9, out rect, Marshal.SizeOf(typeof(Rect))));
        return rect;
    }
}

public static class ExplorerTreeAccessibility {
    [DllImport("oleacc.dll")] private static extern int AccessibleObjectFromWindow(IntPtr window, uint objectId, ref Guid iid, out Accessibility.IAccessible accessible);
    [DllImport("oleacc.dll")] private static extern int AccessibleChildren(Accessibility.IAccessible parent, int start, int count,
        [Out, MarshalAs(UnmanagedType.LPArray, SizeParamIndex = 2, ArraySubType = UnmanagedType.Struct)] object[] children, out int actual);

    public class Item {
        internal Accessibility.IAccessible Accessible;
        internal object Child;
        public string Name { get { return Accessible.get_accName(Child); } }
        public int State { get { return Convert.ToInt32(Accessible.get_accState(Child)); } }
        public ExplorerCaptureNative.Rect Bounds {
            get {
                int x, y, width, height;
                Accessible.accLocation(out x, out y, out width, out height, Child);
                return new ExplorerCaptureNative.Rect { Left = x, Top = y, Right = x + width, Bottom = y + height };
            }
        }
        public void Focus() { Accessible.accSelect(1, Child); }
    }

    public static IEnumerable<Item> Items(IntPtr window) {
        Guid iid = typeof(Accessibility.IAccessible).GUID;
        Accessibility.IAccessible accessible;
        Marshal.ThrowExceptionForHR(AccessibleObjectFromWindow(window, unchecked((uint)-4), ref iid, out accessible));
        for (int start = 0; ; ) {
            object[] children = new object[64];
            int actual;
            Marshal.ThrowExceptionForHR(AccessibleChildren(accessible, start, children.Length, children, out actual));
            for (int i = 0; i < actual; i++) {
                Accessibility.IAccessible child = children[i] as Accessibility.IAccessible;
                if (child != null) {
                    yield return new Item { Accessible = child, Child = 0 };
                } else if (children[i] is int) {
                    yield return new Item { Accessible = accessible, Child = children[i] };
                }
            }
            if (actual < children.Length) yield break;
            start += actual;
        }
    }
}
'@
}

function Wait-ForUi { Start-Sleep -Milliseconds 650 }

function Send-Keys([string]$Keys) {
    $keyboard.SendKeys($Keys)
    Wait-ForUi
}

function Move-Pointer([int]$X, [int]$Y) {
    if (![ExplorerCaptureNative]::SetCursorPos($X, $Y)) { throw '无法移动光标。' }
}

function Mouse-Event([uint32]$Flags) {
    [ExplorerCaptureNative]::mouse_event($Flags, 0, 0, 0, [UIntPtr]::Zero)
}

function Click-Point([int]$X, [int]$Y, [switch]$Right) {
    Move-Pointer $X $Y
    if ($Right) { Mouse-Event 8; Mouse-Event 16 } else { Mouse-Event 2; Mouse-Event 4 }
    Wait-ForUi
}

function Find-Elements($Root, [Windows.Automation.AutomationProperty]$Property, $Value) {
    $condition = [Windows.Automation.PropertyCondition]::new($Property, $Value)
    $Root.FindAll([Windows.Automation.TreeScope]::Descendants, $condition)
}

function Find-Visible([string[]]$Names, $Type, $Root = $script:automationWindow, [switch]$Optional) {
    foreach ($name in $Names) {
        foreach ($element in (Find-Elements $Root $ae::NameProperty $name)) {
            $info = $element.Current
            if (!$info.IsOffscreen -and !$info.BoundingRectangle.IsEmpty -and (!$Type -or $info.ControlType -eq $Type)) {
                return $element
            }
        }
    }
    if (!$Optional) { throw "找不到可见控件：$($Names -join ' / ')" }
}

function Click-Element($Element, [switch]$Right, [switch]$Hover) {
    $r = $Element.Current.BoundingRectangle
    $x = [int]($r.X + $r.Width / 2)
    $y = [int]($r.Y + $r.Height / 2)
    if ($Hover) { Move-Pointer $x $y; Wait-ForUi } else { Click-Point $x $y -Right:$Right }
}

function Get-WindowRect {
    [ExplorerCaptureNative]::Frame($script:handle)
}

function Set-WindowSize([int]$Width) {
    [ExplorerCaptureNative]::ShowWindow($script:handle, 9) | Out-Null
    if (![ExplorerCaptureNative]::MoveWindow($script:handle, 100, 100, $Width, 800, $true)) { throw '无法调整窗口。' }
    $outer = New-Object ExplorerCaptureNative+Rect
    if (![ExplorerCaptureNative]::GetWindowRect($script:handle, [ref]$outer)) { throw '无法读取窗口边界。' }
    $visible = Get-WindowRect
    # 以 DWM 可见边界对齐截图坐标，并补偿不可见边框。
    $x = 100 - ($visible.Left - $outer.Left)
    $y = 100 - ($visible.Top - $outer.Top)
    $w = $Width + ($visible.Left - $outer.Left) + ($outer.Right - $visible.Right)
    $h = 800 + ($visible.Top - $outer.Top) + ($outer.Bottom - $visible.Bottom)
    if (![ExplorerCaptureNative]::MoveWindow($script:handle, $x, $y, $w, $h, $true)) { throw '无法对齐可见边界。' }
    Wait-ForUi
}

function Set-ExplorerForeground {
    if ([ExplorerCaptureNative]::GetForegroundWindow() -ne $script:handle) {
        [ExplorerCaptureNative]::SwitchToThisWindow($script:handle, $true)
        $activeThread = [ExplorerCaptureNative]::GetWindowThreadProcessId([ExplorerCaptureNative]::GetForegroundWindow(), [IntPtr]::Zero)
        $ownThread = [ExplorerCaptureNative]::GetCurrentThreadId()
        $attached = [ExplorerCaptureNative]::AttachThreadInput($ownThread, $activeThread, $true)
        try { [void][ExplorerCaptureNative]::SetForegroundWindow($script:handle) }
        finally { if ($attached) { [void][ExplorerCaptureNative]::AttachThreadInput($ownThread, $activeThread, $false) } }
        Wait-ForUi
    }
    if ([ExplorerCaptureNative]::GetForegroundWindow() -ne $script:handle) {
        # 通过一次临时置顶使鼠标点击落在目标标题栏。
        [void][ExplorerCaptureNative]::SetWindowPos($script:handle, [IntPtr](-1), 0, 0, 0, 0, 3)
        try {
            $r = Get-WindowRect
            Click-Point ($r.Right - 120) ($r.Bottom - 90)
        } finally {
            [void][ExplorerCaptureNative]::SetWindowPos($script:handle, [IntPtr](-2), 0, 0, 0, 0, 3)
        }
    }
    if ([ExplorerCaptureNative]::GetForegroundWindow() -ne $script:handle) {
        throw "资源管理器未获得前台焦点。窗口 $script:handle，前台 $([ExplorerCaptureNative]::GetForegroundWindow())，边界 $($r.Left),$($r.Top),$($r.Right),$($r.Bottom)。"
    }
}

function Open-Explorer([string]$Path, [int]$Width) {
    $existing = @($shell.Windows() | ForEach-Object { $_.HWND })
    Start-Process "$env:WINDIR\explorer.exe" -ArgumentList "/n,`"$Path`""
    for ($attempt = 0; $attempt -lt 12; $attempt++) {
        Wait-ForUi
        foreach ($window in $shell.Windows()) {
            if ($window.HWND -in $existing -or $window.Document.Folder.Self.Path -ne $Path) { continue }
            $script:explorerWindow = $window
            $script:handle = [IntPtr]$window.HWND
            $script:automationWindow = $ae::FromHandle($script:handle)
            Set-WindowSize $Width
            Set-ExplorerForeground
            $effectiveDpi = [ExplorerCaptureNative]::GetDpiForWindow($script:handle)
            if ($effectiveDpi -ne 96) { throw "资源管理器当前有效 DPI 为 $effectiveDpi，要求为 96。" }
            return
        }
    }
    throw "无法打开独立资源管理器窗口：$Path"
}

function Close-Explorer {
    if (!$script:handle -or ![ExplorerCaptureNative]::IsWindow($script:handle)) {
        $script:handle = [IntPtr]::Zero
        return
    }
    try {
        if ($null -ne $script:originalDetailsPane -and [bool](Get-DetailsPane) -ne $script:originalDetailsPane) {
            Set-ExplorerForeground
            Set-DetailsPane $script:originalDetailsPane
        }
    } finally {
        # 新版 Explorer 的 WM_CLOSE 可能依次关闭标签页。
        for ($attempt = 0; $attempt -lt 6 -and [ExplorerCaptureNative]::IsWindow($script:handle); $attempt++) {
            if (![ExplorerCaptureNative]::PostMessage($script:handle, 0x10, [UIntPtr]::Zero, [IntPtr]::Zero)) {
                if ([ExplorerCaptureNative]::IsWindow($script:handle)) { throw '无法关闭本次采集打开的资源管理器窗口。' }
                break
            }
            Wait-ForUi
        }
        if ([ExplorerCaptureNative]::IsWindow($script:handle)) { throw '资源管理器窗口在关闭后仍存在。' }
        $script:handle = [IntPtr]::Zero
    }
}

function Set-View([switch]$Large) {
    $document = $script:explorerWindow.Document
    if ($Large) {
        $document.CurrentViewMode = 1
        $document.IconSize = 96
    } else {
        $document.CurrentViewMode = 4
    }
    $r = Get-WindowRect
    Click-Point ($r.Right - 55) ($r.Bottom - 90)
    Wait-ForUi
}

function Find-File([string]$Name) {
    if ($Name -match '^(.*)\.[^.]+$') {
        Find-Visible @($Name, $Matches[1]) ([Windows.Automation.ControlType]::ListItem)
    } else {
        Find-Visible @($Name) ([Windows.Automation.ControlType]::ListItem)
    }
}

function Get-RelativeElement($Element, $Frame, [int]$Depth) {
    try {
        $i = $Element.Current
        $r = $i.BoundingRectangle
        [ordered]@{
            Depth = $Depth
            ControlType = $i.ControlType.ProgrammaticName
            Name = $i.Name
            AutomationId = $i.AutomationId
            ClassName = $i.ClassName
            IsOffscreen = $i.IsOffscreen
            BoundingRectangle = if (!$r.IsEmpty -and $r.Width -gt 0 -and $r.Height -gt 0) {
                [ordered]@{ X = $r.X - $Frame.Left; Y = $r.Y - $Frame.Top; Width = $r.Width; Height = $r.Height }
            } else { $null }
        }
    } catch [Windows.Automation.ElementNotAvailableException] {}
}

function Read-Tree($Root, $Frame, [int]$Depth = 0) {
    $entry = Get-RelativeElement $Root $Frame $Depth
    if (!$entry) { return }
    $entry
    try {
        $child = $walker.GetFirstChild($Root)
        while ($child) {
            Read-Tree $child $Frame ($Depth + 1)
            $child = $walker.GetNextSibling($child)
        }
    } catch [Windows.Automation.ElementNotAvailableException] {}
}

function Get-PopupRoots($Frame) {
    $desktop = $ae::RootElement
    foreach ($item in $desktop.FindAll('Children', [Windows.Automation.Condition]::TrueCondition)) {
        $i = $item.Current
        $r = $i.BoundingRectangle
        if ($i.ProcessId -eq $script:automationWindow.Current.ProcessId -and !$i.IsOffscreen -and
            $i.NativeWindowHandle -ne $script:handle.ToInt64() -and !$r.IsEmpty -and
            $r.Right -gt $Frame.Left -and $r.Left -lt $Frame.Right -and
            $r.Bottom -gt $Frame.Top -and $r.Top -lt $Frame.Bottom -and
            $i.ClassName -ne 'CabinetWClass') {
            $item
        }
    }
}

function Save-State([string]$Name, [switch]$FullScreen) {
    $r = Get-WindowRect
    $area = if ($FullScreen) { [Windows.Forms.SystemInformation]::VirtualScreen } else {
        [Drawing.Rectangle]::FromLTRB($r.Left, $r.Top, $r.Right, $r.Bottom)
    }
    $bmp = [Drawing.Bitmap]::new($area.Width, $area.Height)
    try {
        $graphics = [Drawing.Graphics]::FromImage($bmp)
        try { $graphics.CopyFromScreen($area.Location, [Drawing.Point]::Empty, $area.Size) }
        finally { $graphics.Dispose() }

        $elements = @(Read-Tree $script:automationWindow $r)
        $navPane = Get-NavigationPane
        if ($navPane -and $elements.ControlType -notcontains 'ControlType.TreeItem') {
            $navBounds = $navPane.Current.BoundingRectangle
            # 此版本的原生树控件通过 MSAA 暴露导航项，补充 UIA 原始树中的缺项。
            $elements += @(foreach ($node in (Get-NavigationItems $navPane)) {
                $bounds = $node.Bounds
                if ($node.State -band 0x8000 -or $bounds.Right -le $bounds.Left -or $bounds.Bottom -le $bounds.Top) { continue }
                [ordered]@{
                    Depth = 7; ControlType = 'ControlType.TreeItem'; Name = $node.Name
                    AutomationId = ''; ClassName = 'SysTreeView32'; Source = 'MSAA'
                    IsOffscreen = ($bounds.Bottom -le $navBounds.Top -or $bounds.Top -ge $navBounds.Bottom -or $bounds.Left -ge $navBounds.Right)
                    BoundingRectangle = [ordered]@{
                        X = $bounds.Left - $r.Left; Y = $bounds.Top - $r.Top
                        Width = $bounds.Right - $bounds.Left; Height = $bounds.Bottom - $bounds.Top
                    }
                }
            })
        }

        if ($FullScreen) {
            foreach ($popup in (Get-PopupRoots $r)) { $elements += @(Read-Tree $popup $r) }
        }
        if ($elements.Count -lt 2) { throw '控件树为空。' }
        $record = [ordered]@{
            Build = "$([Environment]::OSVersion.Version.Build).$($os.UBR)"
            DisplayVersion = $os.DisplayVersion
            Dpi = [ExplorerCaptureNative]::GetDpiForWindow($script:handle)
            RegistryAppliedDpi = $appliedDpi
            Window = [ordered]@{ X = $r.Left; Y = $r.Top; Width = $r.Right - $r.Left; Height = $r.Bottom - $r.Top }
            Image = [ordered]@{ X = $area.X; Y = $area.Y; Width = $area.Width; Height = $area.Height; FullScreen = [bool]$FullScreen }
            Elements = $elements
        }
        $record | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $uia "$Name.json") -Encoding UTF8
        $bmp.Save((Join-Path $screenshots "$Name.png"), [Drawing.Imaging.ImageFormat]::Png)
        Write-Host "已采集 $Name（$($elements.Count) 个控件）"
    } finally { $bmp.Dispose() }
}

function Notify-Theme {
    $result = [UIntPtr]::Zero
    [void][ExplorerCaptureNative]::SendMessageTimeout([IntPtr]65535, 26, [UIntPtr]::Zero, 'ImmersiveColorSet', 2, 700, [ref]$result)
    Wait-ForUi
}

function Set-Appearance([int]$Light, [int]$Compact) {
    Set-ItemProperty -LiteralPath $themeKey -Name AppsUseLightTheme -Value $Light -Type DWord
    Set-ItemProperty -LiteralPath $themeKey -Name SystemUsesLightTheme -Value $Light -Type DWord
    Set-ItemProperty -LiteralPath $advancedKey -Name UseCompactMode -Value $Compact -Type DWord
    Notify-Theme
}

function New-TestFixture {
    foreach ($folder in @('文档', '图片', '项目资料\2026\设计稿\终版', '空文件夹')) {
        [void][IO.Directory]::CreateDirectory((Join-Path $fixture $folder))
    }
    $files = @{
        '需求说明.docx' = 20KB; '预算表.xlsx' = 48KB; '汇报.pptx' = 1MB; '说明.txt' = 2KB
        '截图.png' = 300KB; '照片.jpg' = 2MB; '安装包.zip' = 15MB; '会议录音.mp3' = 4MB
        '演示视频.mp4' = 30MB; '这是一个非常非常长的文件名用于测试换行与截断效果.pdf' = 512KB
    }
    foreach ($file in $files.GetEnumerator()) {
        $path = Join-Path $fixture $file.Key
        if (Test-Path -LiteralPath $path) { continue }
        $stream = [IO.File]::Open($path, 'CreateNew')
        try { $stream.SetLength($file.Value) } finally { $stream.Dispose() }
    }
}

$null = [ExplorerCaptureNative]::SetThreadDpiAwarenessContext([IntPtr](-4))
$appliedDpi = (Get-ItemProperty 'HKCU:\Control Panel\Desktop\WindowMetrics').AppliedDPI
if ($appliedDpi -ne 96) {
    Write-Warning "AppliedDPI 为 $appliedDpi。窗口打开后将检查当前生效的 DPI。"
}
$ae = [Windows.Automation.AutomationElement]
$ct = [Windows.Automation.ControlType]
$walker = [Windows.Automation.TreeWalker]::RawViewWalker
$shell = New-Object -ComObject Shell.Application
$keyboard = New-Object -ComObject WScript.Shell
$fixture = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'WE-Test'
$deep = Join-Path $fixture '项目资料\2026\设计稿\终版'
$measurement = Join-Path $PSScriptRoot '../../docs/measurements/explorer-24h2'
$screenshots = Join-Path $measurement 'screenshots'
$uia = Join-Path $measurement 'uia'
$themeKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize'
$advancedKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced'
$settings = @(
    @{ Key = $themeKey; Name = 'AppsUseLightTheme' }
    @{ Key = $themeKey; Name = 'SystemUsesLightTheme' }
    @{ Key = $advancedKey; Name = 'UseCompactMode' }
)
foreach ($setting in $settings) {
    $setting.Original = (Get-ItemProperty -LiteralPath $setting.Key).($setting.Name)
}
$script:handle = [IntPtr]::Zero
$previousForeground = [ExplorerCaptureNative]::GetForegroundWindow()
New-TestFixture
[void][IO.Directory]::CreateDirectory($screenshots)
[void][IO.Directory]::CreateDirectory($uia)

function Find-MenuItem([string[]]$Names, [switch]$Optional) {
    foreach ($root in @($script:automationWindow) + @(Get-PopupRoots (Get-WindowRect))) {
        $element = Find-Visible $Names $null $root -Optional
        if ($element) { return $element }
    }
    if (!$Optional) { throw "找不到弹出菜单项：$($Names -join ' / ')" }
}

function Get-NavigationPane {
    Find-Elements $script:automationWindow $ae::ClassNameProperty 'SysTreeView32' |
        Where-Object { !$_.Current.IsOffscreen } | Select-Object -First 1
}

function Get-NavigationItems($Pane) {
    [ExplorerTreeAccessibility]::Items([IntPtr]$Pane.Current.NativeWindowHandle)
}

function Show-DeepTree {
    $pane = Get-NavigationPane
    if (!$pane) { throw '找不到导航窗格。' }
    # 通过“此电脑”展开桌面物理路径，避免改变“显示所有文件夹”等全局设置。
    foreach ($name in @('此电脑', '* (C:)', '用户', (Split-Path $env:USERPROFILE -Leaf), '桌面', 'WE-Test', '项目资料', '2026', '设计稿', '终版')) {
        $node = Get-NavigationItems $pane |
            Where-Object { $_.Name -like $name -and !($_.State -band 0x8000) } | Select-Object -First 1
        if (!$node) {
            $names = (Get-NavigationItems $pane | Where-Object { !($_.State -band 0x8000) }).Name -join '、'
            throw "导航树中找不到 $name。当前项目：$names"
        }
        $node.Focus()
        Wait-ForUi
        if ($node.State -band 0x400) {
            $r = $node.Bounds
            Click-Point ($r.Left + 4) (($r.Top + $r.Bottom) / 2)
            Send-Keys '{RIGHT}'
        }
        if ($name -eq '终版') {
            $hover = Get-NavigationItems $pane | Where-Object Name -eq '设计稿' | Select-Object -First 1
            $r = $hover.Bounds
            Move-Pointer ([Math]::Max($pane.Current.BoundingRectangle.Left + 6, $r.Left - 38)) (($r.Top + $r.Bottom) / 2)
            Wait-ForUi
        }
    }
}

function Get-DetailsPane {
    Find-Elements $script:automationWindow $ae::ClassNameProperty 'DetailsPaneHwndHostClass' |
        Where-Object { !$_.Current.IsOffscreen } | Select-Object -First 1
}

function Set-DetailsPane([bool]$Visible) {
    if ([bool](Get-DetailsPane) -ne $Visible) { Send-Keys '%+p' }
    if ([bool](Get-DetailsPane) -ne $Visible) { throw '详细信息窗格状态未切换。' }
}

function Show-ContextMenu {
    $file = (Find-File '说明.txt').Current.BoundingRectangle
    Click-Point ($file.Left + 43) ($file.Y + $file.Height / 2) -Right
    $openWith = $null
    for ($i = 0; $i -lt 4 -and !$openWith; $i++) {
        $openWith = Find-MenuItem @('打开方式', 'Open with') -Optional
        if (!$openWith) { Wait-ForUi }
    }
    if (!$openWith) { throw '找不到“打开方式”菜单项。' }
    $r = $openWith.Current.BoundingRectangle
    Move-Pointer ($r.Right - 14) ($r.Y + $r.Height / 2)
    Wait-ForUi
    $subItems = @('选择其他应用', '选择其他应用程序', 'Choose another app')
    if (!(Find-MenuItem $subItems -Optional)) {
        Click-Point ($r.Right - 14) ($r.Y + $r.Height / 2)
        Wait-ForUi
    }
    if (!(Find-MenuItem $subItems -Optional)) {
        throw '已打开右键菜单，但未找到“打开方式”子菜单。'
    }
}

function Show-Tabs {
    foreach ($folder in @('文档', '图片')) {
        Send-Keys '^t'
        Send-Keys '%d'
        [ExplorerCaptureNative]::TypeText((Join-Path $fixture $folder))
        Wait-ForUi
        Send-Keys '{ENTER}'
    }
    $tabs = @(Find-Elements $script:automationWindow $ae::ControlTypeProperty $ct::TabItem |
        Where-Object { !$_.Current.IsOffscreen })
    if ($tabs.Count -ne 3 -or $tabs[1].Current.Name -ne '文档' -or $tabs[2].Current.Name -ne '图片') {
        throw "标签页未就绪：$($tabs.Current.Name -join '、')"
    }
    Set-ExplorerForeground
    Move-Pointer 12 12
    Wait-ForUi
    $r = $tabs[1].Current.BoundingRectangle
    $x = [int]($r.Left + 42)
    $y = [int]($r.Top + $r.Height / 2)
    Move-Pointer $x $y
    [ExplorerCaptureNative]::mouse_event(1, 1, 0, 0, [UIntPtr]::Zero)
    Wait-ForUi
    $cursor = [Windows.Forms.Cursor]::Position
    if (!$r.Contains($cursor.X, $cursor.Y)) { throw '光标未停在第二个标签页内。' }
    if ([ExplorerCaptureNative]::GetForegroundWindow() -ne $script:handle) { throw '悬停时资源管理器失去前台焦点。' }
}

function Show-FileDetails {
    Click-Element (Find-File '照片.jpg')
    Set-DetailsPane $true
}

$plan = [ordered]@{
    '01-details' = {}
    '02-details-select-hover' = {
        Click-Element (Find-File '预算表.xlsx')
        Click-Element (Find-File '汇报.pptx') -Hover
    }
    '03-details-inactive' = {
        Click-Element (Find-File '预算表.xlsx')
        [ExplorerCaptureNative]::keybd_event(17, 0, 0, [UIntPtr]::Zero)
        try {
            Click-Element (Find-File '汇报.pptx')
            Click-Element (Find-File '说明.txt')
        } finally { [ExplorerCaptureNative]::keybd_event(17, 0, 2, [UIntPtr]::Zero) }
        $screen = [Windows.Forms.SystemInformation]::VirtualScreen
        Click-Point ($screen.Right - 12) ($screen.Bottom - 70)
        if ([ExplorerCaptureNative]::GetForegroundWindow() -eq $script:handle) { throw '窗口仍有焦点。' }
    }
    '04-large-icons' = {
        Set-View -Large
        Click-Element (Find-File '这是一个非常非常长的文件名用于测试换行与截断效果.pdf')
        Move-Pointer 12 12
    }
    '05-navpane-deep' = { Show-DeepTree }
    '06-address-edit' = {
        $crumb = Find-Visible @('WE-Test') $ct::SplitButton
        $r = $crumb.Current.BoundingRectangle
        Click-Point ($r.Right + 20) ($r.Y + $r.Height / 2)
        Send-Keys '{END}'
        [ExplorerCaptureNative]::TypeText('\.')
        Wait-ForUi
        if (!(Find-Visible @('地址栏', 'Address bar') $ct::Edit -Optional)) { throw '地址栏未进入编辑状态。' }
    }
    '07-breadcrumb-dropdown' = {
        $crumb = Find-Visible @('2026') $ct::SplitButton
        $r = $crumb.Current.BoundingRectangle
        Click-Point ($r.Right - 8) ($r.Y + $r.Height / 2)
    }
    '08-new-menu' = { Click-Element (Find-Visible @('新建', 'New') $null) }
    '09-context-menu' = { Show-ContextMenu }
    '10-rename' = { Click-Element (Find-File '需求说明.docx'); Send-Keys '{F2}'; Move-Pointer 12 12 }
    '11-marquee' = {
        $item = (Find-File '需求说明.docx').Current.BoundingRectangle
        $frame = Get-WindowRect
        Move-Pointer ($frame.Right - 120) ($item.Bottom + 80)
        Mouse-Event 2
        Wait-ForUi
        Move-Pointer ($item.Left + 20) ($item.Top - 45)
        Wait-ForUi
    }
    '12-tabs' = { Show-Tabs }
    '13-narrow' = {}
    '14-details-pane' = { Show-FileDetails }
    '15-empty' = {}
    'dark-01-details' = {}
    'dark-05-navpane-deep' = { Show-DeepTree }
    'dark-09-context-menu' = { Show-ContextMenu }
    'dark-12-tabs' = { Show-Tabs }
    'compact-01-details' = {}
    'compact-05-navpane-deep' = { Show-DeepTree }
}
$popupStates = @('07-breadcrumb-dropdown', '08-new-menu', '09-context-menu', 'dark-09-context-menu')
$failures = [Collections.Generic.List[string]]::new()
$minimized = $false
$script:originalDetailsPane = $null
try {
    foreach ($name in $Only) {
        if ($name -cnotin $plan.Keys) { throw "未知截图：$name" }
    }
    $shell.MinimizeAll()
    $minimized = $true
    Wait-ForUi
    $appearance = ''
    foreach ($name in $plan.Keys) {
        if ($Only -and $name -notin $Only) { continue }
        $desiredAppearance = ($name -split '-')[0]
        if ($desiredAppearance -notin @('dark', 'compact')) { $desiredAppearance = 'normal' }
        if ($appearance -ne $desiredAppearance) {
            Set-Appearance ([int]($desiredAppearance -ne 'dark')) ([int]($desiredAppearance -eq 'compact'))
            $appearance = $desiredAppearance
        }

        for ($attempt = 1; $attempt -le 2; $attempt++) {
            try {
                $path = switch ($name) {
                    '07-breadcrumb-dropdown' { $deep }
                    '15-empty' { Join-Path $fixture '空文件夹' }
                    default { $fixture }
                }
                $width = if ($name -eq '13-narrow') { 700 } else { 1280 }
                Open-Explorer $path $width
                if ($null -eq $script:originalDetailsPane) { $script:originalDetailsPane = [bool](Get-DetailsPane) }
                Set-DetailsPane $false
                if ($path -eq $fixture) { Set-View }
                Move-Pointer 12 12
                Wait-ForUi
                & $plan[$name]
                Save-State $name -FullScreen:($name -in $popupStates)
                break
            } catch {
                Write-Warning "$name（第 $attempt 次）：$_"
                if ($attempt -eq 2) { $failures.Add($name) }
            } finally {
                if ($name -eq '11-marquee') { Mouse-Event 4 }
                if ($name -in $popupStates -or $name -eq '10-rename') {
                    if ([ExplorerCaptureNative]::GetForegroundWindow() -eq $script:handle) { Send-Keys '{ESC}' }
                }
                Close-Explorer
            }
        }
    }
} finally {
    try { Close-Explorer } finally {
        foreach ($setting in $settings) {
            if ($null -eq $setting.Original) {
                Remove-ItemProperty -LiteralPath $setting.Key -Name $setting.Name -ErrorAction SilentlyContinue
            } else {
                Set-ItemProperty -LiteralPath $setting.Key -Name $setting.Name -Value $setting.Original -Type DWord
            }
        }
        Notify-Theme
        if ($minimized) { $shell.UndoMinimizeAll() }
        if ($previousForeground) { [void][ExplorerCaptureNative]::SetForegroundWindow($previousForeground) }
    }
}
if ($failures.Count) { throw "采集失败：$($failures -join '、')" }
