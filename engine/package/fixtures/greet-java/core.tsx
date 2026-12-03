/* @arkzen:meta
name: greet-java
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
targets: [maven]
*/

/* @arkzen:pkg:target:maven
group_id: com.example
artifact_id: greet
java_version: 17
*/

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

/* @arkzen:pkg:exports
entries:
  ".": greeter
*/

/* @arkzen:pkg:verify
import: [Greeter]
*/
