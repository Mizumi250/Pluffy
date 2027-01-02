<?php

// Generated: runs the tests with `php tests/run.php`.
declare(strict_types=1);

set_error_handler(static function (int $no, string $message, string $file, int $line): bool {
    if ((error_reporting() & $no) === 0) {
        return false;
    }
    throw new \ErrorException($message, 0, $no, $file, $line);
});

require dirname(__DIR__) . '/autoload.php';

exit(\__NS__\Tests\AllTests::main());
