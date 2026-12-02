/* @arkzen:meta
name: greet-go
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
targets: [go]
*/

/* @arkzen:pkg:target:go
module_path: github.com/demo/greet
go_version: "1.21"
*/

/* @arkzen:pkg:source:go:greet
*/
package greet

// Greet greets someone.
func Greet(name string) string {
	return "Hello, " + name
}
/* @arkzen:pkg:source:go:greet:end */

/* @arkzen:pkg:test:go:greet
*/
package greet

import "testing"

func TestGreet(t *testing.T) {
	if Greet("Ana") != "Hello, Ana" {
		t.Fatal("unexpected greeting")
	}
}
/* @arkzen:pkg:test:go:greet:end */

/* @arkzen:pkg:exports
entries:
  ".": greet
*/

/* @arkzen:pkg:verify
import: [Greet]
*/
