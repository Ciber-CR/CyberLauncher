import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';

// AUMIDs are JSON data on stdin, never interpolated into PowerShell or XPath.
export const UWP_ICON_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
try {
  $request = [Console]::In.ReadToEnd() | ConvertFrom-Json
  $parts = ([string]$request.aumid).Split('!')
  $result = @{ status = 'missing'; reason = 'invalid-aumid' }
  if ($parts.Count -eq 2 -and $parts[0] -and $parts[1]) {
    $pkg = Get-AppxPackage -ErrorAction Stop | Where-Object { $_.PackageFamilyName -eq $parts[0] } | Select-Object -First 1
    $result.reason = 'package-not-found'
    if ($pkg -and $pkg.InstallLocation) {
      $separator = [IO.Path]::DirectorySeparatorChar
      $root = [IO.Path]::GetFullPath($pkg.InstallLocation).TrimEnd($separator) + $separator
      $manifestFile = Join-Path $root 'AppxManifest.xml'
      $settings = New-Object System.Xml.XmlReaderSettings
      $settings.DtdProcessing = [System.Xml.DtdProcessing]::Prohibit
      $settings.XmlResolver = $null
      $reader = [System.Xml.XmlReader]::Create($manifestFile, $settings)
      try {
        $manifest = New-Object System.Xml.XmlDocument
        $manifest.XmlResolver = $null
        $manifest.Load($reader)
      } finally { $reader.Dispose() }
      $node = $manifest.SelectNodes('/*[local-name()="Package"]/*[local-name()="Applications"]/*[local-name()="Application"]') |
        Where-Object { $_.GetAttribute('Id') -eq $parts[1] } | Select-Object -First 1
      $result.reason = 'application-not-found'
      if ($node) {
        $visual = $node.SelectSingleNode('*[local-name()="VisualElements"]')
        $result.reason = 'visuals-not-found'
        if ($visual) {
          $result.reason = 'asset-not-found'
          foreach ($attribute in @('Square44x44Logo', 'Square150x150Logo', 'Logo', 'SmallLogo')) {
            $logo = $visual.GetAttribute($attribute)
            if (-not $logo -or $logo.StartsWith('ms-resource:', [StringComparison]::OrdinalIgnoreCase)) { continue }
            if ([IO.Path]::IsPathRooted($logo) -or $logo.Contains(':')) { throw 'Manifest icon must be a package-relative path' }
            $full = [IO.Path]::GetFullPath((Join-Path $root $logo.Replace('/', $separator)))
            if (-not $full.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) { throw 'Manifest icon escapes its package' }
            $parent = [IO.Path]::GetDirectoryName($full)
            if (-not (Test-Path -LiteralPath $parent -PathType Container)) { continue }
            $base = [IO.Path]::GetFileNameWithoutExtension($full)
            $extension = [IO.Path]::GetExtension($full)
            $pattern = '^' + [regex]::Escape($base) + '(?:\.(?:targetsize|scale)-[0-9]+(?:_[a-z0-9-]+)*)?' + [regex]::Escape($extension) + '$'
            $best = Get-ChildItem -LiteralPath $parent -File -ErrorAction Stop |
              Where-Object { $_.Name -match $pattern } |
              Sort-Object -Property @{ Expression = {
                if ($_.Name -match '\.targetsize-256(?:_|\.)') { 0 }
                elseif ($_.Name -match '\.scale-200(?:_|\.)') { 1 }
                elseif ($_.Name -match '\.targetsize-48(?:_|\.)') { 2 }
                elseif ($_.Name -match '\.scale-100(?:_|\.)') { 3 }
                else { 4 }
              } }, Name | Select-Object -First 1
            if ($best) { $result = @{ status = 'found'; path = $best.FullName }; break }
          }
        }
      }
    }
  }
  [Console]::WriteLine(($result | ConvertTo-Json -Compress))
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
`;

export function runWindowsPowerShell(script: string, input: unknown, timeout = 10000): Promise<string> {
  const executable = path.join(process.env.SystemRoot || process.env.WINDIR || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return new Promise((resolve, reject) => {
    const child = execFile(executable, ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
      { encoding: 'utf8', timeout, windowsHide: true, maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
        if (error) reject(new Error(`Windows PowerShell failed (${error.killed ? 'timeout' : error.code}): ${stderr.trim() || 'process exited without diagnostics'}`));
        else resolve(stdout.trim());
      });
    child.stdin?.on('error', () => { /* Process exit is reported by execFile's callback. */ });
    child.stdin?.end(JSON.stringify(input));
  });
}

export type UwpManifestIcon = { status: 'found'; path: string } | { status: 'missing'; reason: string };
export async function lookupUwpManifestIcon(aumid: string, timeout = 10000): Promise<UwpManifestIcon> {
  const result = JSON.parse(await runWindowsPowerShell(UWP_ICON_SCRIPT, { aumid }, timeout));
  if (result?.status === 'found' && typeof result.path === 'string' && path.isAbsolute(result.path)) return result;
  if (result?.status === 'missing' && typeof result.reason === 'string') return result;
  throw new Error('Invalid UWP icon lookup response');
}

export async function extractUwpIcon(aumid: string, shellIcon: (target: string) => Promise<Buffer | null>, options: {
  lookup?: typeof lookupUwpManifestIcon;
  warn?: (...args: unknown[]) => void;
  missing?: (...args: unknown[]) => void;
} = {}): Promise<Buffer | null> {
  const warn = options.warn || console.warn;
  let reason = 'invalid-aumid';
  if (aumid.split('!').length === 2) {
    try {
      const result = await (options.lookup || lookupUwpManifestIcon)(aumid);
      if (result.status === 'found') return await fs.readFile(result.path);
      reason = result.reason;
    } catch (error) {
      warn('[ICON] UWP manifest lookup failed:', aumid, error instanceof Error ? error.message : error);
      reason = 'lookup-failed';
    }
  }
  try {
    const buffer = await shellIcon(`shell:AppsFolder\\${aumid}`);
    if (buffer && buffer.length > 100) return buffer;
  } catch (error) { warn('[ICON] UWP shell lookup failed:', aumid, error); }
  (options.missing || console.info)('[ICON] UWP icon unavailable; shortcut retained:', aumid, reason);
  return null;
}
