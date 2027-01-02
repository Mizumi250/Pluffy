<?php

declare(strict_types=1);

namespace __NS__\Term;

/** Reads the command line. */
final class Parse
{
    public const TRY_HELP = "\n\nFor more information, try '--help'.";

    private function __construct()
    {
    }

    public static function parseBool(string $text): ?bool
    {
        return match (strtolower(trim($text))) {
            'true', 'yes', '1', 'on' => true,
            'false', 'no', '0', 'off' => false,
            default => null,
        };
    }

    public static function parseInt(string $text): ?int
    {
        $t = trim($text);
        if (preg_match('/^([+-]?)(\d+)$/', $t, $m) !== 1) {
            return null;
        }
        $digits = ltrim($m[2], '0');
        if ($digits === '') {
            return 0;
        }
        $limit = $m[1] === '-' ? '9223372036854775808' : '9223372036854775807';
        if (strlen($digits) > 19 || (strlen($digits) === 19 && strcmp($digits, $limit) > 0)) {
            return null;
        }
        if ($m[1] === '-' && $digits === '9223372036854775808') {
            return PHP_INT_MIN;
        }
        return (int) ($m[1] === '-' ? '-' . $digits : $digits);
    }

    public static function parseFloat(string $text): ?float
    {
        $t = trim($text);
        if (preg_match('/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/', $t) !== 1) {
            return null;
        }
        $d = (float) $t;
        return is_nan($d) || is_infinite($d) ? null : $d;
    }

    public static function valueName(string $name): string
    {
        return str_replace('-', '_', strtoupper($name));
    }

    public static function flagLabel(FlagSpec $f): string
    {
        return $f->ty === Ty::BOOL ? '--' . $f->name : '--' . $f->name . ' <' . self::valueName($f->name) . '>';
    }

    public static function argLabel(ArgSpec $a): string
    {
        $name = self::valueName($a->name);
        if ($a->variadic && $a->required) {
            return '<' . $name . '>...';
        }
        if ($a->variadic) {
            return '[' . $name . ']...';
        }
        return $a->required ? '<' . $name . '>' : '[' . $name . ']';
    }

    /** Checks one piece of text against a type and a list of choices. */
    public static function convert(Ty $ty, array $choices, string $text, string $label): Value
    {
        if ($choices !== []) {
            if (in_array($text, $choices, true)) {
                return Value::ofStr($text);
            }
            throw new UsageError("invalid value '" . $text . "' for '" . $label . "'\n  [possible values: " . implode(', ', $choices) . ']');
        }
        switch ($ty) {
            case Ty::INT:
                $n = self::parseInt($text);
                if ($n === null) {
                    throw new UsageError("invalid value '" . $text . "' for '" . $label . "': Expected a whole number.");
                }
                return Value::ofInt($n);
            case Ty::FLOAT:
                $d = self::parseFloat($text);
                if ($d === null) {
                    throw new UsageError("invalid value '" . $text . "' for '" . $label . "': Expected a number.");
                }
                return Value::ofFloat($d);
            case Ty::BOOL:
                $b = self::parseBool($text);
                if ($b === null) {
                    throw new UsageError("invalid value '" . $text . "' for '" . $label . "': Expected true or false.");
                }
                return Value::ofBool($b);
            default:
                return Value::ofStr($text);
        }
    }

    /** @return list<string> */
    public static function splitTags(string $text): array
    {
        $out = [];
        foreach (explode(',', $text) as $p) {
            $t = trim($p);
            if ($t !== '') {
                $out[] = $t;
            }
        }
        return $out;
    }

    private static function looksNegativeNumber(string $token): bool
    {
        if (strlen($token) < 2 || $token[0] !== '-') {
            return false;
        }
        $c = $token[1];
        return ($c >= '0' && $c <= '9') || ($c === '.' && strlen($token) > 2 && $token[2] >= '0' && $token[2] <= '9');
    }

    private static function elementType(Ty $ty): Ty
    {
        return $ty === Ty::TAGS ? Ty::STR : $ty;
    }

