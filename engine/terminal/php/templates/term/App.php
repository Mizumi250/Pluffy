<?php

declare(strict_types=1);

namespace __NS__\Term;

/** The whole program: its commands, and what runs when none is given. */
final class App
{
    /** @param list<Command> $commands */
    public function __construct(
        public readonly string $binary,
        public readonly string $version,
        public readonly string $description,
        public readonly string $defaultCommand,
        public readonly array $commands,
    ) {
    }

    /**
     * Runs the program with the real input and output and returns its exit code.
     * @param list<string> $argv the arguments without the program name
     */
    public function main(array $argv): int
    {
        // a warning or notice becomes an error the program reports, so it never prints a stack trace by itself
        set_error_handler(static function (int $no, string $message, string $file, int $line): bool {
            if ((error_reporting() & $no) === 0) {
                return false;
            }
            throw new \ErrorException($message, 0, $no, $file, $line);
        });
        $env = static function (string $name): ?string {
            $v = getenv($name);
            return $v === false ? null : $v;
        };
        $streams = new Streams(STDIN, STDOUT, STDERR, $env, function_exists('stream_isatty') && stream_isatty(STDIN));
        return $this->run($argv, $streams);
    }

    /**
     * Runs the program with the given arguments (without the program name) and returns its exit code.
     * @param list<string> $argv
     */
    public function run(array $argv, Streams $s): int
    {
        $out = $s->stdout;
        $err = $s->stderr;
        $argv = array_values($argv);
        if ($argv === [] && $this->defaultCommand !== '') {
            $argv = explode('.', $this->defaultCommand);
        }
        try {
            $res = Parse::parse($this, $argv, $s->env);
        } catch (UsageError $e) {
            fwrite($err, 'error: ' . $e->getMessage() . "\n");
            return 1;
        }
        if ($res->version) {
            fwrite($out, $this->version . "\n");
            return 0;
        }
        if ($res->help) {
            fwrite($out, Help::render($this, $res->path));
            return 0;
        }
        $cmd = $res->path[count($res->path) - 1];
        if ($cmd->handler === null) {
            fwrite($out, Help::render($this, $res->path));
            return 0;
        }
        if ($cmd->deprecated) {
            $note = $cmd->deprecatedNote === '' ? '' : ': ' . $cmd->deprecatedNote;
            fwrite($err, 'warning: the command "' . $cmd->path . '" is deprecated' . $note . "\n");
        }
        $ctx = new Ctx($cmd->path, new Out($out, $cmd->output, $res->json), new ErrOut($err), new Stdin($s->stdin, $s->isTty), $res->args, $res->flags, $s->env);
        try {
            return (int) ($cmd->handler)($ctx);
        } catch (\Throwable $t) {
            if (($s->env)('DEBUG') !== null) {
                throw $t;
            }
            $message = $t->getMessage() !== '' ? $t->getMessage() : $t::class;
            fwrite($err, 'error: ' . $message . "\n");
            return 1;
        }
    }
}
