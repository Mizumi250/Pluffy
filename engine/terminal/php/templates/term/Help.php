<?php

declare(strict_types=1);

namespace __NS__\Term;

/** The text --help prints. */
final class Help
{
    private function __construct()
    {
    }

    /** @param list<Command> $path */
    private static function usageLine(string $binary, array $path): string
    {
        $cmd = $path[count($path) - 1];
        $parts = [$binary];
        for ($k = 1; $k < count($path); $k++) {
            $parts[] = $path[$k]->name;
        }
        $parts[] = '[OPTIONS]';
        foreach ($cmd->args as $a) {
            $parts[] = Parse::argLabel($a);
        }
        if ($cmd->children !== []) {
            $parts[] = '[COMMAND]';
        }
        return implode(' ', $parts);
    }

    /**
     * @param list<array{0: string, 1: string}> $rows
     * @return list<string>
     */
    private static function columns(array $rows): array
    {
        $width = 0;
        foreach ($rows as [$left]) {
            $width = max($width, Text::width($left));
        }
        $lines = [];
        foreach ($rows as [$left, $right]) {
            $line = '  ' . $left;
            if ($right !== '') {
                $line .= str_repeat(' ', $width + 2 - Text::width($left)) . $right;
            }
            $lines[] = rtrim($line);
        }
        return $lines;
    }

    /** @param list<Command> $path */
    public static function render(App $app, array $path): string
    {
        $cmd = $path[count($path) - 1];
        $isRoot = count($path) === 1;
        $b = '';
        $about = $app->description;
        if (!$isRoot) {
            $about = $cmd->help . ($cmd->deprecated ? ' (deprecated)' : '');
        }
        if ($about !== '') {
            $b .= $about . "\n\n";
        }
        $b .= 'Usage: ' . self::usageLine($app->binary, $path) . "\n";

        $commands = [];
        foreach ($isRoot ? $app->commands : $cmd->children as $child) {
            if ($child->hidden) {
                continue;
            }
            $text = $child->help . ($child->deprecated ? ' (deprecated)' : '');
            if ($child->aliases !== []) {
                $text .= ' [aliases: ' . implode(', ', $child->aliases) . ']';
            }
            $commands[] = [$child->name, $text];
        }
        if ($commands !== []) {
            $b .= "\nCommands:\n" . implode("\n", self::columns($commands)) . "\n";
        }

        if ($cmd->args !== []) {
            $rows = [];
            foreach ($cmd->args as $a) {
                $text = $a->help;
                if ($a->defaultText !== null) {
                    $text = trim($text . ' [default: ' . $a->defaultText . ']');
                }
                if ($a->choices !== []) {
                    $text = trim($text . ' [possible values: ' . implode(', ', $a->choices) . ']');
                }
                $rows[] = [Parse::argLabel($a), $text];
            }
            $b .= "\nArguments:\n" . implode("\n", self::columns($rows)) . "\n";
        }

        $rows = [];
        foreach ($cmd->flags as $f) {
            $left = ($f->shortName === '' ? '    ' : '-' . $f->shortName . ', ') . Parse::flagLabel($f);
            $text = $f->help;
            if ($f->defaultText !== null && $f->ty !== Ty::BOOL) {
                $text = trim($text . ' [default: ' . $f->defaultText . ']');
            }
            if ($f->env !== '') {
                $text = trim($text . ' [env: ' . $f->env . ']');
            }
            if ($f->choices !== []) {
                $text = trim($text . ' [possible values: ' . implode(', ', $f->choices) . ']');
            }
            $rows[] = [$left, $text];
            if ($f->negate) {
                $rows[] = ['    --no-' . $f->name, 'Turn off --' . $f->name];
            }
        }
        if ($cmd->output !== '' && $cmd->flag('json') === null) {
            $rows[] = ['    --json', 'Print machine readable JSON'];
        }
        $rows[] = ['-h, --help', 'Print help'];
        if ($isRoot) {
            $rows[] = ['-V, --version', 'Print the version'];
        }
        $b .= "\nOptions:\n" . implode("\n", self::columns($rows)) . "\n";

        if ($cmd->after !== '') {
            $b .= "\n" . $cmd->after . "\n";
        }
        return $b;
    }
}