    /**
     * @param list<string> $argv
     * @param callable(string): ?string $env
     */
    public static function parse(App $app, array $argv, callable $env): Outcome
    {
        $root = new Command($app->binary, '', $app->description);
        $root->children = $app->commands;
        $cur = $root;
        $out = new Outcome();
        $out->path[] = $root;

        $positionals = [];
        $given = [];
        $switches = [];
        $onlyPositional = false;
        $count = count($argv);

        for ($i = 0; $i < $count; $i++) {
            $tok = $argv[$i];
            if ($onlyPositional) {
                $positionals[] = $tok;
                continue;
            }
            if ($tok === '--') {
                $onlyPositional = true;
                continue;
            }
            if ($tok === '-h' || $tok === '--help') {
                $out->help = true;
                return $out;
            }
            if (($tok === '-V' || $tok === '--version') && $cur === $root) {
                $out->version = true;
                return $out;
            }
            if (str_starts_with($tok, '--')) {
                $body = substr($tok, 2);
                $eq = strpos($body, '=');
                $name = $eq === false ? $body : substr($body, 0, $eq);
                $value = $eq === false ? '' : substr($body, $eq + 1);
                $hasValue = $eq !== false;
                $f = $cur->flag($name);
                if ($f !== null) {
                    if ($f->ty === Ty::BOOL) {
                        if ($hasValue) {
                            throw new UsageError("unexpected value '" . $value . "' for '--" . $f->name . "' found; no more were expected");
                        }
                        $given[$f->name][] = 'true';
                        continue;
                    }
                    if (!$hasValue) {
                        if ($i + 1 >= $count) {
                            throw new UsageError("a value is required for '" . self::flagLabel($f) . "' but none was supplied" . self::TRY_HELP);
                        }
                        $value = $argv[++$i];
                    }
                    $given[$f->name][] = $value;
                    continue;
                }
                if (str_starts_with($name, 'no-')) {
                    $n = $cur->flag(substr($name, 3));
                    if ($n !== null && $n->negate) {
                        if ($hasValue) {
                            throw new UsageError("unexpected value '" . $value . "' for '--" . $name . "' found; no more were expected");
                        }
                        $switches[$n->name] = true;
                        unset($given[$n->name]);
                        continue;
                    }
                }
                if ($name === 'json' && $cur->output !== '' && $cur->flag('json') === null) {
                    $out->json = true;
                    continue;
                }
                throw new UsageError("unexpected argument '--" . $name . "' found" . self::TRY_HELP);
            }
            if (strlen($tok) > 1 && $tok[0] === '-' && !self::looksNegativeNumber($tok)) {
                $shorts = substr($tok, 1);
                while ($shorts !== '') {
                    [$s, $shorts] = Text::firstChar($shorts);
                    $f = $cur->shortFlag($s);
                    if ($f === null) {
                        throw new UsageError("unexpected argument '-" . $s . "' found" . self::TRY_HELP);
                    }
                    if ($f->ty === Ty::BOOL) {
                        $given[$f->name][] = 'true';
                        continue;
                    }
                    $value = str_starts_with($shorts, '=') ? substr($shorts, 1) : $shorts;
                    if ($shorts === '') {
                        if ($i + 1 >= $count) {
                            throw new UsageError("a value is required for '" . self::flagLabel($f) . "' but none was supplied" . self::TRY_HELP);
                        }
                        $value = $argv[++$i];
                    }
                    $given[$f->name][] = $value;
                    break;
                }
                continue;
            }
            if ($cur->children !== [] && $positionals === []) {
                $child = $cur->find($tok);
                if ($child === null) {
                    throw new UsageError("unrecognized subcommand '" . $tok . "'" . self::TRY_HELP);
                }
                $cur = $child;
                $out->path[] = $child;
                $positionals = [];
                $given = [];
                $switches = [];
                continue;
            }
            $positionals[] = $tok;
        }

        if ($cur === $root) {
            return $out;
        }

        // positional arguments
        $missing = [];
        $used = 0;
        $total = count($positionals);
        foreach ($cur->args as $a) {
            $label = self::argLabel($a);
            if ($a->variadic) {
                $items = [];
                for (; $used < $total; $used++) {
                    $items[] = self::convert($a->ty, $a->choices, $positionals[$used], $label);
                }
                if ($items === [] && $a->required) {
                    $missing[] = $label;
                }
                $out->args[$a->name] = Value::ofList($items);
                continue;
            }
            if ($used < $total) {
                $out->args[$a->name] = self::convert($a->ty, $a->choices, $positionals[$used++], $label);
            } elseif ($a->defaultText !== null) {
                $out->args[$a->name] = self::convert($a->ty, $a->choices, $a->defaultText, $label);
            } elseif ($a->required) {
                $missing[] = $label;
            }
        }
        if ($used < $total) {
            throw new UsageError("unexpected argument '" . $positionals[$used] . "' found" . self::TRY_HELP);
        }

        // options: typed value, then the environment, then the default
        $missingFlags = [];
        foreach ($cur->flags as $f) {
            $label = self::flagLabel($f);
            $values = $given[$f->name] ?? [];
            $fromEnv = false;
            if ($values === [] && $f->env !== '' && !isset($switches[$f->name])) {
                $v = $env($f->env);
                if ($v !== null && $v !== '') {
                    $values = [$v];
                    $fromEnv = true;
                }
            }
            if ($f->ty === Ty::BOOL) {
                $on = $f->negate && !isset($switches[$f->name]);
                if ($values !== []) {
                    if ($fromEnv) {
                        $b = self::parseBool($values[0]);
                        if ($b === null) {
                            throw new UsageError("invalid value '" . $values[0] . "' for '" . $label . "': Expected true or false.");
                        }
                        $on = $b;
                    } else {
                        $on = true;
                    }
                }
                $out->flags[$f->name] = Value::ofBool($on);
            } elseif ($f->repeatable || $f->ty === Ty::TAGS) {
                $items = [];
                foreach ($values as $raw) {
                    $parts = $f->ty === Ty::TAGS ? self::splitTags($raw) : [$raw];
                    foreach ($parts as $p) {
                        $items[] = self::convert(self::elementType($f->ty), $f->choices, $p, $label);
                    }
                }
                if ($items === [] && $f->defaultText !== null) {
                    foreach (self::splitTags($f->defaultText) as $p) {
                        $items[] = self::convert(self::elementType($f->ty), $f->choices, $p, $label);
                    }
                }
                if ($items === [] && $f->required) {
                    $missingFlags[] = $label;
                }
                $out->flags[$f->name] = Value::ofList($items);
            } else {
                $text = null;
                if ($values !== []) {
                    $text = $values[count($values) - 1];
                } elseif ($f->defaultText !== null) {
                    $text = $f->defaultText;
                }
                if ($text === null) {
                    if ($f->required) {
                        $missingFlags[] = $label;
                    }
                    continue;
                }
                $out->flags[$f->name] = self::convert($f->ty, $f->choices, $text, $label);
            }
        }
        if ($missingFlags !== []) {
            throw new UsageError('required option not specified: ' . implode(', ', $missingFlags) . self::TRY_HELP);
        }
        if ($missing !== []) {
            throw new UsageError('missing required argument: ' . implode(', ', $missing) . self::TRY_HELP);
        }
        return $out;
    }
}
