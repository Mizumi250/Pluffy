<?php

declare(strict_types=1);

namespace __NS__\Term;

/** A positional argument. */
final class ArgSpec
{
    public bool $required = false;
    public bool $variadic = false;
    /** @var list<string> */
    public array $choices = [];
    public ?string $defaultText = null;
    public string $help = '';

    public function __construct(public readonly string $name, public readonly Ty $ty)
    {
    }

    public function required(): self { $this->required = true; return $this; }
    public function variadic(): self { $this->variadic = true; return $this; }
    public function choices(string ...$values): self { $this->choices = array_values($values); return $this; }
    public function defaultValue(string $text): self { $this->defaultText = $text; return $this; }
    public function help(string $text): self { $this->help = $text; return $this; }
}
