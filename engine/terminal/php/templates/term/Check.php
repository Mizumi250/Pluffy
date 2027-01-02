<?php

declare(strict_types=1);

namespace __NS__\Term;

/** Small assertions for the tests of a program. A failed check throws an AssertionError. */
final class Check
{
    private function __construct()
    {
    }

    public static function isTrue(bool $condition, string $message = 'expected true'): void
    {
        if (!$condition) {
            throw new \AssertionError($message);
        }
    }

    public static function equal(mixed $actual, mixed $expected): void
    {
        if ($actual !== $expected) {
            throw new \AssertionError('expected <' . self::show($expected) . '> but got <' . self::show($actual) . '>');
        }
    }

    public static function contains(?string $text, string $part): void
    {
        if ($text === null || !str_contains($text, $part)) {
            throw new \AssertionError('expected <' . ($text ?? 'null') . '> to contain <' . $part . '>');
        }
    }

    public static function fail(string $message): never
    {
        throw new \AssertionError($message);
    }

    private static function show(mixed $v): string
    {
        return is_string($v) ? $v : var_export($v, true);
    }
}
