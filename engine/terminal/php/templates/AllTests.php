<?php

// Generated: runs every test method (a static method whose name starts with "test") of the test classes.
declare(strict_types=1);

namespace __NS__\Tests;

final class AllTests
{
    /** @return list<class-string> */
    private static function classes(): array
    {
        return [
__CLASSES__
        ];
    }

    public static function main(): int
    {
        $passed = 0;
        $failed = 0;
        foreach (self::classes() as $class) {
            $methods = (new \ReflectionClass($class))->getMethods(\ReflectionMethod::IS_STATIC);
            usort($methods, static fn (\ReflectionMethod $a, \ReflectionMethod $b): int => strcmp($a->getName(), $b->getName()));
            foreach ($methods as $m) {
                if (!str_starts_with($m->getName(), 'test') || $m->getNumberOfParameters() !== 0) {
                    continue;
                }
                $name = (new \ReflectionClass($class))->getShortName() . '.' . $m->getName();
                try {
                    $m->setAccessible(true);
                    $m->invoke(null);
                    $passed++;
                    echo "ok   $name\n";
                } catch (\Throwable $e) {
                    $failed++;
                    echo "FAIL $name: " . $e::class . ': ' . $e->getMessage() . "\n";
                }
            }
        }
        echo "$passed passed, $failed failed\n";
        return $failed === 0 && $passed > 0 ? 0 : 1;
    }
}
