<?php

declare(strict_types=1);

namespace __NS__\Term;

/** Plain text tables. */
final class Table
{
    private function __construct()
    {
    }

    public static function cell(mixed $v): string
    {
        if ($v === null) {
            return '';
        }
        if (is_string($v)) {
            return $v;
        }
        if ($v instanceof Value) {
            return $v->str();
        }
        return Json::compact($v);
    }

    /**
     * Lays rows (arrays or Obj) out as a table. With no columns it uses every key, in the order they first appear.
     * @param array<int, mixed> $rows
     */
    public static function format(array $rows, string ...$columns): string
    {
        $cols = array_values($columns);
        $maps = [];
        foreach ($rows as $row) {
            $maps[] = $row instanceof Obj ? $row->data : (is_array($row) ? $row : null);
        }
        if ($cols === []) {
            $seen = [];
            foreach ($maps as $map) {
                if ($map !== null) {
                    foreach (array_keys($map) as $k) {
                        $seen[(string) $k] = true;
                    }
                }
            }
            $cols = array_map('strval', array_keys($seen));
        }
        if ($cols === []) {
            return '';
        }
        $widths = array_map([Text::class, 'width'], $cols);
        $cells = [];
        foreach ($maps as $map) {
            $line = [];
            foreach ($cols as $k => $name) {
                $text = self::cell($map === null ? null : ($map[$name] ?? null));
                $line[$k] = $text;
                $widths[$k] = max($widths[$k], Text::width($text));
            }
            $cells[] = $line;
        }
        $out = self::line($cols, $widths) . "\n";
        foreach ($cells as $line) {
            $out .= self::line($line, $widths) . "\n";
        }
        return $out;
    }

    /**
     * @param list<string> $values
     * @param list<int> $widths
     */
    private static function line(array $values, array $widths): string
    {
        $b = '';
        foreach ($values as $k => $v) {
            if ($k > 0) {
                $b .= '  ';
            }
            $b .= $v . str_repeat(' ', max(0, $widths[$k] - Text::width($v)));
        }
        return rtrim($b, ' ');
    }
}
