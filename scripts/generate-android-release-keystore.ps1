$ErrorActionPreference = 'Stop'

$javaKeytool = Get-Command keytool -ErrorAction SilentlyContinue
if (-not $javaKeytool) {
  throw 'No se encontró keytool. Instalá un JDK gratuito (Java 21 o superior) y volvé a ejecutar este script.'
}

$outputDirectory = Join-Path $env:USERPROFILE '.miltvplus'
New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null
$keystorePath = Join-Path $outputDirectory 'miltvplus-release.p12'
$base64Path = "$keystorePath.base64"
if (Test-Path $keystorePath) {
  throw "Ya existe una clave en $keystorePath. No la sobrescribas: una clave nueva impediría actualizar instalaciones anteriores."
}

Write-Host 'Se va a crear una clave Android gratuita y persistente para MILTVPLUS.'
Write-Host 'Keytool te pedirá una contraseña. Guardala en un gestor seguro y no la pierdas.'
Write-Host 'Cuando pregunte la contraseña de la clave miltvplus-release, presioná Enter para reutilizar la del almacén.'
& $javaKeytool.Source -genkeypair -v -keystore $keystorePath -storetype PKCS12 -alias miltvplus-release -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=MILTVPLUS, OU=Android Release, O=PLAYFORJA, C=AR'
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $keystorePath)) {
  throw 'No se pudo crear el almacén de claves Android.'
}

$bytes = [System.IO.File]::ReadAllBytes($keystorePath)
$base64 = [Convert]::ToBase64String($bytes)
[System.IO.File]::WriteAllText($base64Path, $base64, [System.Text.Encoding]::ASCII)
$hash = (Get-FileHash -Path $keystorePath -Algorithm SHA256).Hash

Write-Host ''
Write-Host 'Clave Android creada correctamente. No se pagó ni se requiere ninguna suscripción.'
Write-Host "Keystore privado: $keystorePath"
Write-Host "Base64 para el secreto ANDROID_KEYSTORE_BASE64: $base64Path"
Write-Host 'Alias: miltvplus-release'
Write-Host "SHA-256 del keystore (guardalo para verificar copias): $hash"
Write-Host 'Configurar ANDROID_KEYSTORE_PASSWORD y ANDROID_KEY_PASSWORD con la contraseña elegida; ANDROID_KEY_ALIAS=miltvplus-release.'
Write-Host 'Hacé una copia de seguridad cifrada del .p12. No subas ninguno de estos archivos al repositorio.'
