package dev.pluff.runtime;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

final class PresencePollRegistry {
  private PresencePollRegistry() {}

  private static final long LEASE_MILLIS = 30_000;
  private static final Map<Key, Lease> leases = new ConcurrentHashMap<>();

  private record Key(String module, String userId, String presenceId) {}
  private record Lease(String name, long updatedAt) {}

  static synchronized Map<String, Object> renew(String module, String userId, String presenceId,
                                                  String name, long now) {
    leases.entrySet().removeIf(entry -> now - entry.getValue().updatedAt() >= LEASE_MILLIS);
    leases.put(new Key(module, userId, presenceId), new Lease(name, now));

    Map<String, String> members = new LinkedHashMap<>();
    leases.entrySet().stream()
        .filter(entry -> entry.getKey().module().equals(module))
        .sorted(Comparator.comparing(entry -> entry.getKey().userId()))
        .forEach(entry -> members.putIfAbsent(entry.getKey().userId(), entry.getValue().name()));
    List<String> ids = new ArrayList<>(members.keySet());
    Map<String, Object> hash = new LinkedHashMap<>();
    members.forEach((id, memberName) -> hash.put(id, Map.of("name", memberName)));
    return Support.mapOf("count", ids.size(), "ids", ids, "hash", hash);
  }

  static Map<String, Object> renew(String module, String userId, String presenceId, String name) {
    return renew(module, userId, presenceId, name, System.currentTimeMillis());
  }
}
