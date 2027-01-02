<?php

declare(strict_types=1);

namespace __NS__\Term;

/** The program's input and output, which tests can replace. env returns null for a variable that is not set. */
final class Streams
{
    /**
     * @param resource $stdin
     * @param resource $stdout
     * @param resource $stderr
     * @param callable(string): ?string $env
     */
    public function __construct(
        public $stdin,
        public $stdout,
        public $stderr,
        public $env,
        public bool $isTty = false,
    ) {
    }
}
