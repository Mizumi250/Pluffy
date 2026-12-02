package dev.pluff.runtime;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class ResourceProjection {
  private ResourceProjection() {}

  public static Object item(Object value) {
    if (value instanceof Json.Serializable serializable) value = serializable.toJson();
    if (!(value instanceof Map<?, ?> source)) return value;
    Map<String, Object> projected = new LinkedHashMap<>();
    source.forEach((key, field) -> {
      if (!"deleted_at".equals(String.valueOf(key))) projected.put(String.valueOf(key), field);
    });
    return projected;
  }

  public static Object collection(Object value) {
    if (value instanceof Json.Serializable serializable) value = serializable.toJson();
    if (value instanceof List<?> rows) return projectRows(rows);
    if (value instanceof Map<?, ?> source && source.get("data") instanceof List<?> rows) {
      Map<String, Object> projected = new LinkedHashMap<>();
      source.forEach((key, field) -> projected.put(String.valueOf(key), field));
      projected.put("data", projectRows(rows));
      return projected;
    }
    return value;
  }

  private static List<Object> projectRows(List<?> rows) {
    List<Object> projected = new ArrayList<>(rows.size());
    for (Object row : rows) projected.add(item(row));
    return projected;
  }
}
