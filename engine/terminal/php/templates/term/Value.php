<?php

declare(strict_types=1);

namespace __NS__\Term;

/** An argument or flag as the program received it. */
final class Value
{
    private const NONE = 0;
    private const STR = 1;
    private const INT = 2;
    private const FLOAT = 3;
    private const BOOL = 4;
    private const LIST = 5;

    private static ?Value $none = null;

    /** @param list<Value> $items */
    private function __construct(
        private readonly int $kind,
        private readonly string $s = '',
        private readonly int $i = 0,
        private readonly float $f = 0.0,
        private readonly bool $b = false,
        private readonly array $items = [],
    ) {
    }

    public static function none(): self { return self::$none ??= new self(self::NONE); }
    public static function ofStr(string $s): self { return new self(self::STR, s: $s); }
    public static function ofInt(int $i): self { return new self(self::INT, i: $i); }
    public static function ofFloat(float $f): self { return new self(self::FLOAT, f: $f); }
    public static function ofBool(bool $b): self { return new self(self::BOOL, b: $b); }
    /** @param list<Value> $items */
    public static function ofList(array $items): self { return new self(self::LIST, items: array_values($items)); }

    /** False when the value was not given and has no default. */
    public function isSet(): bool { return $this->kind !== self::NONE; }

    /** The value as text. A list is joined with commas, and nothing is an empty string. */
    public function str(): string
    {
        return match ($this->kind) {
            self::STR => $this->s,
            self::INT => (string) $this->i,
            self::FLOAT => Json::number($this->f),
            self::BOOL => $this->b ? 'true' : 'false',
            self::LIST => implode(',', array_map(static fn (Value $v): string => $v->str(), $this->items)),
            default => '',
        };
    }

    /** The value as a whole number (0 when it is not one). */
    public function asInt(): int
    {
        return match ($this->kind) {
            self::INT => $this->i,
            self::FLOAT => is_finite($this->f) ? (int) $this->f : 0,
            self::BOOL => $this->b ? 1 : 0,
            self::STR => Parse::parseInt($this->s) ?? 0,
            default => 0,
        };
    }

    /** The value as a number (0 when it is not one). */
    public function asFloat(): float
    {
        return match ($this->kind) {
            self::FLOAT => $this->f,
            self::INT => (float) $this->i,
            self::STR => Parse::parseFloat($this->s) ?? 0.0,
            default => 0.0,
        };
    }

    /** The value as true or false. */
    public function asBool(): bool
    {
        return match ($this->kind) {
            self::BOOL => $this->b,
            self::INT => $this->i !== 0,
            self::STR => Parse::parseBool($this->s) === true,
            self::LIST => count($this->items) > 0,
            default => false,
        };
    }

    /**
     * A list as its items. A single value is a list of one, and nothing is an empty list.
     * @return list<Value>
     */
    public function items(): array
    {
        if ($this->kind === self::NONE) {
            return [];
        }
        return $this->kind === self::LIST ? $this->items : [$this];
    }

    /** @return list<string> */
    public function strs(): array { return array_map(static fn (Value $v): string => $v->str(), $this->items()); }

    /** @return list<int> */
    public function ints(): array { return array_map(static fn (Value $v): int => $v->asInt(), $this->items()); }

    /** @return list<float> */
    public function floats(): array { return array_map(static fn (Value $v): float => $v->asFloat(), $this->items()); }

    public function toJson(): mixed
    {
        return match ($this->kind) {
            self::STR => $this->s,
            self::INT => $this->i,
            self::FLOAT => $this->f,
            self::BOOL => $this->b,
            self::LIST => array_map(static fn (Value $v): mixed => $v->toJson(), $this->items),
            default => null,
        };
    }

    public function __toString(): string { return $this->str(); }
}
