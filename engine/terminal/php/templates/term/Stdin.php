<?php

declare(strict_types=1);

namespace __NS__\Term;

/** Standard input. */
final class Stdin
{
    /** @param resource|null $in */
    public function __construct(private $in, public readonly bool $isTty = false)
    {
    }

    /** Everything on standard input. */
    public function read(): string
    {
        if ($this->in === null) {
            return '';
        }
        $text = stream_get_contents($this->in);
        return $text === false ? '' : $text;
    }
}
