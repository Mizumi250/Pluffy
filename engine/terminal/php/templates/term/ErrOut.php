<?php

declare(strict_types=1);

namespace __NS__\Term;

/** Standard error. */
final class ErrOut
{
    /** @param resource $w */
    public function __construct(private $w)
    {
    }

    public function line(string $text): void { $this->write($text . "\n"); }

    public function write(string $text): void { fwrite($this->w, $text); }
}
