package dev.pluff.runtime;

import java.util.ArrayList;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

/**
 * Lynx realtime polling and SSE streaming for public, private, and presence broadcast channels.
 *
 * <p>Public polling keeps the Lynx channel filter; private rows are scoped to their persisted owner.
 */
public final class SsePoll {
  private SsePoll() {}

  public static <M extends Model> Response.Result poll(Request request, Response response, QueryBuilder<M> query,
                                              Map<String, String> events, String channelType) {
    if (!List.of("public", "private", "presence").contains(channelType)) {
      return response.json(Map.of("message", "Not Found"), 404);
    }
    Model user = "public".equals(channelType) ? null : request.authUser();
    if (!"public".equals(channelType) && user == null) {
      return response.json(Map.of("message", "Unauthenticated."), 401);
    }
    if ("presence".equals(channelType) && !validPresenceId(request.query("presence_id"))) {
      return response.json(Map.of("message", "A valid presence_id is required."), 400);
    }

    Conn conn = Database.connection(query.meta().connectionName);
    if ("private".equals(channelType) && !conn.hasColumn(query.meta().table, "user_id")) {
      return response.json(Map.of("message", "Private broadcast polling requires a user_id column."), 501);
    }

    long afterId = afterId(request.query("after_id"));
    if ("public".equals(channelType)) {
      query.where(group -> group.where("channel_type", "public").orWhere("channel_type", (Object) null));
    } else {
      query.where("channel_type", channelType);
      if ("private".equals(channelType)) query.where("user_id", user.id());
    }
    List<M> rows = query.where("id", ">", afterId).orderBy("id").limit(50).get();

    List<Object> messages = new ArrayList<>();
    long lastId = afterId;
    for (M row : rows) {
      Map<String, Object> message = new LinkedHashMap<>();
      message.put("event", events.get(channelType));
      message.put("data", row.toJson());
      messages.add(message);
      Long id = row.longVal("id");
      if (id != null) lastId = id;
    }
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("messages", messages);
    body.put("last_id", lastId);
    if ("presence".equals(channelType)) {
      String name = user.str("name");
      if (name == null || name.isBlank()) name = user.str("email");
      if (name == null || name.isBlank()) name = String.valueOf(user.id());
      body.put("presence", PresencePollRegistry.renew(request.slug(), String.valueOf(user.id()),
          String.valueOf(request.query("presence_id")), name));
    }
    return response.json(body);
  }

  public static <M extends Model> Object stream(Request request, Response response,
                                                Supplier<QueryBuilder<M>> queryFactory,
                                                Map<String, String> events, String channelType) {
    if (!List.of("public", "private", "presence").contains(channelType)) {
      return response.json(Map.of("message", "Not Found"), 404);
    }
    Model user = "public".equals(channelType) ? null : request.authUser();
    if (!"public".equals(channelType) && user == null) {
      return response.json(Map.of("message", "Unauthenticated."), 401);
    }

    QueryBuilder<M> initialQuery = queryFactory.get();
    ModelMeta meta = initialQuery.meta();
    Conn conn = Database.connection(meta.connectionName);
    if ("private".equals(channelType) && !conn.hasColumn(meta.table, "user_id")) {
      return response.json(Map.of("message", "Private broadcast polling requires a user_id column."), 501);
    }

    long initialCursor = initialCursor(request.header("Last-Event-ID"), request.query("after_id"));
    Model authenticatedUser = user;
    StreamingResponseBody body = output -> {
      long cursor = initialCursor;
      long startedAt = System.nanoTime();
      output.write(": connected\n\n".getBytes(StandardCharsets.UTF_8));
      output.flush();
      while (!Thread.currentThread().isInterrupted()
          && System.nanoTime() - startedAt < 55_000_000_000L) {
        QueryBuilder<M> query = queryFactory.get().where("id", ">", cursor);
        if ("public".equals(channelType)) {
          query.where(group -> group.where("channel_type", "public")
              .orWhere("channel_type", (Object) null));
        } else {
          query.where("channel_type", channelType);
          if ("private".equals(channelType)) query.where("user_id", authenticatedUser.id());
        }
        List<M> rows = query.orderBy("id").limit(50).get();
        if (rows.isEmpty()) {
          output.write(": heartbeat\n\n".getBytes(StandardCharsets.UTF_8));
        } else {
          for (M row : rows) {
            Long id = row.longVal("id");
            if (id == null || id <= cursor) continue;
            Map<String, Object> message = new LinkedHashMap<>();
            message.put("event", events.get(channelType));
            message.put("data", row.toJson());
            String frame = frame(id, message);
            output.write(frame.getBytes(StandardCharsets.UTF_8));
            output.flush();
            cursor = id;
          }
        }
        output.flush();
        if (System.nanoTime() - startedAt < 55_000_000_000L) {
          try {
            Thread.sleep(1_000);
          } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return;
          }
        }
      }
    };
    Response.Result result = response.stream(body, "text/event-stream");
    result.headers.put("Cache-Control", "no-cache");
    result.headers.put("Connection", "keep-alive");
    result.headers.put("X-Accel-Buffering", "no");
    return result;
  }

  private static boolean validPresenceId(Object value) {
    if (!(value instanceof String id) || id.isBlank() || !id.equals(id.trim()) || id.length() > 255) return false;
    return id.chars().noneMatch(Character::isISOControl);
  }

  static long initialCursor(String lastEventId, Object afterId) {
    return afterId(lastEventId == null || lastEventId.isBlank() ? afterId : lastEventId);
  }

  static String frame(long id, Map<String, Object> message) {
    return "id: " + id + "\nevent: message\ndata: " + Json.stringify(message) + "\n\n";
  }

  /** PHP (int) cast semantics: junk or negative becomes 0. */
  private static long afterId(Object raw) {
    if (raw == null) return 0;
    try {
      return Math.max(Long.parseLong(String.valueOf(raw).trim()), 0);
    } catch (NumberFormatException e) {
      return 0;
    }
  }
}
