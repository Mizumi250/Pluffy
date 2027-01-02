<?php

declare(strict_types=1);

namespace __NS__\Term;

/** What a handler gets. */
final class Ctx
{
    /**
     * @param array<string, Value> $args
     * @param array<string, Value> $flags
     * @param callable(string): ?string $env
     */
    public function __construct(
        /** The command's full name, such as db.migrate. */
        public readonly string $command,
        public readonly Out $out,
        public readonly ErrOut $err,
        public readonly Stdin $stdin,
        private readonly array $args,
        private readonly array $flags,
        private $env,
    ) {
    }

    /** A positional argument by name. One that was not given and has no default is not set. */
    public function arg(string $name): Value { return $this->args[$name] ?? Value::none(); }

    /** An option by name. */
    public function flag(string $name): Value { return $this->flags[$name] ?? Value::none(); }

    /** An environment variable, or an empty string. */
    public function env(string $name): string { return ($this->env)($name) ?? ''; }

    /** Ends the command with an exit code: return $ctx->exit(4). */
    public function exit(int $code): int { return $code; }
}
