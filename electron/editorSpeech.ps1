$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding
$speaker = $null
try {
    $request = [Console]::In.ReadToEnd() | ConvertFrom-Json
    Add-Type -AssemblyName System.Speech
    $speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $voices = @($speaker.GetInstalledVoices() | Where-Object { $_.Enabled } | ForEach-Object {
        @{ id = $_.VoiceInfo.Name; name = $_.VoiceInfo.Name; lang = $_.VoiceInfo.Culture.Name }
    })
    if ($request.action -eq 'voices') {
        @{ ok = $true; voices = $voices } | ConvertTo-Json -Depth 4 -Compress
    } elseif ($request.action -eq 'speak') {
        if (-not ($voices | Where-Object { $_.id -eq $request.voice })) { throw 'Voice unavailable' }
        $speaker.SelectVoice($request.voice)
        if ($request.silent -eq $true) { $speaker.SetOutputToNull() }
        $speaker.Speak([string]$request.text)
        @{ ok = $true } | ConvertTo-Json -Compress
    } else { throw 'Unknown request' }
} catch {
    @{ ok = $false; error = 'unavailable' } | ConvertTo-Json -Compress
} finally {
    if ($null -ne $speaker) { $speaker.Dispose() }
}
