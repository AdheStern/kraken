# public/scripts/registrar-equipo.ps1
# Kraken by DIMA - Registro de equipos (AGENTS.md §2.12): lee los datos, la ficha de TI y las piezas de este equipo
# (procesador, memorias, discos, batería, tarjeta de video) y los muestra en un QR para darlo de alta en Kraken
# (Activos > Nuevo activo > Leer QR). No se conecta a la red ni lleva credenciales.
#
# Uso: doble clic en registrar-equipo.cmd (lo arma Kraken con este script adentro), o en una consola:
#   powershell -ExecutionPolicy Bypass -File .\registrar-equipo.ps1
# -SoloDatos imprime el texto del QR (el mismo de «Copiar datos») y termina.
# TRAMPA: se guarda en UTF-8 con BOM; sin él, Windows PowerShell 5.1 lo lee como ANSI y rompe las tildes.
param([switch]$SoloDatos)

Set-StrictMode -Off
$ErrorActionPreference = 'SilentlyContinue'

function Test-Admin {
  $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
  ([Security.Principal.WindowsPrincipal]$identity).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

# POR QUÉ: el serial de la batería y el estado de BitLocker solo se leen como administrador.
if (-not $SoloDatos -and -not (Test-Admin) -and $PSCommandPath) {
  try {
    Write-Host 'Se abrirá una ventana de administrador: acepta el aviso de Windows (si no lo ves, parpadea en la barra de tareas).'
    $shell = (Get-Process -Id $PID).Path
    Start-Process -FilePath $shell -Verb RunAs -ErrorAction Stop -ArgumentList @(
      '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"")
    exit
  } catch {
    Write-Warning 'Sin permisos de administrador: el serial de la batería y el cifrado pueden quedar vacíos.'
  }
}

function Get-Cim([string]$Class, [string]$Namespace = 'root/cimv2') {
  try { @(Get-CimInstance -ClassName $Class -Namespace $Namespace -ErrorAction Stop) } catch { @() }
}

function Get-Clean($Value) {
  if ($null -eq $Value) { return $null }
  $text = ("$Value" -replace '[\x00-\x1F]', ' ' -replace '\s+', ' ').Trim()
  if ($text) { return $text.Substring(0, [Math]::Min(150, $text.Length)) }
  return $null
}

function Get-Disks {
  $virtual = 'USB', 'SD', 'MMC', 'File Backed Virtual', 'Virtual', 'Unknown'
  $disks = try { @(Get-PhysicalDisk -ErrorAction Stop | Where-Object { "$($_.BusType)" -notin $virtual }) } catch { @() }
  if ($disks.Count -gt 0) {
    return @($disks | ForEach-Object {
        $model = if ($_.Model) { $_.Model } else { $_.FriendlyName }
        [ordered]@{ mf = Get-Clean $_.Manufacturer; md = Get-Clean $model; sn = Get-Clean $_.SerialNumber; b = [uint64]$_.Size }
      })
  }
  return @(Get-Cim Win32_DiskDrive | Where-Object { $_.InterfaceType -ne 'USB' -and $_.MediaType -notmatch 'Removable|External' } |
      ForEach-Object { [ordered]@{ mf = $null; md = Get-Clean $_.Model; sn = Get-Clean $_.SerialNumber; b = [uint64]$_.Size } })
}

function Get-Batteries {
  $static = Get-Cim BatteryStaticData 'root/wmi'
  if ($static.Count -gt 0) {
    return @($static | ForEach-Object { [ordered]@{ mf = Get-Clean $_.ManufactureName; md = Get-Clean $_.DeviceName; sn = Get-Clean $_.SerialNumber } })
  }
  return @(Get-Cim Win32_Battery | ForEach-Object { [ordered]@{ mf = $null; md = Get-Clean $_.Name; sn = $null } })
}

function Get-DiskEncryption {
  $volume = Get-Cim Win32_EncryptableVolume 'root/cimv2/Security/MicrosoftVolumeEncryption' |
    Where-Object { $_.DriveLetter -eq $env:SystemDrive } | Select-Object -First 1
  if ($null -eq $volume) { return $null }
  return ($volume.ProtectionStatus -eq 1)
}

function Get-DeviceScan {
  $cs = Get-Cim Win32_ComputerSystem | Select-Object -First 1
  $product = Get-Cim Win32_ComputerSystemProduct | Select-Object -First 1
  $bios = Get-Cim Win32_BIOS | Select-Object -First 1
  $enclosure = Get-Cim Win32_SystemEnclosure | Select-Object -First 1
  $os = Get-Cim Win32_OperatingSystem | Select-Object -First 1
  # POR QUÉ: Lenovo pone el tipo de máquina en Model («20XWS0B200»); el nombre comercial está en Version.
  $model = if ($cs.Manufacturer -match 'lenovo' -and $product.Version) { $product.Version } else { $cs.Model }
  $antivirus = (Get-Cim AntiVirusProduct 'root/SecurityCenter2' | ForEach-Object { $_.displayName } | Select-Object -Unique) -join ', '
  [ordered]@{
    k   = 'kraken-equipo'
    v   = 1
    pc  = [ordered]@{
      mf  = Get-Clean $cs.Manufacturer
      md  = Get-Clean $model
      sn  = Get-Clean $bios.SerialNumber
      ch  = @($enclosure.ChassisTypes | ForEach-Object { [int]$_ })
      hn  = Get-Clean $env:COMPUTERNAME
      os  = Get-Clean $os.Caption
      osv = Get-Clean $os.Version
      dom = if ($cs.PartOfDomain) { Get-Clean $cs.Domain } else { $null }
      bl  = Get-DiskEncryption
      av  = Get-Clean $antivirus
    }
    cpu = @(Get-Cim Win32_Processor | ForEach-Object { [ordered]@{ md = Get-Clean $_.Name } })
    ram = @(Get-Cim Win32_PhysicalMemory | ForEach-Object {
        [ordered]@{ mf = Get-Clean $_.Manufacturer; pn = Get-Clean $_.PartNumber; sn = Get-Clean $_.SerialNumber; b = [uint64]$_.Capacity }
      })
    dsk = @(Get-Disks)
    bat = @(Get-Batteries)
    gpu = @(Get-Cim Win32_VideoController | ForEach-Object { [ordered]@{ md = Get-Clean $_.Name } })
  }
}

function Get-Summary($Scan) {
  $ramGb = [Math]::Round((($Scan.ram | ForEach-Object { $_.b } | Measure-Object -Sum).Sum) / 1GB)
  $disks = ($Scan.dsk | ForEach-Object { '{0} GB' -f [Math]::Round($_.b / 1e9) }) -join ' + '
  $serial = if ($Scan.pc.sn) { $Scan.pc.sn } else { 'sin serial' }
  $name = if ("$($Scan.pc.md)" -like "$($Scan.pc.mf)*") { $Scan.pc.md } else { "$($Scan.pc.mf) $($Scan.pc.md)" }
  @(
    '{0}  ·  {1}  ·  {2}' -f $Scan.pc.hn, $name, $serial
    '{0}  ·  RAM {1} GB  ·  Disco {2}' -f ($Scan.cpu | Select-Object -First 1).md, $ramGb, $disks
  ) -join "`r`n"
}

function New-QrBitmap([bool[,]]$Matrix, [int]$Scale) {
  $quiet = 4
  $n = $Matrix.GetLength(0)
  $side = ($n + 2 * $quiet) * $Scale
  $bitmap = New-Object System.Drawing.Bitmap $side, $side
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.Clear([System.Drawing.Color]::White)
  for ($y = 0; $y -lt $n; $y++) {
    for ($x = 0; $x -lt $n; $x++) {
      if ($Matrix[$y, $x]) {
        $graphics.FillRectangle([System.Drawing.Brushes]::Black, ($x + $quiet) * $Scale, ($y + $quiet) * $Scale, $Scale, $Scale)
      }
    }
  }
  $graphics.Dispose()
  return $bitmap
}

function Show-QrWindow([string]$Json, [string]$Summary) {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  [System.Windows.Forms.Application]::EnableVisualStyles()
  $matrix = [KrakenQr]::Encode($Json)
  $modules = $matrix.GetLength(0) + 8
  $room = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea.Height - 260
  $scale = [Math]::Max(2, [Math]::Min(8, [Math]::Floor($room / $modules)))

  $form = New-Object System.Windows.Forms.Form
  $form.Text = 'Kraken - Registrar este equipo'
  $form.StartPosition = 'CenterScreen'
  $form.AutoSize = $true
  $form.AutoSizeMode = 'GrowAndShrink'
  $form.BackColor = [System.Drawing.Color]::White
  $form.Font = New-Object System.Drawing.Font 'Segoe UI', 10
  # POR QUÉ: abierta desde una consola, la ventana puede quedar detrás de otras; se trae al frente al mostrarse.
  $form.TopMost = $true
  $form.Add_Shown({ $form.Activate(); $form.TopMost = $false })

  $layout = New-Object System.Windows.Forms.FlowLayoutPanel
  $layout.FlowDirection = 'TopDown'
  $layout.AutoSize = $true
  $layout.Padding = New-Object System.Windows.Forms.Padding 16
  $form.Controls.Add($layout)

  $title = New-Object System.Windows.Forms.Label
  $title.Text = 'En Kraken: Activos > Nuevo activo > «Leer QR», y apunta la cámara a este código.'
  $title.AutoSize = $true
  $layout.Controls.Add($title)

  $picture = New-Object System.Windows.Forms.PictureBox
  $picture.SizeMode = 'AutoSize'
  $picture.Image = New-QrBitmap $matrix $scale
  $layout.Controls.Add($picture)

  $details = New-Object System.Windows.Forms.Label
  $details.Text = $Summary
  $details.AutoSize = $true
  $details.ForeColor = [System.Drawing.Color]::DimGray
  $layout.Controls.Add($details)

  $buttons = New-Object System.Windows.Forms.FlowLayoutPanel
  $buttons.AutoSize = $true
  $copy = New-Object System.Windows.Forms.Button
  $copy.Text = 'Copiar datos'
  $copy.AutoSize = $true
  $copy.Add_Click({ Set-Clipboard -Value $Json; $copy.Text = 'Copiados: pégalos en «Pegar datos»' })
  $close = New-Object System.Windows.Forms.Button
  $close.Text = 'Cerrar'
  $close.AutoSize = $true
  $close.Add_Click({ $form.Close() })
  $buttons.Controls.AddRange(@($copy, $close))
  $layout.Controls.Add($buttons)

  $form.AcceptButton = $close
  [void]$form.ShowDialog()
}

# POR QUÉ: Windows no trae un generador de QR y el equipo puede estar sin internet; va incluido.
$KrakenQrSource = @'
using System;
using System.Collections.Generic;
using System.Text;

// Codificador QR (modo byte, nivel L) sin dependencias; sigue ISO/IEC 18004 como el de Project Nayuki (MIT).

public static class KrakenQr
{
    // POR QUÉ: tablas del estándar ISO/IEC 18004 para los niveles L (índice 0) y M (índice 1), versiones 1 a 40.
    static readonly int[][] EccPerBlock = {
        new int[] {-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30},
        new int[] {-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28}
    };
    static readonly int[][] NumBlocks = {
        new int[] {-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25},
        new int[] {-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49}
    };
    static readonly int[] FormatBitsOf = { 1, 0 };

    // POR QUÉ: nivel L; el QR se lee de una pantalla, sin manchas ni roturas, y así queda menos denso para la cámara.
    const int Ecl = 0;

    // Devuelve la matriz de módulos (true = oscuro) del texto en modo byte, en la versión más chica en que cabe.
    public static bool[,] Encode(string text)
    {
        byte[] data = Encoding.UTF8.GetBytes(text);
        for (int version = 1; version <= 40; version++)
        {
            int capacityBits = DataCodewords(version, Ecl) * 8;
            int usedBits = 4 + (version < 10 ? 8 : 16) + data.Length * 8;
            if (usedBits <= capacityBits) return Build(data, version, Ecl);
        }
        throw new ArgumentException("Los datos no caben en un QR.");
    }

    static int RawDataModules(int version)
    {
        int result = (16 * version + 128) * version + 64;
        if (version >= 2)
        {
            int numAlign = version / 7 + 2;
            result -= (25 * numAlign - 10) * numAlign - 55;
            if (version >= 7) result -= 36;
        }
        return result;
    }

    static int DataCodewords(int version, int ecl)
    {
        return RawDataModules(version) / 8 - EccPerBlock[ecl][version] * NumBlocks[ecl][version];
    }

    static bool[,] Build(byte[] data, int version, int ecl)
    {
        List<bool> bits = new List<bool>();
        Append(bits, 4, 4);
        Append(bits, data.Length, version < 10 ? 8 : 16);
        foreach (byte b in data) Append(bits, b, 8);
        int capacity = DataCodewords(version, ecl) * 8;
        Append(bits, 0, Math.Min(4, capacity - bits.Count));
        Append(bits, 0, (8 - bits.Count % 8) % 8);
        for (int pad = 0xEC; bits.Count < capacity; pad ^= 0xEC ^ 0x11) Append(bits, pad, 8);
        byte[] codewords = new byte[bits.Count / 8];
        for (int i = 0; i < bits.Count; i++)
            if (bits[i]) codewords[i >> 3] |= (byte)(1 << (7 - (i & 7)));
        Matrix m = new Matrix(version);
        m.DrawFunctionPatterns();
        m.DrawCodewords(AddEccAndInterleave(codewords, version, ecl));
        int bestMask = 0;
        int bestPenalty = int.MaxValue;
        for (int mask = 0; mask < 8; mask++)
        {
            m.ApplyMask(mask);
            m.DrawFormatBits(FormatBitsOf[ecl], mask);
            int penalty = m.Penalty();
            if (penalty < bestPenalty) { bestMask = mask; bestPenalty = penalty; }
            m.ApplyMask(mask);
        }
        m.ApplyMask(bestMask);
        m.DrawFormatBits(FormatBitsOf[ecl], bestMask);
        return m.Modules;
    }

    static void Append(List<bool> bits, int value, int length)
    {
        for (int i = length - 1; i >= 0; i--) bits.Add(((value >> i) & 1) != 0);
    }

    static byte[] AddEccAndInterleave(byte[] data, int version, int ecl)
    {
        int numBlocks = NumBlocks[ecl][version];
        int blockEccLen = EccPerBlock[ecl][version];
        int rawCodewords = RawDataModules(version) / 8;
        int numShortBlocks = numBlocks - rawCodewords % numBlocks;
        int shortBlockLen = rawCodewords / numBlocks;
        byte[] divisor = RsDivisor(blockEccLen);
        List<byte[]> blocks = new List<byte[]>();
        for (int i = 0, k = 0; i < numBlocks; i++)
        {
            int datLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
            byte[] dat = new byte[datLen];
            Array.Copy(data, k, dat, 0, datLen);
            k += datLen;
            byte[] ecc = RsRemainder(dat, divisor);
            byte[] block = new byte[shortBlockLen + 1];
            Array.Copy(dat, 0, block, 0, datLen);
            Array.Copy(ecc, 0, block, block.Length - blockEccLen, blockEccLen);
            blocks.Add(block);
        }
        List<byte> result = new List<byte>();
        for (int i = 0; i < blocks[0].Length; i++)
            for (int j = 0; j < blocks.Count; j++)
                if (i != shortBlockLen - blockEccLen || j >= numShortBlocks)
                    result.Add(blocks[j][i]);
        return result.ToArray();
    }

    static byte[] RsDivisor(int degree)
    {
        byte[] result = new byte[degree];
        result[degree - 1] = 1;
        int root = 1;
        for (int i = 0; i < degree; i++)
        {
            for (int j = 0; j < degree; j++)
            {
                result[j] = (byte)GfMul(result[j], root);
                if (j + 1 < degree) result[j] ^= result[j + 1];
            }
            root = GfMul(root, 0x02);
        }
        return result;
    }

    static byte[] RsRemainder(byte[] data, byte[] divisor)
    {
        byte[] result = new byte[divisor.Length];
        foreach (byte b in data)
        {
            int factor = b ^ result[0];
            Array.Copy(result, 1, result, 0, result.Length - 1);
            result[result.Length - 1] = 0;
            for (int i = 0; i < result.Length; i++) result[i] ^= (byte)GfMul(divisor[i], factor);
        }
        return result;
    }

    static int GfMul(int x, int y)
    {
        int z = 0;
        for (int i = 7; i >= 0; i--)
        {
            z = (z << 1) ^ ((z >> 7) * 0x11D);
            z ^= ((y >> i) & 1) * x;
        }
        return z;
    }

    class Matrix
    {
        public readonly bool[,] Modules;
        readonly bool[,] isFunction;
        readonly int size;
        readonly int version;

        public Matrix(int version)
        {
            this.version = version;
            size = version * 4 + 17;
            Modules = new bool[size, size];
            isFunction = new bool[size, size];
        }

        void Set(int x, int y, bool dark)
        {
            Modules[y, x] = dark;
            isFunction[y, x] = true;
        }

        public void DrawFunctionPatterns()
        {
            for (int i = 0; i < size; i++) { Set(6, i, i % 2 == 0); Set(i, 6, i % 2 == 0); }
            DrawFinder(3, 3);
            DrawFinder(size - 4, 3);
            DrawFinder(3, size - 4);
            int[] pos = AlignmentPositions();
            int n = pos.Length;
            for (int i = 0; i < n; i++)
                for (int j = 0; j < n; j++)
                    if (!((i == 0 && j == 0) || (i == 0 && j == n - 1) || (i == n - 1 && j == 0)))
                        DrawAlignment(pos[i], pos[j]);
            DrawFormatBits(0, 0);
            DrawVersion();
        }

        int[] AlignmentPositions()
        {
            if (version == 1) return new int[0];
            int numAlign = version / 7 + 2;
            int step = (version * 8 + numAlign * 3 + 5) / (numAlign * 4 - 4) * 2;
            int[] result = new int[numAlign];
            result[0] = 6;
            for (int i = numAlign - 1, p = size - 7; i >= 1; i--, p -= step) result[i] = p;
            return result;
        }

        void DrawFinder(int x, int y)
        {
            for (int dy = -4; dy <= 4; dy++)
                for (int dx = -4; dx <= 4; dx++)
                {
                    int dist = Math.Max(Math.Abs(dx), Math.Abs(dy));
                    int xx = x + dx, yy = y + dy;
                    if (xx >= 0 && xx < size && yy >= 0 && yy < size) Set(xx, yy, dist != 2 && dist != 4);
                }
        }

        void DrawAlignment(int x, int y)
        {
            for (int dy = -2; dy <= 2; dy++)
                for (int dx = -2; dx <= 2; dx++)
                    Set(x + dx, y + dy, Math.Max(Math.Abs(dx), Math.Abs(dy)) != 1);
        }

        public void DrawFormatBits(int eclBits, int mask)
        {
            int data = eclBits << 3 | mask;
            int rem = data;
            for (int i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
            int bits = (data << 10 | rem) ^ 0x5412;
            for (int i = 0; i <= 5; i++) Set(8, i, Bit(bits, i));
            Set(8, 7, Bit(bits, 6));
            Set(8, 8, Bit(bits, 7));
            Set(7, 8, Bit(bits, 8));
            for (int i = 9; i < 15; i++) Set(14 - i, 8, Bit(bits, i));
            for (int i = 0; i < 8; i++) Set(size - 1 - i, 8, Bit(bits, i));
            for (int i = 8; i < 15; i++) Set(8, size - 15 + i, Bit(bits, i));
            Set(8, size - 8, true);
        }

        void DrawVersion()
        {
            if (version < 7) return;
            int rem = version;
            for (int i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1F25);
            int bits = version << 12 | rem;
            for (int i = 0; i < 18; i++)
            {
                bool bit = Bit(bits, i);
                int a = size - 11 + i % 3, b = i / 3;
                Set(a, b, bit);
                Set(b, a, bit);
            }
        }

        public void DrawCodewords(byte[] data)
        {
            int i = 0;
            for (int right = size - 1; right >= 1; right -= 2)
            {
                if (right == 6) right = 5;
                for (int vert = 0; vert < size; vert++)
                    for (int j = 0; j < 2; j++)
                    {
                        int x = right - j;
                        bool upward = ((right + 1) & 2) == 0;
                        int y = upward ? size - 1 - vert : vert;
                        if (!isFunction[y, x] && i < data.Length * 8)
                        {
                            Modules[y, x] = Bit(data[i >> 3], 7 - (i & 7));
                            i++;
                        }
                    }
            }
        }

        public void ApplyMask(int mask)
        {
            for (int y = 0; y < size; y++)
                for (int x = 0; x < size; x++)
                {
                    bool invert;
                    switch (mask)
                    {
                        case 0: invert = (x + y) % 2 == 0; break;
                        case 1: invert = y % 2 == 0; break;
                        case 2: invert = x % 3 == 0; break;
                        case 3: invert = (x + y) % 3 == 0; break;
                        case 4: invert = (x / 3 + y / 2) % 2 == 0; break;
                        case 5: invert = x * y % 2 + x * y % 3 == 0; break;
                        case 6: invert = (x * y % 2 + x * y % 3) % 2 == 0; break;
                        default: invert = ((x + y) % 2 + x * y % 3) % 2 == 0; break;
                    }
                    if (invert && !isFunction[y, x]) Modules[y, x] = !Modules[y, x];
                }
        }

        // LIMITACIÓN: penaliza corridas, bloques 2x2 y desbalance; no busca patrones parecidos a un localizador.
        public int Penalty()
        {
            int result = 0;
            for (int a = 0; a < size; a++)
            {
                int runRow = 1, runCol = 1;
                for (int b = 1; b < size; b++)
                {
                    if (Modules[a, b] == Modules[a, b - 1]) runRow++;
                    else { if (runRow >= 5) result += runRow - 2; runRow = 1; }
                    if (Modules[b, a] == Modules[b - 1, a]) runCol++;
                    else { if (runCol >= 5) result += runCol - 2; runCol = 1; }
                }
                if (runRow >= 5) result += runRow - 2;
                if (runCol >= 5) result += runCol - 2;
            }
            int dark = 0;
            for (int y = 0; y < size; y++)
                for (int x = 0; x < size; x++)
                {
                    if (Modules[y, x]) dark++;
                    if (x < size - 1 && y < size - 1)
                    {
                        bool c = Modules[y, x];
                        if (c == Modules[y, x + 1] && c == Modules[y + 1, x] && c == Modules[y + 1, x + 1]) result += 3;
                    }
                }
            int total = size * size;
            int k = (Math.Abs(dark * 20 - total * 10) + total - 1) / total - 1;
            return result + Math.Max(0, k) * 10;
        }

        static bool Bit(int value, int i)
        {
            return ((value >> i) & 1) != 0;
        }
    }
}
'@

if (-not $SoloDatos) { Write-Host 'Leyendo los datos y las piezas del equipo (unos segundos)...' }
$scan = Get-DeviceScan
$json = $scan | ConvertTo-Json -Compress -Depth 5
if ($SoloDatos) { Write-Output $json; return }

try {
  Write-Host 'Generando el QR...'
  Add-Type -TypeDefinition $KrakenQrSource -ErrorAction Stop
  Write-Host 'Listo: la ventana del QR está abierta. Puedes cerrar esta consola cuando termines.'
  Show-QrWindow $json (Get-Summary $scan)
} catch {
  Write-Warning "No se pudo mostrar el QR: $($_.Exception.Message)"
  Write-Host 'Copia este texto y pégalo en Kraken (Activos > Nuevo activo > Pegar datos):'
  Write-Host $json
  Read-Host 'Enter para cerrar' | Out-Null
}
