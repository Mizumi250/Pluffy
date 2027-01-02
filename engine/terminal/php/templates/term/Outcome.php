<?php

declare(strict_types=1);

namespace __NS__\Term;

/** What a parse decided. */
final class Outcome
{
    /** @var list<Command> */
    public array $path = [];
    public bool $help = false;
    public bool $version = false;
    public bool $json = false;
    /** @var array<string, Value> */
    public array $args = [];
    /** @var array<string, Value> */
    public array $flags = [];
}
