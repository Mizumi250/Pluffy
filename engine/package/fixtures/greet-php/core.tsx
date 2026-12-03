/* @arkzen:meta
name: greet-php
version: 1.0.0
description: Greeting helper
auth: false
*/

/* @arkzen:pkg:project
name: greet
kind: library
license: MIT
author: Ana
repository: https://github.com/demo/greet
targets: [packagist]
*/

/* @arkzen:pkg:target:packagist
name: demo/greet
php: "^8.1"
*/

/* @arkzen:pkg:source:php:greeter
*/
<?php

declare(strict_types=1);

namespace Demo\Greet;

final class Greeter
{
    public static function greet(string $name): string
    {
        return "Hello, " . $name;
    }
}
/* @arkzen:pkg:source:php:greeter:end */

/* @arkzen:pkg:test:php:greeter
*/
<?php

declare(strict_types=1);

namespace Demo\Greet\Tests;

use Demo\Greet\Greeter;
use PHPUnit\Framework\TestCase;

final class GreeterTest extends TestCase
{
    public function testGreets(): void
    {
        $this->assertSame("Hello, Ana", Greeter::greet("Ana"));
    }
}
/* @arkzen:pkg:test:php:greeter:end */

/* @arkzen:pkg:exports
entries:
  ".": greeter
*/

/* @arkzen:pkg:verify
import: [Greeter]
*/
