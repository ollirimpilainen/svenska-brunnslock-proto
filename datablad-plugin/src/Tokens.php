<?php
namespace SB\Datablad;

/**
 * Design tokens. The defaults are in tokens.json. An override (the admin setting, a partial JSON) is merged on
 * top key by key, so a new token file from design only has to contain what changed.
 *
 * The CSS template (templates/datablad.css) refers to tokens as {{color.ink}}, {{size.h1}} and so on.
 * mPDF does not support CSS custom properties, so the values are written into the CSS before rendering.
 */
final class Tokens
{
    /** @var array */
    private $t;

    public function __construct(array $tokens)
    {
        $this->t = $tokens;
    }

    public static function load(string $defaultsFile, $override = null): self
    {
        $base = json_decode((string) file_get_contents($defaultsFile), true);
        if (!is_array($base)) {
            throw new \RuntimeException('tokens.json is not valid JSON');
        }
        if (is_string($override) && trim($override) !== '') {
            $override = json_decode($override, true);
        }
        if (is_array($override)) {
            $base = self::merge($base, $override);
        }
        return new self($base);
    }

    private static function merge(array $a, array $b): array
    {
        foreach ($b as $k => $v) {
            $a[$k] = (is_array($v) && isset($a[$k]) && is_array($a[$k])) ? self::merge($a[$k], $v) : $v;
        }
        return $a;
    }

    /** Problems in an override before it is saved: unknown keys, bad colours, bad sizes. */
    public static function validate(string $defaultsFile, string $json): array
    {
        $errors = [];
        $o = json_decode($json, true);
        if (!is_array($o)) {
            return ['Inte giltig JSON: ' . json_last_error_msg()];
        }
        $base = json_decode((string) file_get_contents($defaultsFile), true);
        $walk = function ($node, $ref, $path) use (&$walk, &$errors) {
            foreach ($node as $k => $v) {
                $p = $path === '' ? $k : $path . '.' . $k;
                if ($k === '$meta') continue;
                if (!is_array($ref) || !array_key_exists($k, $ref)) {
                    $errors[] = 'Okänd token: ' . $p;
                    continue;
                }
                if (is_array($v)) {
                    $walk($v, $ref[$k], $p);
                } elseif (strpos($p, 'color.') === 0 && !preg_match('/^#([0-9a-f]{3}|[0-9a-f]{6})$/i', (string) $v)) {
                    $errors[] = $p . ': färg ska vara #rrggbb';
                } elseif ((strpos($p, 'size.') === 0 || strpos($p, 'space.') === 0) && !preg_match('/^\d+(\.\d+)?(pt|mm|px)$/', (string) $v)) {
                    $errors[] = $p . ': storlek ska vara t.ex. 9pt eller 14mm';
                }
            }
        };
        $walk($o, $base, '');
        return $errors;
    }

    public function get(string $path, $default = '')
    {
        $node = $this->t;
        foreach (explode('.', $path) as $k) {
            if (!is_array($node) || !array_key_exists($k, $node)) {
                return $default;
            }
            $node = $node[$k];
        }
        return $node;
    }

    public function all(): array
    {
        return $this->t;
    }

    /** Hash of the look: when it changes, every data sheet is regenerated (the edition does not change). */
    public function hash(): string
    {
        $t = $this->t;
        unset($t['$meta']);
        return md5(json_encode($t));
    }

    /** Writes token values into a CSS template. {{font.heading.family}} becomes "Hanken Grotesk", fallbacks appended. */
    public function fill(string $css): string
    {
        return preg_replace_callback('/\{\{\s*([a-z0-9_.\-]+)\s*\}\}/i', function ($m) {
            $v = $this->get($m[1], null);
            if ($v === null || is_array($v)) {
                throw new \RuntimeException('Missing token in CSS: ' . $m[1]);
            }
            if (preg_match('/^font\.[a-z]+\.family$/', $m[1])) {
                return '"' . $v . '", ' . $this->get('font.fallback', 'Arial, sans-serif');
            }
            return (string) $v;
        }, $css);
    }
}
