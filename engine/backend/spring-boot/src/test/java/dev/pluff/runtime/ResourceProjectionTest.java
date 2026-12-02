package dev.pluff.runtime;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class ResourceProjectionTest {
  public static void main(String[] args) {
    Map<String, Object> row = new LinkedHashMap<>();
    row.put("id", 7);
    row.put("name", "Ada");
    row.put("created_at", "2026-01-01T00:00:00Z");
    row.put("deleted_at", null);

    Map<?, ?> projected = (Map<?, ?>) ResourceProjection.item(row);
    assert projected.get("id").equals(7);
    assert projected.get("name").equals("Ada");
    assert !projected.containsKey("deleted_at");

    Map<String, Object> page = new LinkedHashMap<>();
    page.put("current_page", 2);
    page.put("data", new ArrayList<>(List.of(row)));
    page.put("total", 3);
    Map<?, ?> projectedPage = (Map<?, ?>) ResourceProjection.collection(page);
    assert projectedPage.get("current_page").equals(2);
    assert projectedPage.get("total").equals(3);
    assert !((Map<?, ?>) ((List<?>) projectedPage.get("data")).get(0)).containsKey("deleted_at");
  }
}
