[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

$skillRoot = Split-Path -Parent $PSScriptRoot
$analyzer = Join-Path $skillRoot "scripts\analyze-recent-errors.ps1"
$fixture = Join-Path $PSScriptRoot "fixtures\sample-bidlive.log"

function Assert-Equal {
    param(
        [object]$Expected,
        [object]$Actual,
        [string]$Message
    )

    if ([string]$Expected -ne [string]$Actual) {
        throw "$Message Expected=[$Expected] Actual=[$Actual]"
    }
}

function Assert-True {
    param(
        [bool]$Condition,
        [string]$Message
    )

    if (-not $Condition) {
        throw $Message
    }
}

function Invoke-Analyzer {
    param([switch]$IncludeWarnings)

    $arguments = @{
        LogPath = $fixture
        Tail = 1000
    }

    if ($IncludeWarnings) {
        $arguments.IncludeWarnings = $true
    }

    (& $analyzer @arguments) | ConvertFrom-Json
}

$errorsOnly = Invoke-Analyzer
$errorGroup = @($errorsOnly.groups) |
    Where-Object { $_.requestUri -eq "/explode" } |
    Select-Object -First 1

Assert-True $errorsOnly.hasIssues "Default mode should detect errors."
Assert-Equal 3 $errorsOnly.issueCount "Default issue count mismatch."
Assert-Equal 1 @($errorsOnly.groups).Count "Default group count mismatch."
Assert-Equal 3 $errorGroup.count "Error group count mismatch."
Assert-Equal 3 @($errorGroup.requestIds).Count "Error requestId count mismatch."
Assert-Equal 6 $errorsOnly.requestLogCount "Request logger filtering mismatch."
Assert-Equal 1 $errorsOnly.invalidJsonLines "Invalid JSON count mismatch."
Assert-Equal 1 $errorsOnly.invalidRequestLogCount "Invalid request log count mismatch."

$withWarnings = Invoke-Analyzer -IncludeWarnings
$warningGroup = @($withWarnings.groups) |
    Where-Object { $_.requestUri -eq "/missing" } |
    Select-Object -First 1

Assert-True $withWarnings.hasIssues "Warning mode should detect issues."
Assert-Equal 5 $withWarnings.issueCount "Warning mode issue count mismatch."
Assert-Equal 2 @($withWarnings.groups).Count "Warning mode group count mismatch."
Assert-Equal "/explode" @($withWarnings.groups)[0].requestUri "Group ordering mismatch."
Assert-Equal 2 $warningGroup.count "Warning group count mismatch."
Assert-Equal "WARN" $warningGroup.level "Warning group level mismatch."

$tailResult = (
    & $analyzer -LogPath $fixture -Tail 4 -IncludeWarnings
) | ConvertFrom-Json

Assert-Equal 4 $tailResult.scannedLines "Tail line count mismatch."
Assert-Equal 1 $tailResult.issueCount "Tail issue count mismatch."
Assert-Equal 1 $tailResult.invalidJsonLines "Tail invalid JSON count mismatch."
Assert-Equal 1 $tailResult.invalidRequestLogCount "Tail invalid request count mismatch."

$emptyLog = [System.IO.Path]::GetTempFileName()

try {
    $emptyResult = (& $analyzer -LogPath $emptyLog) | ConvertFrom-Json
    Assert-Equal 0 $emptyResult.scannedLines "Empty log scanned line count mismatch."
    Assert-Equal 0 $emptyResult.issueCount "Empty log issue count mismatch."
    Assert-True (-not $emptyResult.hasIssues) "Empty log should not report issues."
} finally {
    Remove-Item -LiteralPath $emptyLog -Force
}

$missingLog = Join-Path $env:TEMP "missing-bidlive-$([guid]::NewGuid()).log"
$missingFileFailed = $false

try {
    & $analyzer -LogPath $missingLog | Out-Null
} catch {
    $missingFileFailed = $_.Exception.Message -like "*로그 파일을 찾을 수 없습니다*"
}

Assert-True $missingFileFailed "Missing log should fail with a clear message."

[ordered]@{
    defaultIssueCount = $errorsOnly.issueCount
    warningIssueCount = $withWarnings.issueCount
    tailIssueCount = $tailResult.issueCount
    invalidJsonLines = $withWarnings.invalidJsonLines
    invalidRequestLogCount = $withWarnings.invalidRequestLogCount
    emptyLogVerified = $true
    missingLogVerified = $true
} | ConvertTo-Json
