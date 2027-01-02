<?php

declare(strict_types=1);

namespace __NS__\Term;

/** Small text helpers. */
final class Text
{
    private function __construct()
    {
    }

    /** How many characters (not bytes) the text has. */
    public static function width(string $s): int
    {
        $n = preg_match_all('/./su', $s);
        return $n === false ? strlen($s) : $n;
    }

    /** The first character of the text and the rest. */
    public static function firstChar(string $s): array
    {
        if (preg_match('/^(.)(.*)$/su', $s, $m) === 1) {
            return [$m[1], $m[2]];
        }
        return [substr($s, 0, 1), substr($s, 1)];
    }
}
