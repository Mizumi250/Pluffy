<?php

declare(strict_types=1);

namespace __NS__\Term;

/** A JSON object that keeps the order its keys were written in: Obj::of('name', 'Ada', 'age', 36). */
final class Obj
{
    /** @param array<string, mixed> $data */
    public function __construct(public array $data = [])
    {
    }

    public static function of(mixed ...$pairs): self
    {
        $out = new self();
        for ($i = 0; $i + 1 < count($pairs); $i += 2) {
            $out->data[(string) $pairs[$i]] = $pairs[$i + 1];
        }
        return $out;
    }

    /** Sets a key and returns the object, so keys can be chained. */
    public function with(string $key, mixed $value): self
    {
        $this->data[$key] = $value;
        return $this;
    }

    public function get(string $key, mixed $default = null): mixed
    {
        return $this->data[$key] ?? $default;
    }
}
