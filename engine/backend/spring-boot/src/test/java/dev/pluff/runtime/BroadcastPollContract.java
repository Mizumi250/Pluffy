package dev.pluff.runtime;

import jakarta.servlet.http.HttpServletRequest;

import java.lang.reflect.Proxy;
import java.util.List;
import java.util.Map;

public final class BroadcastPollContract {
  private static final String SLUG = "broadcast-poll-contract";
  private static final ModelMeta MESSAGE_META = ModelMeta.of("messages", SLUG,
      List.of("content", "channel_type", "user_id"), List.of(), Map.of(), false, false);
  private static final ModelMeta USER_META = ModelMeta.of("users", SLUG,
      List.of("name", "email"), List.of(), Map.of(), false, false);

  private static final class Message extends Model {
    Message() { super(MESSAGE_META); }
    @Override protected QueryBuilder<Message> newQuery() {
      return QueryBuilder.forModel(MESSAGE_META, Message::new);
    }
  }

  private static final class User extends Model {
    User(long id, String name) {
      super(USER_META);
      set("id", id).set("name", name);
    }
    @Override protected QueryBuilder<User> newQuery() {
      return QueryBuilder.forModel(USER_META, () -> new User(0, ""));
    }
  }

  public static void main(String[] args) {
    testPresenceLeaseExpiryAndScope();
    testPrivateIsolationAndMissingOwnerSchema();
  }

  private static void testPresenceLeaseExpiryAndScope() {
    var first = PresencePollRegistry.renew(SLUG, "11", "client-a", "Ada", 1_000);
    check(first.get("count").equals(1), "initial presence member");
    var second = PresencePollRegistry.renew(SLUG, "12", "client-b", "Lin", 30_999);
    check(second.get("count").equals(2), "presence leases remain live before 30 seconds");
    var expired = PresencePollRegistry.renew(SLUG, "13", "client-c", "Sam", 31_000);
    check(expired.get("count").equals(2), "expired presence lease is removed at 30 seconds");
    check(PresencePollRegistry.renew("another-module", "13", "client-c", "Sam", 31_000)
        .get("count").equals(1), "presence is module-scoped");
  }

  private static void testPrivateIsolationAndMissingOwnerSchema() {
    Conn connection = Database.ensureDatabase(SLUG);
    connection.execute("DROP TABLE IF EXISTS \"messages\"");
    connection.execute("DROP TABLE IF EXISTS \"no_owner_messages\"");
    connection.execute("CREATE TABLE \"messages\" (\"id\" INTEGER PRIMARY KEY, \"content\" TEXT, \"channel_type\" TEXT, \"user_id\" INTEGER)");
    connection.execute("INSERT INTO \"messages\" VALUES (1, 'mine', 'private', 7), (2, 'other', 'private', 8)");
    connection.execute("CREATE TABLE \"no_owner_messages\" (\"id\" INTEGER PRIMARY KEY, \"content\" TEXT, \"channel_type\" TEXT)");
    try {
      Request request = request("?after_id=0", new User(7, "Ada"));
      Response.Result result = SsePoll.poll(request, new Response(),
          QueryBuilder.forModel(MESSAGE_META, Message::new), Map.of("private", "sample.private"), "private");
      List<?> messages = (List<?>) ((Map<?, ?>) result.body).get("messages");
      check(messages.size() == 1, "private polling isolates persisted owners");
      check(((Map<?, ?>) ((Map<?, ?>) messages.get(0)).get("data")).get("content").equals("mine"),
          "private polling returns only the authenticated user's row");

      ModelMeta noOwnerMeta = ModelMeta.of("no_owner_messages", SLUG,
          List.of("content", "channel_type"), List.of(), Map.of(), false, false);
      QueryBuilder<Message> noOwnerQuery = QueryBuilder.forModel(noOwnerMeta, Message::new);
      Response.Result unsupported = SsePoll.poll(request, new Response(), noOwnerQuery,
          Map.of("private", "sample.private"), "private");
      check(unsupported.status == 501, "private polling fails closed without user_id");

      Request missingPresenceId = request("?after_id=0", new User(7, "Ada"));
      Response.Result malformedPresence = SsePoll.poll(missingPresenceId, new Response(),
          QueryBuilder.forModel(MESSAGE_META, Message::new), Map.of("presence", "sample.presence"), "presence");
      check(malformedPresence.status == 400, "presence polling rejects missing presence_id");

      Request presenceRequest = request("?after_id=0&presence_id=web-client", new User(7, "Ada"));
      Response.Result presenceResult = SsePoll.poll(presenceRequest, new Response(),
          QueryBuilder.forModel(MESSAGE_META, Message::new), Map.of("presence", "sample.presence"), "presence");
      Map<?, ?> presence = (Map<?, ?>) ((Map<?, ?>) presenceResult.body).get("presence");
      check(presence.get("count").equals(1), "presence poll returns active member snapshot");
      check(((List<?>) presence.get("ids")).get(0).equals("7"), "presence ids are strings");
      check(((Map<?, ?>) ((Map<?, ?>) presence.get("hash")).get("7")).get("name").equals("Ada"),
          "presence display name comes from authenticated user");
    } finally {
      Database.dropDatabase(SLUG);
    }
  }

  private static Request request(String query, Model user) {
    HttpServletRequest raw = (HttpServletRequest) Proxy.newProxyInstance(
        BroadcastPollContract.class.getClassLoader(), new Class<?>[]{HttpServletRequest.class},
        (proxy, method, args) -> method.getName().equals("getQueryString") ? query : null);
    return new Request(raw, SLUG, Map.of(), Map.of(), Map.of()).setUser(user);
  }

  private static void check(boolean passed, String label) {
    if (!passed) throw new AssertionError(label);
  }
}
