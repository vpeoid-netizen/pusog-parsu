$root = "H:\My Drive\PUSOG Leadership Framework"
$prefix = "http://127.0.0.1:8765/"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)
$listener.Start()
Write-Output "LISTENING"
$mimes = @{
  ".html" = "text/html; charset=utf-8"
  ".css" = "text/css; charset=utf-8"
  ".js" = "text/javascript; charset=utf-8"
  ".jpg" = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".png" = "image/png"
  ".webp" = "image/webp"
  ".mp4" = "video/mp4"
  ".pdf" = "application/pdf"
  ".docx" = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
}
$script:newsJson = $null
$script:newsAt = [datetime]::MinValue

function Strip-Html([string]$html) {
  if ([string]::IsNullOrWhiteSpace($html)) { return "" }
  $text = [regex]::Replace($html, "<[^>]+>", " ")
  $text = [Net.WebUtility]::HtmlDecode($text)
  $text = [regex]::Replace($text, "\s+", " ").Trim()
  if ($text.Length -gt 280) { $text = $text.Substring(0, 277) + "..." }
  return $text
}

function Absolute-Url([string]$path) {
  if ([string]::IsNullOrWhiteSpace($path)) { return "" }
  if ($path.StartsWith("http")) { return $path }
  if ($path.StartsWith("/")) { return "https://www.parsu.edu.ph" + $path }
  return "https://www.parsu.edu.ph/" + $path
}

function Add-Article($list, $seen, $title, $href, $date, $image, $summary) {
  $url = Absolute-Url ([Net.WebUtility]::HtmlDecode($href))
  $key = ($url -split "\?")[0]
  if ($seen.ContainsKey($key)) { return }
  $seen[$key] = $true
  $when = $date
  try { $when = ([datetimeoffset]::Parse($date)).ToString("d MMMM yyyy") } catch {}
  $list.Add([ordered]@{
    title = ([Net.WebUtility]::HtmlDecode($title)).Trim()
    url = $url
    date = $when
    image = (Absolute-Url $image)
    summary = $summary
  }) | Out-Null
}

