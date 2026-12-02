/* @arkzen:meta
name: greet-cs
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
targets: [nuget]
*/

/* @arkzen:pkg:target:nuget
name: Demo.Greet
target_framework: net8.0
*/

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

/* @arkzen:pkg:exports
entries:
  ".": greeter
*/

/* @arkzen:pkg:verify
import: [Greeter]
*/
