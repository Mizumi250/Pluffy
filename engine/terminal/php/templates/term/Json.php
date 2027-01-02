<?php

declare(strict_types=1);

namespace __NS__\Term;

/** JSON writing that matches JSON.stringify(value, null, 2). */
final class Json
{
    private function __construct()
    {
    }

    /** The value as JSON, two-space indented. */
    public static function pretty(mixed $value): string
    {
        $b = '';
        self::write($b, $value, 0, true);
        return $b;
    }

    /** The value as JSON on one line. */
    public static function compact(mixed $value): string
    {
        $b = '';
        self::write($b, $value, 0, false);
        return $b;
    }

    public static function number(float $d): string
    {
        if (is_nan($d) || is_infinite($d)) {
            return 'null';
        }
        if ($d === 0.0) {
            return '0';
        }
        if ($d === floor($d) && abs($d) < 1e21) {
            return sprintf('%.0f', $d);
        }
        $text = (string) json_encode($d);
        if (stripos($text, 'e') === false) {
            return $text;
        }
        // a plain decimal for a number written with an exponent
        if (preg_match('/^(-?)(\d)(?:\.(\d+))?[eE]([+-]?\d+)$/', $text, $m) !== 1) {
            return $text;
        }
        $digits = $m[2] . ($m[3] ?? '');
        $point = 1 + (int) $m[4];
        if ($point <= 0) {
            $plain = '0.' . str_repeat('0', -$point) . $digits;
        } elseif ($point >= strlen($digits)) {
            $plain = $digits . str_repeat('0', $point - strlen($digits));
        } else {
            $plain = substr($digits, 0, $point) . '.' . substr($digits, $point);
        }
        return $m[1] . $plain;
    }

    public static function quote(string $s): string
    {
        $escaped = preg_replace_callback('/["\\\\\x00-\x1f]/', static function (array $m): string {
            return match ($m[0]) {
                '"' => '\\"',
                '\\' => '\\\\',
                "\n" => '\\n',
                "\r" => '\\r',
                "\t" => '\\t',
                "\x08" => '\\b',
                "\x0c" => '\\f',
                default => sprintf('\\u%04x', ord($m[0])),
            };
        }, $s);
        return '"' . ($escaped ?? $s) . '"';
    }

    private static function pad(string &$b, int $level, bool $indent): void
    {
        if ($indent) {
            $b .= "\n" . str_repeat('  ', $level);
        }
    }

    private static function write(string &$b, mixed $v, int $level, bool $indent): void
    {
        if ($v === null) {
            $b .= 'null';
        } elseif ($v instanceof Value) {
            self::write($b, $v->toJson(), $level, $indent);
        } elseif (is_bool($v)) {
            $b .= $v ? 'true' : 'false';
        } elseif (is_int($v)) {
            $b .= (string) $v;
        } elseif (is_float($v)) {
            $b .= self::number($v);
        } elseif (is_string($v)) {
            $b .= self::quote($v);
        } elseif ($v instanceof Obj) {
            self::writeObject($b, $v->data, $level, $indent);
        } elseif (is_array($v)) {
            if (array_is_list($v)) {
                self::writeList($b, $v, $level, $indent);
            } else {
                self::writeObject($b, $v, $level, $indent);
            }
        } elseif ($v instanceof \JsonSerializable) {
            self::write($b, $v->jsonSerialize(), $level, $indent);
        } elseif ($v instanceof \Stringable) {
            $b .= self::quote((string) $v);
        } elseif (is_iterable($v)) {
            self::writeList($b, iterator_to_array($v, false), $level, $indent);
        } else {
            $b .= self::quote(get_debug_type($v));
        }
    }

    /** @param array<array-key, mixed> $items */
    private static function writeList(string &$b, array $items, int $level, bool $indent): void
    {
        if ($items === []) {
            $b .= '[]';
            return;
        }
        $b .= '[';
        $first = true;
        foreach ($items as $item) {
            if (!$first) {
                $b .= ',';
            }
            $first = false;
            self::pad($b, $level + 1, $indent);
            self::write($b, $item, $level + 1, $indent);
        }
        self::pad($b, $level, $indent);
        $b .= ']';
    }

    /** @param array<array-key, mixed> $map */
    private static function writeObject(string &$b, array $map, int $level, bool $indent): void
    {
        if ($map === []) {
            $b .= '{}';
            return;
        }
        $b .= '{';
        $first = true;
        foreach ($map as $key => $item) {
            if (!$first) {
                $b .= ',';
            }
            $first = false;
            self::pad($b, $level + 1, $indent);
            $b .= self::quote((string) $key) . ':' . ($indent ? ' ' : '');
            self::write($b, $item, $level + 1, $indent);
        }
        self::pad($b, $level, $indent);
        $b .= '}';
    }
}
