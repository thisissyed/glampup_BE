$nvmHome = "C:\Users\rs025\AppData\Local\Author Software\nvm"
$nodeHome = "C:\Users\rs025\AppData\Local\Author Software\nvm\.nodejs"

[Environment]::SetEnvironmentVariable("NVM_HOME", $nvmHome, "User")

$raw = [Environment]::GetEnvironmentVariable("Path", "User")
$items = ($raw -split ";") | Where-Object {
    $_ -and
    ($_ -notlike "*Program Files\nodejs*") -and
    ($_ -ne $nvmHome) -and
    ($_ -ne $nodeHome)
}

$newPath = (@($nvmHome, $nodeHome) + $items) -join ";"
[Environment]::SetEnvironmentVariable("Path", $newPath, "User")

Write-Host "NVM_HOME successfully set to: $([Environment]::GetEnvironmentVariable('NVM_HOME', 'User'))"
Write-Host "User Path successfully set to: $([Environment]::GetEnvironmentVariable('Path', 'User'))"
