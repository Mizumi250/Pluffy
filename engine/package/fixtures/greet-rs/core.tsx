/* @arkzen:meta
name: greet-rs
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
targets: [crates]
*/

/* @arkzen:pkg:target:crates
name: demo-greet
edition: "2021"
*/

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
use demo_greet::greet;

#[test]
fn greets() {
    assert_eq!(greet("Ana"), "Hello, Ana");
}
/* @arkzen:pkg:test:rs:greet:end */

/* @arkzen:pkg:exports
entries:
  ".": greet
*/

/* @arkzen:pkg:verify
import: [greet]
*/
