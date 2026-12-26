# Liga o robô junto com o Windows, desliga e mostra como ele está.
# Quem usa são o Ligar.cmd, o Parar.cmd e o Estado.cmd.
param(
  [Parameter(Mandatory)][ValidateSet('ligar', 'parar', 'estado')][string]$Acao,
  [string]$Tarefa = 'Nada Some Bot',
  # Os dois de baixo só mudam em testes: outra pasta de dados e outro intervalo entre as conferências.
  [string]$Pasta,
  [int]$Minutos = 5
)
$ErrorActionPreference = 'Stop'

$vigia = Join-Path $PSScriptRoot 'vigia.js'
$node = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $node -or $node.Version.Major -lt 24) {
  Write-Host 'Falta o Node.js 24 ou mais novo. Instale pelo site https://nodejs.org e abra este arquivo de novo.'
  exit 1
}
$node = $node.Source

function Invoke-Vigia([string]$Comando) {
  $argumentos = @($vigia, $Comando)
  if ($Pasta) { $argumentos += $Pasta }
  & $node $argumentos
}

function Get-Tarefa { Get-ScheduledTask -TaskName $Tarefa -ErrorAction SilentlyContinue }

# A tarefa começa quando a pessoa entra no Windows. De tempos em tempos ela tenta de novo:
# se o robô já estiver ligado, não acontece nada; se alguém o derrubou, ele volta.
function Register-Tarefa {
  $usuario = [Security.Principal.WindowsIdentity]::GetCurrent().Name
  $linha = "--headless `"$node`" `"$vigia`" ligar"
  if ($Pasta) { $linha += " `"$Pasta`"" }
  $tarefa = @{
    TaskName    = $Tarefa
    Description = 'Mantém ligado o robô de Telegram Nada Some. Para desligar, use o Parar.cmd da pasta do robô.'
    Action      = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" -Argument $linha -WorkingDirectory (Split-Path $PSScriptRoot)
    Trigger     = @(
      New-ScheduledTaskTrigger -AtLogOn -User $usuario
      New-ScheduledTaskTrigger -Once -At (Get-Date).Date -RepetitionInterval (New-TimeSpan -Minutes $Minutos)
    )
    Principal   = New-ScheduledTaskPrincipal -UserId $usuario -LogonType Interactive -RunLevel Limited
    Settings    = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -Priority 5 -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
  }
  Register-ScheduledTask @tarefa -Force | Out-Null
}

switch ($Acao) {
  'ligar' {
    Register-Tarefa
    Start-ScheduledTask -TaskName $Tarefa
    Write-Host 'Ligando...'
    # Espera a primeira conversa com o Telegram, ou a tarefa terminar porque algo impediu.
    $limite = (Get-Date).AddSeconds(60)
    do {
      Start-Sleep -Milliseconds 1500
      $situacao = Invoke-Vigia 'estado'
      $noAr = "$situacao".StartsWith('Ligado')
    } until ($noAr -or (Get-Tarefa).State -ne 'Running' -or (Get-Date) -gt $limite)
    Write-Host ''
    $situacao | Write-Host
    Write-Host ''
    if (-not $noAr) {
      Write-Host 'O robô ainda não entrou no ar. O motivo está nas anotações acima.'
      exit 1
    }
    Write-Host 'Pronto. Ele liga sozinho quando você entra no Windows. Pode fechar esta janela.'
  }
  'parar' {
    # Primeiro a tarefa, senão ela ligaria o robô de novo.
    if (Get-Tarefa) { Disable-ScheduledTask -TaskName $Tarefa | Out-Null }
    Invoke-Vigia 'parar'
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    Write-Host 'Ele não volta sozinho. Para ligar de novo, abra o Ligar.cmd.'
  }
  'estado' {
    Invoke-Vigia 'estado'
    $existente = Get-Tarefa
    $sozinho = if ($existente -and $existente.State -ne 'Disabled') { 'sim' } else { 'não' }
    Write-Host "`nLiga sozinho com o Windows: $sozinho"
  }
}
