# C# check for the generated Unity runtime

`csharp.test.js` generates a Unity project from a fixture Tatemono, then compiles the generated runtime script
against `UnityStubs.cs` (a small stand-in for the parts of the Unity API the runtime uses) together with `Harness.cs`,
and runs the result with Mono. The harness feeds the exact JSON the generator produced to the runtime classes and
checks what they do: the JSON reader, component config getters, event bus, key lists, property setting, NPC
configuration and the NPC logic (walking up to an NPC, talking, closing the dialogue, wandering within a radius).

What it proves: the generated C# is valid, type checks, and the logic behaves as intended with the data the
generator really produces. What it does not prove: behavior inside the real Unity engine (rendering, physics, real
input), because the stub is my reading of the Unity API. When the runtime starts using a new Unity API, add it to
`UnityStubs.cs`.

It needs `mcs` and `mono` (on Ubuntu: `apt install mono-mcs`) and skips itself when they are missing.
