<?php

declare(strict_types=1);

namespace __NS__\Term;

/** Standard output. */
final class Out
{
    /** @param resource $w */
    public function __construct(private $w, private readonly string $kind, private readonly bool $forceJson)
    {
    }

    /** Prints text and a newline. */
    public function line(string $text): void { $this->write($text . "\n"); }

    /** Prints text as it is. */
    public function write(string $text): void { fwrite($this->w, $text); }

    /** Prints a value as indented JSON. */
    public function json(mixed $value): void { $this->write(Json::pretty($value) . "\n"); }

    /**
     * Prints rows (arrays or Obj) as a table.
     * @param array<int, mixed> $rows
     */
    public function table(array $rows, string ...$columns): void { $this->write(Table::format($rows, ...$columns)); }

    /** Prints a value the way the command declares its output (json, table, lines or text). --json forces JSON. */
    public function data(mixed $value): void
    {
        if ($this->forceJson || $this->kind === 'json') {
            $this->json($value);
            return;
        }
        if (is_array($value) && array_is_list($value)) {
            if ($this->kind === 'table') {
                $this->table($value);
                return;
            }
            if ($this->kind === 'lines') {
                foreach ($value as $item) {
                    $this->line(Table::cell($item));
                }
                return;
            }
        }
        if (is_string($value)) {
            $this->line($value);
            return;
        }
        $this->json($value);
    }
}
