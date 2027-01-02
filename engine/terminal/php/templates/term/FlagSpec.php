<?php

declare(strict_types=1);

namespace __NS__\Term;

/** An option. */
final class FlagSpec
{
    public string $shortName = '';
    public bool $required = false;
    public bool $repeatable = false;
    public bool $negate = false;
    /** @var list<string> */
    public array $choices = [];
    public ?string $defaultText = null;
    public string $env = '';
    public string $help = '';

    public function __construct(public readonly string $name, public readonly Ty $ty)
    {
    }

    public function shortName(string $letter): self { $this->shortName = $letter; return $this; }
    public function required(): self { $this->required = true; return $this; }
    public function repeatable(): self { $this->repeatable = true; return $this; }
    /** A switch that is on unless --no-name is given. */
    public function negate(): self { $this->negate = true; return $this; }
    public function choices(string ...$values): self { $this->choices = array_values($values); return $this; }
    public function defaultValue(string $text): self { $this->defaultText = $text; return $this; }
    public function env(string $name): self { $this->env = $name; return $this; }
    public function help(string $text): self { $this->help = $text; return $this; }
}
