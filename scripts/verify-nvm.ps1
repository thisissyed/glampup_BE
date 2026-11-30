$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
$env:NVM_HOME = [Environment]::GetEnvironmentVariable("NVM_HOME", "User")

Write-Host "=== NVM & Node Verification ==="
Write-Host "NVM Path: $(Get-Command nvm | Select-Object -ExpandProperty Source)"
Write-Host "Node Path: $(Get-Command node | Select-Object -ExpandProperty Source)"
Write-Host "Node Version: $(node -v)"
Write-Host "NPM Version: $(npm -v)"
Write-Host ""
Write-Host "=== NVM Status ==="
nvm list
nvm default
