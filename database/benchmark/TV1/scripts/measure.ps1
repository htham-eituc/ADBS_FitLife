# Đo các file .sql trong thư mục này trên hai database, in ra bảng trước/sau.
#   .\measure.ps1 -Before FitLifeShort_Before -After FitLifeShort_After
param([string]$Server = 'localhost', [string]$Before = 'FitLifeShort_Before', [string]$After = 'FitLifeShort_After', [int]$Runs = 21)
function Measure-File([string]$Database, [string]$File, [string]$Branch, [int]$Runs) {
    $sql = (Get-Content "$PSScriptRoot\$File" -Raw -Encoding UTF8) -replace '(?m)^SET STATISTICS.*$', ''
    if ($Branch) { $sql = $sql.Replace('@branch INT = NULL', "@branch INT = $Branch") }
    $cn = New-Object Data.SqlClient.SqlConnection "Server=$Server;Database=$Database;Integrated Security=true;Pooling=false"
    $cn.Open()
    $run = { param($text) $c = $cn.CreateCommand(); $c.CommandText = $text; $c.CommandTimeout = 300; $r = $c.ExecuteReader(); $n = 0; do { while ($r.Read()) { $n++ } } while ($r.NextResult()); $r.Close(); $n }
    $cpu = { $c = $cn.CreateCommand(); $c.CommandText = 'SELECT cpu_time FROM sys.dm_exec_sessions WHERE session_id = @@SPID'; [int]$c.ExecuteScalar() }
    & $run 'SET ARITHABORT ON' | Out-Null
    $rows = & $run $sql                                       # lần đầu để dữ liệu vào bộ nhớ, không tính
    $cpu0 = & $cpu
    $ms = 1..$Runs | ForEach-Object { $w = [Diagnostics.Stopwatch]::StartNew(); & $run $sql | Out-Null; $w.Elapsed.TotalMilliseconds }
    $cpuMs = ((& $cpu) - $cpu0) / $Runs
    # Chạy thêm một lần có STATISTICS IO để cộng số trang đọc của mọi bảng, kể cả bảng tạm (Worktable)
    $script:pages = 0
    $cn.add_InfoMessage({ param($s, $e) foreach ($m in [regex]::Matches($e.Message, "Scan count \d+, logical reads (\d+)")) { $script:pages += [long]$m.Groups[1].Value } })
    & $run "SET STATISTICS IO ON; $sql" | Out-Null
    $cn.Close()
    [pscustomobject]@{ Ms = [math]::Round(($ms | Sort-Object)[[int][math]::Floor($Runs / 2)], 2); Cpu = [math]::Round($cpuMs, 1); Pages = $script:pages; Rows = $rows }
}
foreach ($c in @(
    @('S1 Quét thẻ vào cửa', 'checkin\measure.sql', 'checkin\measure.sql', '', $Runs),
    @('S3 Lấp đầy, 1 chi nhánh', 'occupancy\before.sql', 'occupancy\after.sql', '1', 3),
    @('S3 Lấp đầy, 12 chi nhánh', 'occupancy\before.sql', 'occupancy\after.sql', '', 3),
    @('S3 Ngày chưa tổng hợp, 1 chi nhánh', '', 'occupancy\after-log.sql', '1', 0),
    @('S3 Ngày chưa tổng hợp, 12 chi nhánh', '', 'occupancy\after-log.sql', '', 0),
    @('S6 Danh sách 17-20 giờ', 'history\list-before.sql', 'history\list-after.sql', '', $Runs),
    @('S6 Lịch sử 1 hội viên', 'history\member-before.sql', 'history\member-after.sql', '', $Runs),
    @('S10 30 ngày chưa quay lại', 'inactive\before.sql', 'inactive\after.sql', '', 3))) {
    $b = if ($c[1]) { Measure-File $Before $c[1] $c[3] $c[4] }; $a = Measure-File $After $c[2] $c[3] $Runs
    [pscustomobject]@{ Cau = $c[0]; Truoc_ms = $b.Ms; Sau_ms = $a.Ms; Truoc_cpu = $b.Cpu; Sau_cpu = $a.Cpu; Truoc_trang = $b.Pages; Sau_trang = $a.Pages; Truoc_dong = $b.Rows; Sau_dong = $a.Rows }
}
