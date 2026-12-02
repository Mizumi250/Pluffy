/* @arkzen:meta
name: greet-all
version: 1.0.0
description: The same helper for seven registries
auth: false
*/

/* @arkzen:pkg:project
name: greet
kind: library
license: MIT
author: Ana
repository: https://github.com/demo/greet
targets: [npm, pypi, crates, go, maven, nuget, packagist]
*/

/* @arkzen:pkg:target:npm
name: "@demo/greet-all"
*/

/* @arkzen:pkg:target:pypi
name: demo-greet-all
requires_python: ">=3.9"
*/

/* @arkzen:pkg:target:crates
name: demo-greet-all
*/

/* @arkzen:pkg:target:go
module_path: github.com/demo/greet-all
*/

/* @arkzen:pkg:target:maven
group_id: com.example
artifact_id: greet-all
*/

/* @arkzen:pkg:target:nuget
name: Demo.GreetAll
*/

/* @arkzen:pkg:target:packagist
name: demo/greet-all
*/

/* @arkzen:pkg:source:ts:greet
entry: true
*/
export function greet(name: string): string {
  return `Hello, ${name}`
}
/* @arkzen:pkg:source:ts:greet:end */

/* @arkzen:pkg:source:py:greet
entry: true
*/
def greet(name: str) -> str:
    return f"Hello, {name}"
/* @arkzen:pkg:source:py:greet:end */

/* @arkzen:pkg:source:rs:greet
entry: true
*/
/// Greets someone.
pub fn greet(name: &str) -> String {
    format!("Hello, {}", name)
}
/* @arkzen:pkg:source:rs:greet:end */

/* @arkzen:pkg:test:rs:greet
*/
use demo_greet_all::greet;

#[test]
fn greets() {
    assert_eq!(greet("Ana"), "Hello, Ana");
}
/* @arkzen:pkg:test:rs:greet:end */

/* @arkzen:pkg:source:go:greet
*/
package greetall

// Greet greets someone.
func Greet(name string) string {
	return "Hello, " + name
}
/* @arkzen:pkg:source:go:greet:end */

/* @arkzen:pkg:test:go:greet
*/
package greetall

import "testing"

func TestGreet(t *testing.T) {
	if Greet("Ana") != "Hello, Ana" {
		t.Fatal("unexpected greeting")
	}
}
/* @arkzen:pkg:test:go:greet:end */

/* @arkzen:pkg:source:java:greeter
*/
package com.example.greet;

public final class Greeter {
    private Greeter() {}

    public static String greet(String name) {
        return "Hello, " + name;
    }
}
/* @arkzen:pkg:source:java:greeter:end */

/* @arkzen:pkg:test:java:greeter
*/
package com.example.greet;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class GreeterTest {
    @Test
    void greets() {
        assertEquals("Hello, Ana", Greeter.greet("Ana"));
    }
}
/* @arkzen:pkg:test:java:greeter:end */

/* @arkzen:pkg:source:cs:greeter
*/
namespace Demo.Greet;

public static class Greeter
{
    public static string Greet(string name) => "Hello, " + name;
}
/* @arkzen:pkg:source:cs:greeter:end */

/* @arkzen:pkg:test:cs:greeter
*/
using Demo.Greet;
using Xunit;

public class GreeterTests
{
    [Fact]
    public void Greets() => Assert.Equal("Hello, Ana", Greeter.Greet("Ana"));
}
/* @arkzen:pkg:test:cs:greeter:end */

/* @arkzen:pkg:source:php:greeter
*/
<?php

declare(strict_types=1);

namespace Demo\GreetAll;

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

namespace Demo\GreetAll\Tests;

use Demo\GreetAll\Greeter;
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
  ".": greet
*/

/* @arkzen:pkg:verify
import:
  default: [greet]
  go: [Greet]
  java: [Greeter]
  cs: [Greeter]
  php: [Greeter]
*/
