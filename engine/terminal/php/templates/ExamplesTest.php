<?php

// Generated: runs the program the way a user would.
declare(strict_types=1);

namespace __NS__\Tests;

use __NS__\Cli\Program;
use __NS__\Term\Check;
use __NS__\Term\Streams;

final class ExamplesTest
{
    private const BINARY = __BINARY__;
    private const VERSION = __VERSION__;

    /** @return list<array{0: string, 1: list<string>, 2: int, 3: ?string, 4: ?string}> */
    private static function examples(): array
    {
        return [
__EXAMPLES__
        ];
    }

    /** @return array{0: int, 1: string, 2: string} */
    private static function run(string ...$args): array
    {
        $in = fopen('php://memory', 'r+');
        $out = fopen('php://memory', 'r+');
        $err = fopen('php://memory', 'r+');
        $env = static function (string $name): ?string {
            $v = getenv($name);
            return $v === false ? null : $v;
        };
        $code = Program::app()->run(array_values($args), new Streams($in, $out, $err, $env, false));
        rewind($out);
        rewind($err);
        return [$code, (string) stream_get_contents($out), (string) stream_get_contents($err)];
    }

    // An expectation written as /pattern/ is a regular expression, anything else is a substring.
    private static function matches(string $text, string $expectation): bool
    {
        if (strlen($expectation) > 2 && str_starts_with($expectation, '/') && str_ends_with($expectation, '/')) {
            return preg_match("\x01" . substr($expectation, 1, -1) . "\x01u", $text) === 1;
        }
        return str_contains($text, $expectation);
    }

    public static function testHelpPrintsTheUsage(): void
    {
        [$code, $out] = self::run('--help');
        Check::isTrue($code === 0 && str_contains($out, self::BINARY), "exit $code: $out");
    }

    public static function testVersionPrintsTheVersion(): void
    {
        [$code, $out] = self::run('--version');
        Check::isTrue($code === 0 && trim($out) === self::VERSION, "exit $code: $out");
    }

    public static function testExamples(): void
    {
        $problems = '';
        foreach (self::examples() as [$label, $args, $exit, $stdout, $stderr]) {
            [$code, $out, $err] = self::run(...$args);
            if ($code !== $exit) {
                $problems .= "$label: exit code $code, expected $exit. stdout: $out stderr: $err\n";
            }
            if ($stdout !== null && !self::matches($out, $stdout)) {
                $problems .= "$label: stdout did not match $stdout: $out\n";
            }
            if ($stderr !== null && !self::matches($err, $stderr)) {
                $problems .= "$label: stderr did not match $stderr: $err\n";
            }
        }
        Check::isTrue($problems === '', $problems);
    }
}