$cacheFile = Join-Path $root "site\news-cache.json"
function Get-News {
  if ($script:newsJson -and ((Get-Date) - $script:newsAt).TotalMinutes -lt 10) { return $script:newsJson }
  if (Test-Path -LiteralPath $cacheFile) {
    $age = (Get-Date) - (Get-Item -LiteralPath $cacheFile).LastWriteTime
    if ($age.TotalMinutes -lt 10) {
      $script:newsJson = [IO.File]::ReadAllText($cacheFile)
      $script:newsAt = (Get-Item -LiteralPath $cacheFile).LastWriteTime
      return $script:newsJson
    }
  }
  $articles = New-Object System.Collections.Generic.List[object]
  $seen = @{}
  $pages = @()
  $feed = "https://www.parsu.edu.ph/component/content/category/news?format=feed&type=rss&Itemid=449"
  $pages += $feed
  for ($start = 0; $start -le 80; $start += 5) {
    $pages += "https://www.parsu.edu.ph/component/content/category/news?Itemid=449&start=$start"
  }
  foreach ($page in $pages) {
    try {
      $response = Invoke-WebRequest -Uri $page -UseBasicParsing -TimeoutSec 30
      $html = $response.Content
    } catch { continue }
    if ($page -like "*format=feed*") {
      try {
        $xml = [xml]$html
        foreach ($item in $xml.rss.channel.item) {
          $img = ""
          $match = [regex]::Match([string]$item.description.InnerXml, 'src="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"', "IgnoreCase")
          if ($match.Success) { $img = $match.Groups[1].Value }
          $summary = Strip-Html ([string]$item.description.InnerText)
          Add-Article $articles $seen $item.title $item.link $item.pubDate $img $summary
        }
      } catch {}
      continue
    }
    $chunks = [regex]::Split($html, 'itemprop="blogPost"')
    for ($i = 1; $i -lt $chunks.Length; $i++) {
      $chunk = $chunks[$i]
      $link = [regex]::Match($chunk, 'href="([^"]+)"')
      if (-not $link.Success) { continue }
      $title = ""
      $titleMatch = [regex]::Match($chunk, 'href="[^"]+">\s*([^<]+)')
      if ($titleMatch.Success) { $title = $titleMatch.Groups[1].Value }
      $date = ""
      $dateMatch = [regex]::Match($chunk, 'datetime="([^"]+)"')
      if ($dateMatch.Success) { $date = $dateMatch.Groups[1].Value }
      $img = ""
      $imgMatch = [regex]::Match($chunk, 'src="(/images/[^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"', "IgnoreCase")
      if ($imgMatch.Success) { $img = [Net.WebUtility]::HtmlDecode($imgMatch.Groups[1].Value) }
      $summary = ""
      $para = [regex]::Match($chunk, "<p[^>]*>(.*?)</p>", "Singleline")
      if ($para.Success) { $summary = Strip-Html $para.Groups[1].Value }
      Add-Article $articles $seen $title $link.Groups[1].Value $date $img $summary
    }
  }
  $payload = @{ updated = (Get-Date).ToUniversalTime().ToString("o"); articles = $articles }
  $script:newsJson = $payload | ConvertTo-Json -Depth 5 -Compress
  $script:newsAt = Get-Date
  [IO.File]::WriteAllText($cacheFile, $script:newsJson)
  return $script:newsJson
}

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  try {
    $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart("/"))
    if ($rel -eq "api/image") {
      $target = $ctx.Request.QueryString["u"]
      if ($target -notlike "https://www.parsu.edu.ph/images/*" -and $target -notlike "https://parsu.edu.ph/images/*") {
        $ctx.Response.StatusCode = 400
        $ctx.Response.Close()
        continue
      }
      $req = [Net.HttpWebRequest]::Create($target)
      $req.Method = "GET"
      $req.Timeout = 30000
      $req.UserAgent = "ParSU-PUSOG"
      $remote = $req.GetResponse()
      $ctx.Response.StatusCode = 200
      $ctx.Response.ContentType = $remote.ContentType
      if ($remote.ContentLength -gt 0) { $ctx.Response.ContentLength64 = $remote.ContentLength }
      $ctx.Response.Headers["Cache-Control"] = "public, max-age=3600"
      $remote.GetResponseStream().CopyTo($ctx.Response.OutputStream)
      $remote.Close()
      $ctx.Response.Close()
      continue
    }
    if ($rel -eq "api/news") {
      $json = Get-News
      $bytes = [Text.Encoding]::UTF8.GetBytes($json)
      $ctx.Response.StatusCode = 200
      $ctx.Response.ContentType = "application/json; charset=utf-8"
      $ctx.Response.Headers["Access-Control-Allow-Origin"] = "*"
      $ctx.Response.Headers["Cache-Control"] = "no-store"
      $ctx.Response.ContentLength64 = $bytes.Length
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      $ctx.Response.Close()
      continue
    }
    if ([string]::IsNullOrWhiteSpace($rel)) { $rel = "site/index.html" }
    $rel = $rel -replace "/", "\"
    $full = [IO.Path]::GetFullPath((Join-Path $root $rel))
    $rootFull = [IO.Path]::GetFullPath($root)
    if (-not $full.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $full -PathType Leaf)) {
      $ctx.Response.StatusCode = 404
      $buf = [Text.Encoding]::UTF8.GetBytes("Not found")
      $ctx.Response.OutputStream.Write($buf, 0, $buf.Length)
      $ctx.Response.Close()
      continue
    }
    $ext = [IO.Path]::GetExtension($full).ToLowerInvariant()
    $ctx.Response.StatusCode = 200
    $ctx.Response.ContentType = $(if ($mimes.ContainsKey($ext)) { $mimes[$ext] } else { "application/octet-stream" })
    $fs = [IO.File]::OpenRead($full)
    $ctx.Response.ContentLength64 = $fs.Length
    $fs.CopyTo($ctx.Response.OutputStream)
    $fs.Close()
    $ctx.Response.Close()
  } catch {
    try { $ctx.Response.Abort() } catch {}
  }
}
