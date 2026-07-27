[CmdletBinding()]
param(
    [string]$LogPath,

    [ValidateRange(1, 100000)]
    [int]$Tail = 1000,

    [switch]$IncludeWarnings
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($LogPath)) {
    $repoRoot = (& git rev-parse --show-toplevel 2>$null)

    if ([string]::IsNullOrWhiteSpace($repoRoot)) {
        throw "Git 저장소 루트를 찾을 수 없습니다."
    }

    $LogPath = Join-Path $repoRoot.Trim() "backend\logs\bidlive.log"
}

if (-not (Test-Path -LiteralPath $LogPath)) {
    throw "로그 파일을 찾을 수 없습니다: $LogPath"
}

$LogPath = (Resolve-Path -LiteralPath $LogPath).Path
$lines = @(Get-Content -LiteralPath $LogPath -Tail $Tail)
$invalidJsonLines = 0

$entries = @(
    foreach ($line in $lines) {
        if ([string]::IsNullOrWhiteSpace($line)) {
            continue
        }

        try {
            $line | ConvertFrom-Json -ErrorAction Stop
        } catch {
            $invalidJsonLines++
        }
    }
)

$loggerName = "com.ssafy.bidlive.common.logging.RequestLoggingFilter"
$invalidRequestLogCount = 0

$requestLogs = @(
    foreach ($entry in $entries) {
        if ($entry.logger_name -ne $loggerName) {
            continue
        }

        $status = 0

        if (-not [int]::TryParse([string]$entry.httpStatus, [ref]$status)) {
            $invalidRequestLogCount++
            continue
        }

        $entry
    }
)

$issues = @(
    $requestLogs | Where-Object {
        $status = 0
        [void][int]::TryParse([string]$_.httpStatus, [ref]$status)
        $isError = $_.level -eq "ERROR" -or $status -ge 500
        $isWarning = $_.level -eq "WARN" -or $status -ge 400

        $isError -or ($IncludeWarnings -and $isWarning)
    }
)

$groups = @(
    $issues |
        Group-Object {
            "$($_.level)|$($_.httpMethod)|$($_.requestUri)|$($_.httpStatus)"
        } |
        Sort-Object Count -Descending |
        ForEach-Object {
            $first = $_.Group | Select-Object -First 1
            $last = $_.Group | Select-Object -Last 1

            [ordered]@{
                level       = $first.level
                httpMethod  = $first.httpMethod
                requestUri  = $first.requestUri
                httpStatus  = [int]$first.httpStatus
                count       = $_.Count
                firstAt     = $first.'@timestamp'
                lastAt      = $last.'@timestamp'
                requestIds  = @(
                    $_.Group.requestId |
                        Where-Object { -not [string]::IsNullOrWhiteSpace($_) } |
                        Select-Object -Unique
                )
            }
        }
)

$result = [ordered]@{
    generatedAt            = (Get-Date).ToString("o")
    logPath                 = $LogPath
    scannedLines            = $lines.Count
    requestLogCount         = $requestLogs.Count
    invalidJsonLines        = $invalidJsonLines
    invalidRequestLogCount  = $invalidRequestLogCount
    includeWarnings         = [bool]$IncludeWarnings
    hasIssues               = $issues.Count -gt 0
    issueCount              = $issues.Count
    groups                  = $groups
}

$result | ConvertTo-Json -Depth 6
