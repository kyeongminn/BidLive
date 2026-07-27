[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"
$IncludeWarnings = $true

function Write-HookMessage {
    param([string]$Message)

    [ordered]@{
        continue      = $true
        systemMessage = $Message
    } | ConvertTo-Json -Compress
}

try {
    # 1. Codex가 전달한 Stop Hook 정보를 읽는다.
    $inputText = [Console]::In.ReadToEnd()
    $hookInput = $inputText | ConvertFrom-Json

    if ($hookInput.hook_event_name -ne "Stop") {
        exit 0
    }

    # 2. Codex 실행 위치와 상관없이 Git 저장소 루트를 찾는다.
    $startPath = if ($hookInput.cwd) {
        [string]$hookInput.cwd
    } else {
        (Get-Location).Path
    }

    $repoRootOutput = & git -C $startPath rev-parse --show-toplevel 2>$null

    if ($LASTEXITCODE -ne 0) {
        exit 0
    }

    $repoRoot = ($repoRootOutput -join "").Trim()
    $logPath = Join-Path $repoRoot "backend\logs\bidlive.log"
    $cursorPath = Join-Path $repoRoot ".codex\runtime\log-cursor.json"
    $analyzerPath = Join-Path $repoRoot `
        ".agents\skills\spring-log-triage\scripts\analyze-recent-errors.ps1"

    # 3. 서버 로그가 없으면 조용히 종료한다.
    if (-not (Test-Path -LiteralPath $logPath)) {
        exit 0
    }

    # 4. 이전에 읽은 마지막 줄을 가져온다.
    $lastProcessedLine = 0

    if (
        (Test-Path -LiteralPath $cursorPath) -and
        (Get-Item -LiteralPath $cursorPath).Length -gt 0
    ) {
        try {
            $cursor = Get-Content -LiteralPath $cursorPath -Raw |
                ConvertFrom-Json
            $lastProcessedLine = [int]$cursor.lastProcessedLine
        } catch {
            $lastProcessedLine = 0
        }
    }

    # 5. 새롭게 추가된 로그 줄 수를 계산한다.
    $currentLineCount = @(Get-Content -LiteralPath $logPath).Count

    if ($currentLineCount -lt $lastProcessedLine) {
        $lastProcessedLine = 0
    }

    $newLineCount = $currentLineCount - $lastProcessedLine

    if ($newLineCount -le 0) {
        exit 0
    }

    # 6. 새 로그만 기존 분석기로 분석한다.
    $analyzerArguments = @{
        LogPath = $logPath
        Tail    = $newLineCount
    }

    if ($IncludeWarnings) {
        $analyzerArguments.IncludeWarnings = $true
    }

    $analysisJson = & $analyzerPath @analyzerArguments
    $analysis = ($analysisJson -join [Environment]::NewLine) |
        ConvertFrom-Json

    # 7. 분석 성공 후에만 Cursor를 갱신한다.
    $cursorDirectory = Split-Path -Parent $cursorPath
    New-Item -ItemType Directory -Path $cursorDirectory -Force |
        Out-Null

    [ordered]@{
        logPath           = "backend/logs/bidlive.log"
        lastProcessedLine = $currentLineCount
        updatedAt         = (Get-Date).ToString("o")
    } | ConvertTo-Json |
        Set-Content -LiteralPath $cursorPath -Encoding UTF8

    # 8. 오류가 있으면 Codex 화면에 요약을 표시한다.
    if ($analysis.hasIssues) {
        $groups = @($analysis.groups | ForEach-Object {
            "$($_.httpMethod) $($_.requestUri) -> " +
            "$($_.httpStatus) ($($_.count)회)"
        })

        $summary = $groups -join "; "

        Write-HookMessage (
            "새로운 Spring HTTP 오류 $($analysis.issueCount)건: $summary"
        )
    }

    exit 0
} catch {
    Write-HookMessage "Spring 로그 자동 분석 Hook 실패: $($_.Exception.Message)"
    exit 0
}