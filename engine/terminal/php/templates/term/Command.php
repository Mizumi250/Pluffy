<?php

declare(strict_types=1);

namespace __NS__\Term;

/** One command or subcommand. */
final class Command
{
    /** @var list<string> */
    public array $aliases = [];
    public bool $hidden = false;
    public bool $deprecated = false;
    public string $deprecatedNote = '';
    public string $after = '';
    /** @var list<ArgSpec> */
    public array $args = [];
    /** @var list<FlagSpec> */
    public array $flags = [];
    public string $output = '';
    /** @var list<Command> */
    public array $children = [];
    /** @var callable|null */
    public $handler = null;

    public function __construct(public readonly string $name, public readonly string $path, public readonly string $help)
    {
    }

    public function aliases(string ...$values): self { $this->aliases = array_values($values); return $this; }
    public function hidden(): self { $this->hidden = true; return $this; }
    public function deprecated(string $note): self { $this->deprecated = true; $this->deprecatedNote = $note; return $this; }
    public function after(string $text): self { $this->after = $text; return $this; }
    public function args(ArgSpec ...$specs): self { $this->args = array_values($specs); return $this; }
    public function flags(FlagSpec ...$specs): self { $this->flags = array_values($specs); return $this; }
    public function output(string $kind): self { $this->output = $kind; return $this; }
    public function children(Command ...$commands): self { $this->children = array_values($commands); return $this; }
    /** @param callable(Ctx): int $fn */
    public function handler(callable $fn): self { $this->handler = $fn; return $this; }

    public function find(string $word): ?Command
    {
        foreach ($this->children as $child) {
            if ($child->name === $word || in_array($word, $child->aliases, true)) {
                return $child;
            }
        }
        return null;
    }

    public function flag(string $longName): ?FlagSpec
    {
        foreach ($this->flags as $f) {
            if ($f->name === $longName) {
                return $f;
            }
        }
        return null;
    }

    public function shortFlag(string $letter): ?FlagSpec
    {
        foreach ($this->flags as $f) {
            if ($f->shortName !== '' && $f->shortName === $letter) {
                return $f;
            }
        }
        return null;
    }
}
