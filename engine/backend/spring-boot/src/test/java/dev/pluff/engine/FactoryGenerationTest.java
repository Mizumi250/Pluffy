package dev.pluff.engine;

import java.util.List;
import java.util.Map;

public final class FactoryGenerationTest {
  public static void main(String[] args) {
    Map<String, Object> payload = Map.of(
        "name", "factory-test",
        "databases", List.of(Map.of(
            "table", "users",
            "columns", Map.of(
                "id", Map.of("type", "integer", "primary", true),
                "name", Map.of("type", "string"),
                "email", Map.of("type", "string"),
                "active", Map.of("type", "boolean"),
                "created_at", Map.of("type", "timestamp")))),
        "apis", List.of(Map.of(
            "model", "User",
            "controller", "UserController",
            "factory", true,
            "endpoints", Map.of())));

    Map<String, String> files = Generate.generate(payload);
    String source = files.get("dev/pluff/generated/factory_test/UserFactory.java");
    assert source != null;
    assert source.contains("class UserFactory");
    assert source.contains("values.put(\"email\", String.format(\"user%d@example.test\", index + 1));");
    assert source.contains("values.put(\"active\", index % 2 == 0);");
    assert !source.contains("values.put(\"id\"");
    assert !source.contains("values.put(\"created_at\"");
    assert source.contains("createMany(int amount");
  }
}
