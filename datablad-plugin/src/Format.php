<?php
namespace SB\Datablad;

/**
 * Value formatting for the data sheet. Swedish style: decimal comma, thin space as thousands separator.
 * Every formatter returns null for an empty value, and the renderer drops a row whose value is null.
 */
final class Format
{
    const NBSP = "\u{00A0}";

    public static function isEmpty($v): bool
    {
        if (is_array($v)) {
            return count(array_filter($v, fn($x) => !self::isEmpty($x))) === 0;
        }
        return $v === null || $v === false || trim((string) $v) === '';
    }

    /** 1000 -> "1 000", 14.7 -> "14,7". Non-numeric text is returned as it is. */
    public static function num($v): string
    {
        $s = trim((string) $v);
        // "69 kg" or "2 l/s" typed into a number field: keep the number, the formatter adds the unit
        if (preg_match('#^(?:Ø|ø)?\s*(-?[\d\s\x{00A0}.,]+?)\s*(kg|mm|m|l|l/s|cm²|cm2|st|kN)?$#u', $s, $m)) {
            $s = trim($m[1]);
        }
        $n = str_replace([' ', self::NBSP, ','], ['', '', '.'], $s);
        if (!is_numeric($n)) {
            return $s;
        }
        $f = (float) $n;
        $dec = (floor($f) == $f) ? 0 : min(2, strlen(rtrim(substr(strrchr($n, '.') ?: '.', 1), '0')));
        return number_format($f, $dec, ',', self::NBSP);
    }

    /** The number in a raw value ("Ø384 mm" -> 384.0), or null. */
    public static function number($v): ?float
    {
        if (self::isEmpty($v)) return null;
        $s = self::num(is_array($v) ? reset($v) : $v);
        $s = str_replace([self::NBSP, ','], ['', '.'], $s);
        return is_numeric($s) ? (float) $s : null;
    }

    public static function text($v): ?string
    {
        if (self::isEmpty($v)) {
            return null;
        }
        if (is_array($v)) {
            return implode(', ', array_map('strval', array_filter($v, fn($x) => !self::isEmpty($x))));
        }
        return trim((string) $v);
    }

    /**
     * @param string $fmt  text, mm, kg, m, l, ls, cm2, pair, dia, dia1, class, st, yesno
     * @param array  $vals one or two raw values (key, key2 in families.php)
     */
    public static function value(string $fmt, array $vals): ?string
    {
        $a = $vals[0] ?? null;
        $b = $vals[1] ?? null;
        if (self::isEmpty($a)) {
            return null;
        }
        $unit = fn($u) => self::num(is_array($a) ? reset($a) : $a) . self::NBSP . $u;
        switch ($fmt) {
            case 'mm':   return $unit('mm');
            case 'kg':   return $unit('kg');
            case 'm':    return $unit('m');
            case 'l':    return $unit('l');
            case 'ls':   return $unit('l/s');
            case 'cm2':  return $unit('cm²');
            case 'st':   return $unit('st');
            case 'dia1': return 'Ø' . self::NBSP . $unit('mm');
            case 'dia':
                // "Ø 400 mm", or a range "Ø 400 till 425 mm" when min and max differ
                if (!self::isEmpty($b) && self::num($b) !== self::num($a)) {
                    return 'Ø' . self::NBSP . self::num($a) . ' till ' . self::num($b) . self::NBSP . 'mm';
                }
                return 'Ø' . self::NBSP . $unit('mm');
            case 'pair':
                if (!self::isEmpty($b) && self::num($b) !== self::num($a)) {
                    return self::num($a) . ' × ' . self::num($b) . self::NBSP . 'mm';
                }
                return self::isEmpty($b) ? $unit('mm') : self::num($a) . ' × ' . self::num($a) . self::NBSP . 'mm';
            case 'yesno':
                $t = mb_strtolower(trim((string) (is_array($a) ? reset($a) : $a)));
                if (in_array($t, ['1', 'yes', 'ja', 'true'], true)) return 'Ja';
                if (in_array($t, ['0', 'no', 'nej', 'false'], true)) return 'Nej';
                return self::text($a);
            case 'class':
                // EN 124 class with its test load: "B125 (125 kN)"
                $t = self::text($a);
                if (preg_match('/^([A-F])\s?(\d{2,3})$/', (string) $t, $m)) {
                    return $m[1] . $m[2] . ' (' . $m[2] . self::NBSP . 'kN)';
                }
                return $t;
            default:
                return self::text($a);
        }
    }

    /** Short value for the key facts row: class without the kN note. */
    public static function fact(string $fmt, array $vals): ?string
    {
        // several EN 124 classes (a cable well for every lid): "A15 till F900" instead of the whole list
        $a = $vals[0] ?? null;
        $list = is_array($a) ? $a : preg_split('/\s*,\s*/', (string) $a);
        if (count($list) > 2 && count(array_filter($list, fn($c) => preg_match('/^[A-F]\s?\d{2,3}$/', trim((string) $c)))) === count($list)) {
            return trim((string) reset($list)) . ' till ' . trim((string) end($list));
        }
        return self::value($fmt === 'class' ? 'text' : $fmt, $vals);
    }

    public static function esc($s): string
    {
        return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
