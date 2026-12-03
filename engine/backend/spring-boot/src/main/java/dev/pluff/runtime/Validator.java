package dev.pluff.runtime;

import java.net.URI;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.format.ResolverStyle;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.regex.PatternSyntaxException;

/** Laravel-style validation: 'required|string|max:255', arrays, wildcards, unique/exists. Same messages as Laravel. */
public final class Validator {
  private Validator() {}

  private static final Object MISSING = new Object();
  private static final Map<String, String> MSG = new HashMap<>();

  static {
    MSG.put("required", "The :attribute field is required.");
    MSG.put("string", "The :attribute field must be a string.");
    MSG.put("integer", "The :attribute field must be an integer.");
    MSG.put("numeric", "The :attribute field must be a number.");
    MSG.put("boolean", "The :attribute field must be true or false.");
    MSG.put("email", "The :attribute field must be a valid email address.");
    MSG.put("url", "The :attribute field must be a valid URL.");
    MSG.put("array", "The :attribute field must be an array.");
    MSG.put("date", "The :attribute field must be a valid date.");
    MSG.put("date_format", "The :attribute field must match the format :format.");
    MSG.put("after", "The :attribute field must be a date after :date.");
    MSG.put("after_or_equal", "The :attribute field must be a date after or equal to :date.");
    MSG.put("before", "The :attribute field must be a date before :date.");
    MSG.put("before_or_equal", "The :attribute field must be a date before or equal to :date.");
    MSG.put("json", "The :attribute field must be a valid JSON string.");
    MSG.put("uuid", "The :attribute field must be a valid UUID.");
    MSG.put("alpha", "The :attribute field must only contain letters.");
    MSG.put("alpha_num", "The :attribute field must only contain letters and numbers.");
    MSG.put("alpha_dash", "The :attribute field must only contain letters, numbers, dashes, and underscores.");
    MSG.put("in", "The selected :attribute is invalid.");
    MSG.put("not_in", "The selected :attribute is invalid.");
    MSG.put("exists", "The selected :attribute is invalid.");
    MSG.put("unique", "The :attribute has already been taken.");
    MSG.put("regex", "The :attribute field format is invalid.");
    MSG.put("confirmed", "The :attribute field confirmation does not match.");
    MSG.put("same", "The :attribute field and :other must match.");
    MSG.put("different", "The :attribute field and :other must be different.");
    MSG.put("accepted", "The :attribute field must be accepted.");
    MSG.put("filled", "The :attribute field must have a value.");
    MSG.put("present", "The :attribute field must be present.");
    MSG.put("prohibited", "The :attribute field is prohibited.");
    MSG.put("declined", "The :attribute field must be declined.");
    MSG.put("ipv4", "The :attribute field must be a valid IPv4 address.");
    MSG.put("ipv6", "The :attribute field must be a valid IPv6 address.");
    MSG.put("distinct", "The :attribute field has a duplicate value.");
    MSG.put("lowercase", "The :attribute field must be lowercase.");
    MSG.put("uppercase", "The :attribute field must be uppercase.");
    MSG.put("starts_with", "The :attribute field must start with one of the following: :values.");
    MSG.put("ends_with", "The :attribute field must end with one of the following: :values.");
    MSG.put("doesnt_start_with", "The :attribute field must not start with one of the following: :values.");
    MSG.put("doesnt_end_with", "The :attribute field must not end with one of the following: :values.");
    MSG.put("not_regex", "The :attribute field format is invalid.");
    MSG.put("decimal", "The :attribute field must have the specified number of decimal places.");
    MSG.put("digits", "The :attribute field must be :digits digits.");
    MSG.put("digits_between", "The :attribute field must be between :min and :max digits.");
    MSG.put("ip", "The :attribute field must be a valid IP address.");
    MSG.put("file", "The :attribute field must be a file.");
    MSG.put("image", "The :attribute field must be an image.");
    MSG.put("mimes", "The :attribute field must be a file of type: :values.");
  }

  private static final Pattern UUID = Pattern.compile("^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", Pattern.CASE_INSENSITIVE);
  private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
  private static final Pattern IP = Pattern.compile("^(\\d{1,3}\\.){3}\\d{1,3}$|^[0-9a-f:]+$", Pattern.CASE_INSENSITIVE);

  /** 4 or 6 for a valid IP literal, 0 otherwise (no DNS lookups). */
  private static int ipVersion(String text) {
    if (text.matches("(\\d{1,3}\\.){3}\\d{1,3}")) {
      for (String part : text.split("\\.")) if (Integer.parseInt(part) > 255) return 0;
      return 4;
    }
    if (text.contains(":") && text.matches("[0-9a-fA-F:.]+")) {
      try { return java.net.InetAddress.getByName(text) instanceof java.net.Inet6Address ? 6 : 0; } catch (Exception e) { return 0; }
    }
    return 0;
  }

  private static final class Ctx {
    Map<String, Object> data;
    Conn db;
    String slug;
  }

  private static String attr(String k) { return k.replace(".*", "").replace("_", " ").replace(".", " "); }

  private static boolean isEmpty(Object v) {
    return v == MISSING || v == null || (v instanceof String && ((String) v).trim().isEmpty()) || (v instanceof List && ((List<?>) v).isEmpty());
  }

  @SuppressWarnings("unchecked")
  private static Object getPath(Object o, String p) {
    Object cur = o;
    for (String k : p.split("\\.")) {
      if (cur == MISSING || cur == null) return MISSING;
      if (cur instanceof Map) {
        Map<String, Object> m = (Map<String, Object>) cur;
        if (!m.containsKey(k)) return MISSING;
        cur = m.get(k);
      } else if (cur instanceof List) {
        try {
          int i = Integer.parseInt(k);
          List<Object> l = (List<Object>) cur;
          if (i < 0 || i >= l.size()) return MISSING;
          cur = l.get(i);
        } catch (NumberFormatException e) {
          return MISSING;
        }
      } else return MISSING;
    }
    return cur;
  }

  private static Map<String, Object> expand(Map<String, ?> rules, Object data) {
    Map<String, Object> out = new LinkedHashMap<>();
    for (Map.Entry<String, ?> e : rules.entrySet()) {
      if (!e.getKey().contains("*")) { out.put(e.getKey(), e.getValue()); continue; }
      walk(out, "", new ArrayList<>(Arrays.asList(e.getKey().split("\\."))), data, e.getValue());
    }
    return out;
  }

  @SuppressWarnings("unchecked")
  private static void walk(Map<String, Object> out, String prefix, List<String> rest, Object cur, Object rule) {
    if (rest.isEmpty()) { out.put(prefix, rule); return; }
    String head = rest.get(0);
    List<String> tail = rest.subList(1, rest.size());
    if (head.equals("*")) {
      if (cur instanceof List) {
        List<Object> l = (List<Object>) cur;
        for (int i = 0; i < l.size(); i++) walk(out, prefix.isEmpty() ? String.valueOf(i) : prefix + "." + i, new ArrayList<>(tail), l.get(i), rule);
      }
    } else {
      Object nxt = cur instanceof Map ? ((Map<String, Object>) cur).get(head) : null;
      walk(out, prefix.isEmpty() ? head : prefix + "." + head, new ArrayList<>(tail), nxt, rule);
    }
  }

  private static boolean isNumberLike(Object v) {
    if (v == null || v instanceof Boolean) return false;
    if (v instanceof Number) return true;
    String s = String.valueOf(v).trim();
    if (s.isEmpty()) return false;
    try { Double.parseDouble(s); return true; } catch (NumberFormatException e) { return false; }
  }

  private static double toNum(Object v) {
    if (v instanceof Number) return ((Number) v).doubleValue();
    try { return Double.parseDouble(String.valueOf(v).trim()); } catch (NumberFormatException e) { return Double.NaN; }
  }

  @SuppressWarnings("unchecked")
  private static double sizeOf(Object v, boolean numeric) {
    if (v instanceof Number) return ((Number) v).doubleValue();
    if (numeric && isNumberLike(v)) return toNum(v);
    if (v instanceof List) return ((List<?>) v).size();
    if (v instanceof Map && ((Map<String, Object>) v).containsKey("size")) return Math.round(toNum(((Map<String, Object>) v).get("size")) / 1024);
    return Support.jsStr(v).length();
  }

  @SuppressWarnings("unchecked")
  private static String sizeMsg(String rule, Object v, boolean numeric, String key, String[] p) {
    String kind;
    if (v instanceof List) kind = "array";
    else if (v instanceof Number || numeric) kind = "numeric";
    else if (v instanceof Map && ((Map<String, Object>) v).containsKey("size")) kind = "file";
    else kind = "string";
    String unit = kind.equals("numeric") ? "" : kind.equals("string") ? " characters" : kind.equals("array") ? " items" : " kilobytes";
    String a = attr(key);
    switch (rule) {
      case "min": return "The " + a + " field must be at least " + p[0] + unit + ".";
      case "max": return "The " + a + " field must not be greater than " + p[0] + unit + ".";
      case "size": return "The " + a + " field must be " + p[0] + unit + ".";
      case "between": return "The " + a + " field must be between " + p[0] + " and " + p[1] + unit + ".";
      default: return "";
    }
  }

  private static boolean parsesAsDate(String s) {
    String t = s.trim();
    try { LocalDate.parse(t); return true; } catch (RuntimeException ignored) { /* try next */ }
    try { LocalDateTime.parse(t.replace(' ', 'T')); return true; } catch (RuntimeException ignored) { /* try next */ }
    try { OffsetDateTime.parse(t.replace(' ', 'T')); return true; } catch (RuntimeException ignored) { /* try next */ }
    for (String f : new String[] {"yyyy/MM/dd", "MM/dd/yyyy", "dd-MM-yyyy", "MMM d, yyyy", "MMMM d, yyyy"}) {
      try { LocalDate.parse(t, DateTimeFormatter.ofPattern(f, Locale.ENGLISH)); return true; } catch (RuntimeException ignored) { /* try next */ }
    }
    return false;
  }

  private static DateTimeFormatter phpDateFormatter(String format) {
    Map<Character, String> tokens = Map.of(
        'Y', "uuuu", 'y', "uu", 'm', "MM", 'n', "M",
        'd', "dd", 'j', "d", 'H', "HH", 'G', "H", 'i', "mm", 's', "ss");
    StringBuilder pattern = new StringBuilder();
    for (int index = 0; index < format.length(); index++) {
      char current = format.charAt(index);
      if (current == '\\') {
        if (++index >= format.length()) return null;
        pattern.append('\'').append(format.charAt(index)).append('\'');
      } else if (tokens.containsKey(current)) {
        pattern.append(tokens.get(current));
      } else if (Character.isLetter(current)) {
        pattern.append('\'').append(current).append('\'');
      } else {
        pattern.append(current);
      }
    }
    try {
      return DateTimeFormatter.ofPattern(pattern.toString(), Locale.ROOT).withResolverStyle(ResolverStyle.STRICT);
    } catch (IllegalArgumentException error) {
      return null;
    }
  }

  private static boolean matchesDateFormat(String value, String format) {
    StringBuilder regex = new StringBuilder("^");
    for (int index = 0; index < format.length(); index++) {
      char current = format.charAt(index);
      if (current == '\\') {
        if (++index >= format.length()) return false;
        regex.append(Pattern.quote(String.valueOf(format.charAt(index))));
      } else {
        String token = current == 'Y' ? "\\d{4}"
            : current == 'y' || current == 'm' || current == 'd' || current == 'H' || current == 'i' || current == 's'
                ? "\\d{2}"
                : current == 'n' || current == 'j' ? "[1-9]\\d?"
                : current == 'G' ? "(?:[0-9]|1\\d|2[0-3])"
                : null;
        regex.append(token == null ? Pattern.quote(String.valueOf(current)) : token);
      }
    }
    if (!Pattern.compile(regex.append('$').toString()).matcher(value).matches()) return false;
    DateTimeFormatter formatter = phpDateFormatter(format);
    if (formatter == null) return false;
    try {
      LocalDateTime.parse(value, formatter);
      return true;
    } catch (RuntimeException ignored) {
      try {
        LocalDate.parse(value, formatter);
        return true;
      } catch (RuntimeException ignoredDate) {
        return false;
      }
    }
  }

  private static Instant comparableDate(Object value) {
    String text = Support.jsStr(value).trim();
    try { return OffsetDateTime.parse(text.replace(' ', 'T')).toInstant(); } catch (RuntimeException ignored) { /* try next */ }
    try { return LocalDateTime.parse(text.replace(' ', 'T')).toInstant(ZoneOffset.UTC); } catch (RuntimeException ignored) { /* try next */ }
    try { return LocalDate.parse(text).atStartOfDay().toInstant(ZoneOffset.UTC); } catch (RuntimeException ignored) { /* try next */ }
    for (String format : new String[] {"yyyy/MM/dd", "MM/dd/yyyy", "dd-MM-yyyy", "MMM d, yyyy", "MMMM d, yyyy"}) {
      try {
        return LocalDate.parse(text, DateTimeFormatter.ofPattern(format, Locale.ENGLISH))
            .atStartOfDay().toInstant(ZoneOffset.UTC);
      } catch (RuntimeException ignored) { /* try next */ }
    }
    return null;
  }

  private static String fail(String rule, String key) {
    return MSG.getOrDefault(rule, "The :attribute field is invalid.").replace(":attribute", attr(key));
  }

  @SuppressWarnings("unchecked")
  private static String check(String rule, String[] p, Object v, String key, Ctx ctx, boolean numeric) {
    String sv = Support.jsStr(v);
    switch (rule) {
      case "string": return v instanceof String ? null : fail(rule, key);
      case "integer": {
        if (v instanceof Boolean) return fail(rule, key);
        boolean ok = v instanceof Number ? ((Number) v).doubleValue() == Math.rint(((Number) v).doubleValue()) : sv.matches("-?\\d+");
        return ok ? null : fail(rule, key);
      }
      case "numeric": return isNumberLike(v) ? null : fail(rule, key);
      case "boolean": {
        boolean ok = v instanceof Boolean
            || (v instanceof Number && (((Number) v).doubleValue() == 0 || ((Number) v).doubleValue() == 1))
            || (v instanceof String && Arrays.asList("1", "0", "true", "false").contains(v));
        return ok ? null : fail(rule, key);
      }
      case "accepted": {
        boolean ok = Boolean.TRUE.equals(v) || (v instanceof Number && ((Number) v).doubleValue() == 1)
            || (v instanceof String && Arrays.asList("yes", "on", "1", "true").contains(v));
        return ok ? null : fail(rule, key);
      }
      case "email": return EMAIL.matcher(sv).matches() ? null : fail(rule, key);
      case "url": {
        try {
          URI u = new URI(sv);
          return u.getScheme() != null && (u.getHost() != null || (u.getPath() != null && !u.getPath().isEmpty()) || u.getSchemeSpecificPart() != null) ? null : fail(rule, key);
        } catch (Exception e) {
          return fail(rule, key);
        }
      }
      case "array": return v instanceof List || v instanceof Map ? null : fail(rule, key);
      case "date": return parsesAsDate(sv) ? null : fail(rule, key);
      case "date_format":
        return p.length == 1 && matchesDateFormat(sv, p[0])
            ? null
            : fail(rule, key).replace(":format", p.length == 0 ? "" : p[0]);
      case "after": case "after_or_equal": case "before": case "before_or_equal": {
        String parameter = p.length == 0 ? "" : p[0];
        Object referenceValue = p.length > 0 ? getPath(ctx.data, parameter) : MISSING;
        Instant current = comparableDate(v);
        Instant reference = comparableDate(referenceValue == MISSING ? parameter : referenceValue);
        boolean ok = current != null && reference != null
            && (rule.equals("after") ? current.isAfter(reference)
                : rule.equals("after_or_equal") ? !current.isBefore(reference)
                : rule.equals("before") ? current.isBefore(reference)
                : !current.isAfter(reference));
        return ok ? null : fail(rule, key).replace(":date", parameter);
      }
      case "json": {
        try { Json.parse(sv); return null; } catch (Json.ParseException e) { return fail(rule, key); }
      }
      case "uuid": return UUID.matcher(sv).matches() ? null : fail(rule, key);
      case "alpha": return sv.matches("[A-Za-z]+") ? null : fail(rule, key);
      case "alpha_num": return sv.matches("[A-Za-z0-9]+") ? null : fail(rule, key);
      case "alpha_dash": return sv.matches("[A-Za-z0-9_-]+") ? null : fail(rule, key);
      case "ip": case "ipv4": case "ipv6": {
        int version = ipVersion(sv);
        return version != 0 && (rule.equals("ip") || (rule.equals("ipv4") && version == 4) || (rule.equals("ipv6") && version == 6)) ? null : fail(rule, key);
      }
      case "declined": {
        boolean ok = Boolean.FALSE.equals(v) || (v instanceof Number && ((Number) v).doubleValue() == 0)
            || (v instanceof String && Arrays.asList("no", "off", "0", "false").contains(v));
        return ok ? null : fail(rule, key);
      }
      case "lowercase": return sv.equals(sv.toLowerCase(Locale.ROOT)) ? null : fail(rule, key);
      case "uppercase": return sv.equals(sv.toUpperCase(Locale.ROOT)) ? null : fail(rule, key);
      case "starts_with": case "ends_with": case "doesnt_start_with": case "doesnt_end_with": {
        boolean starts = rule.equals("starts_with") || rule.equals("doesnt_start_with");
        boolean hit = false;
        for (String x : p) if (starts ? sv.startsWith(x) : sv.endsWith(x)) hit = true;
        boolean ok = rule.startsWith("doesnt") ? !hit : hit;
        return ok ? null : fail(rule, key).replace(":values", String.join(", ", p));
      }
      case "decimal": {
        if (!isNumberLike(v)) return fail(rule, key);
        int dot = sv.indexOf('.');
        int places = dot < 0 ? 0 : sv.length() - dot - 1;
        int low = p.length > 0 && !p[0].isEmpty() ? Support.toInt(p[0], 0) : 0;
        return places >= low && (p.length < 2 || places <= Support.toInt(p[1], 0)) ? null : fail(rule, key);
      }
      case "not_regex": {
        Matcher m = Pattern.compile("^/(.*)/([a-z]*)$", Pattern.DOTALL).matcher(String.join(",", p));
        if (!m.matches()) return fail(rule, key);
        int flags = (m.group(2).contains("i") ? Pattern.CASE_INSENSITIVE : 0) | (m.group(2).contains("m") ? Pattern.MULTILINE : 0) | (m.group(2).contains("s") ? Pattern.DOTALL : 0);
        try { return Pattern.compile(m.group(1), flags).matcher(sv).find() ? fail(rule, key) : null; } catch (PatternSyntaxException e) { return fail(rule, key); }
      }
      case "distinct": {
        String[] parts = key.split("\\.");
        int index = -1;
        for (int i = 0; i < parts.length; i++) if (parts[i].matches("\\d+")) index = i;
        if (index == -1) return null;
        Object siblings = getPath(ctx.data, String.join(".", Arrays.copyOfRange(parts, 0, index)));
        if (!(siblings instanceof List)) return null;
        String rest = String.join(".", Arrays.copyOfRange(parts, index + 1, parts.length));
        boolean ignoreCase = p.length > 0 && p[0].equals("ignore_case");
        String current = ignoreCase ? sv.toLowerCase(Locale.ROOT) : sv;
        int same = 0;
        for (Object item : (List<?>) siblings) {
          Object candidate = rest.isEmpty() ? item : getPath(item, rest);
          String text = Support.jsStr(candidate);
          if ((ignoreCase ? text.toLowerCase(Locale.ROOT) : text).equals(current)) same++;
        }
        return same > 1 ? fail(rule, key) : null;
      }
      case "digits": return sv.matches("\\d{" + Support.toInt(p[0], 0) + "}") ? null : fail(rule, key).replace(":digits", p[0]);
      case "digits_between": {
        int minimum = p.length > 0 ? Support.toInt(p[0], -1) : -1;
        int maximum = p.length > 1 ? Support.toInt(p[1], -1) : -1;
        boolean validBounds = minimum >= 0 && maximum >= minimum;
        boolean ok = validBounds && sv.matches("[0-9]+") && sv.length() >= minimum && sv.length() <= maximum;
        return ok ? null : fail(rule, key)
            .replace(":min", p.length > 0 ? p[0] : "")
            .replace(":max", p.length > 1 ? p[1] : "");
      }
      case "min": return sizeOf(v, numeric) >= toNum(p[0]) ? null : sizeMsg("min", v, numeric, key, p);
      case "max": return sizeOf(v, numeric) <= toNum(p[0]) ? null : sizeMsg("max", v, numeric, key, p);
      case "size": return sizeOf(v, numeric) == toNum(p[0]) ? null : sizeMsg("size", v, numeric, key, p);
      case "between": {
        double n = sizeOf(v, numeric);
        return n >= toNum(p[0]) && n <= toNum(p[1]) ? null : sizeMsg("between", v, numeric, key, p);
      }
      case "gt": case "gte": case "lt": case "lte": {
        double other = isNumberLike(p[0]) ? toNum(p[0]) : toNum(getPath(ctx.data, p[0]));
        double n = toNum(v);
        boolean ok = rule.equals("gt") ? n > other : rule.equals("gte") ? n >= other : rule.equals("lt") ? n < other : n <= other;
        String word = rule.equals("gt") ? "greater than" : rule.equals("gte") ? "greater than or equal to" : rule.equals("lt") ? "less than" : "less than or equal to";
        return ok ? null : "The " + attr(key) + " field must be " + word + " " + p[0] + ".";
      }
      case "in": return Arrays.asList(p).contains(sv) ? null : fail(rule, key);
      case "not_in": return !Arrays.asList(p).contains(sv) ? null : fail(rule, key);
      case "regex": {
        Matcher m = Pattern.compile("^/(.*)/([a-z]*)$", Pattern.DOTALL).matcher(String.join(",", p));
        if (!m.matches()) return fail(rule, key);
        int flags = (m.group(2).contains("i") ? Pattern.CASE_INSENSITIVE : 0) | (m.group(2).contains("m") ? Pattern.MULTILINE : 0) | (m.group(2).contains("s") ? Pattern.DOTALL : 0);
        try { return Pattern.compile(m.group(1), flags).matcher(sv).find() ? null : fail(rule, key); } catch (PatternSyntaxException e) { return fail(rule, key); }
      }
      case "confirmed": {
        Object other = ctx.data.get(key + "_confirmation");
        return java.util.Objects.equals(Support.jsStr(v), Support.jsStr(other)) && other != null ? null : fail(rule, key);
      }
      case "same": {
        Object other = getPath(ctx.data, p[0]);
        return other != MISSING && java.util.Objects.equals(v, other) ? null : fail(rule, key).replace(":other", p[0]);
      }
      case "different": {
        Object other = getPath(ctx.data, p[0]);
        return !java.util.Objects.equals(v, other) ? null : fail(rule, key).replace(":other", p[0]);
      }
      case "file": return v instanceof Map && ((Map<String, Object>) v).containsKey("size") ? null : fail(rule, key);
      case "image": return v instanceof Map && String.valueOf(((Map<String, Object>) v).get("mimetype")).startsWith("image/") ? null : fail(rule, key);
      case "mimes": case "mimetypes": {
        if (!(v instanceof Map)) return fail("mimes", key).replace(":values", String.join(", ", p));
        Map<String, Object> f = (Map<String, Object>) v;
        String name = String.valueOf(f.getOrDefault("originalname", ""));
        String ext = name.contains(".") ? name.substring(name.lastIndexOf('.') + 1).toLowerCase() : "";
        return Arrays.asList(p).contains(ext) || Arrays.asList(p).contains(String.valueOf(f.get("mimetype"))) ? null : fail("mimes", key).replace(":values", String.join(", ", p));
      }
      case "unique": {
        if (ctx.db == null) return null;
        String col = p.length > 1 && !p[1].isEmpty() ? p[1] : key.substring(key.lastIndexOf('.') + 1);
        String ignore = p.length > 2 ? p[2] : null;
        String idCol = p.length > 3 ? p[3] : "id";
        QueryBuilder<Map<String, Object>> q = ctx.db.table(resolveTable(ctx, p[0])).where(col, v);
        if (ignore != null && !ignore.equals("NULL")) q.where(idCol, "!=", ignore);
        return q.first() != null ? fail(rule, key) : null;
      }
      case "exists": {
        if (ctx.db == null) return null;
        String col = p.length > 1 && !p[1].isEmpty() ? p[1] : key.substring(key.lastIndexOf('.') + 1);
        return ctx.db.table(resolveTable(ctx, p[0])).where(col, v).first() != null ? null : fail(rule, key);
      }
      default: return null;
    }
  }

  private static String resolveTable(Ctx ctx, String table) {
    String t = table.contains("\\") ? table.substring(table.lastIndexOf('\\') + 1).toLowerCase() + "s" : table;
    if (ctx.db.hasTable(t)) return t;
    return ctx.slug != null ? Support.slugToConn(ctx.slug) + "_" + t : t;
  }

  @SuppressWarnings("unchecked")
  private static void setPath(Map<String, Object> root, String key, Object v) {
    String[] parts = key.split("\\.");
    Object cur = root;
    for (int i = 0; i < parts.length; i++) {
      boolean last = i == parts.length - 1;
      boolean nextIsIdx = !last && parts[i + 1].matches("\\d+");
      if (cur instanceof List) {
        List<Object> l = (List<Object>) cur;
        int idx = Integer.parseInt(parts[i]);
        while (l.size() <= idx) l.add(null);
        if (last) l.set(idx, v);
        else {
          if (l.get(idx) == null) l.set(idx, nextIsIdx ? new ArrayList<Object>() : new LinkedHashMap<String, Object>());
          cur = l.get(idx);
        }
      } else {
        Map<String, Object> m = (Map<String, Object>) cur;
        if (last) m.put(parts[i], v);
        else {
          if (m.get(parts[i]) == null) m.put(parts[i], nextIsIdx ? new ArrayList<Object>() : new LinkedHashMap<String, Object>());
          cur = m.get(parts[i]);
        }
      }
    }
  }

  public static Map<String, Object> validate(Map<String, Object> data, Map<String, ?> rules) { return validate(data, rules, null, null, null); }

  /** Returns only the keys that have rules (like Laravel's validated()). Throws ValidationException (422). */
  public static Map<String, Object> validate(Map<String, Object> data, Map<String, ?> rules, Conn db, String slug, Map<String, String> messages) {
    Map<String, String> msgs = messages == null ? new HashMap<>() : messages;
    Ctx ctx = new Ctx();
    ctx.data = new LinkedHashMap<>(data);
    ctx.db = db;
    ctx.slug = slug;
    Map<String, List<String>> errors = new LinkedHashMap<>();
    Map<String, Object> validated = new LinkedHashMap<>();

    for (Map.Entry<String, Object> entry : expand(rules, ctx.data).entrySet()) {
      String key = entry.getKey();
      Object spec = entry.getValue();
      List<String> list = new ArrayList<>();
      if (spec instanceof Iterable) for (Object o : (Iterable<?>) spec) list.add(String.valueOf(o));
      else list.addAll(Arrays.asList(String.valueOf(spec).split("\\|")));
      list.removeIf(String::isEmpty);

      List<String> names = new ArrayList<>();
      List<String[]> params = new ArrayList<>();
      for (String r : list) {
        int i = r.indexOf(':');
        names.add(i == -1 ? r : r.substring(0, i));
        params.add(i == -1 ? new String[0] : r.substring(i + 1).split(",", -1));
      }
      Object v = getPath(ctx.data, key);

      if (names.contains("sometimes") && v == MISSING) continue;
      boolean missing = isEmpty(v);
      final Map<String, Object> ctxData = ctx.data;
      java.util.function.IntPredicate dependencyIs = idx -> {
        String[] q = params.get(idx);
        if (q.length < 2) return false;
        String actual = Support.jsStr(getPath(ctxData, q[0]));
        for (int j = 1; j < q.length; j++) if (actual.equals(q[j])) return true;
        return false;
      };
      java.util.function.IntFunction<boolean[]> presence = idx -> {
        String[] q = params.get(idx);
        boolean[] out = new boolean[q.length];
        for (int j = 0; j < q.length; j++) out[j] = !isEmpty(getPath(ctxData, q[j]));
        return out;
      };
      boolean mustHave = names.contains("required");
      boolean prohibited = names.contains("prohibited");
      int acceptedIf = -1;
      for (int i = 0; i < names.size(); i++) {
        String n = names.get(i);
        switch (n) {
          case "required_if": mustHave |= dependencyIs.test(i); break;
          case "required_unless": mustHave |= !dependencyIs.test(i); break;
          case "required_with": for (boolean b2 : presence.apply(i)) mustHave |= b2; break;
          case "required_with_all": { boolean all = true; for (boolean b2 : presence.apply(i)) all &= b2; mustHave |= all; break; }
          case "required_without": for (boolean b2 : presence.apply(i)) mustHave |= !b2; break;
          case "required_without_all": { boolean none = true; for (boolean b2 : presence.apply(i)) none &= !b2; mustHave |= none; break; }
          case "accepted_if": if (dependencyIs.test(i)) { acceptedIf = i; mustHave = true; } break;
          case "prohibited_if": prohibited |= dependencyIs.test(i); break;
          case "prohibited_unless": prohibited |= !dependencyIs.test(i); break;
          default: break;
        }
      }
      if (names.contains("present") && v == MISSING) {
        errors.computeIfAbsent(key, k -> new ArrayList<>()).add(msgs.containsKey(key + ".present") ? msgs.get(key + ".present") : MSG.get("present").replace(":attribute", attr(key)));
        continue;
      }
      if (prohibited && !missing) {
        errors.computeIfAbsent(key, k -> new ArrayList<>()).add(msgs.containsKey(key + ".prohibited") ? msgs.get(key + ".prohibited") : MSG.get("prohibited").replace(":attribute", attr(key)));
        continue;
      }
      if (missing) {
        if (mustHave) errors.computeIfAbsent(key, k -> new ArrayList<>()).add(msgs.containsKey(key + ".required") ? msgs.get(key + ".required") : MSG.get("required").replace(":attribute", attr(key)));
        else if (names.contains("filled") && v != MISSING) errors.computeIfAbsent(key, k -> new ArrayList<>()).add(MSG.get("filled").replace(":attribute", attr(key)));
        continue;
      }
      boolean numeric = names.contains("numeric") || names.contains("integer");
      for (int i = 0; i < names.size(); i++) {
        String n = names.get(i);
        if (java.util.Set.of("required", "nullable", "sometimes", "bail", "filled", "present", "required_if", "required_unless",
            "required_with", "required_with_all", "required_without", "required_without_all", "prohibited", "prohibited_if",
            "prohibited_unless").contains(n)) continue;
        String[] checkParams = params.get(i);
        if (n.equals("accepted_if")) {
          if (acceptedIf < 0) continue;
          n = "accepted";
          checkParams = new String[0];
        }
        String m = check(n, checkParams, v, key, ctx, numeric);
        if (m != null) {
          errors.computeIfAbsent(key, k -> new ArrayList<>()).add(msgs.containsKey(key + "." + n) ? msgs.get(key + "." + n) : m);
          if (names.contains("bail")) break;
        }
      }
      if (!errors.containsKey(key)) setPath(validated, key, v == MISSING ? null : v);
    }
    if (!errors.isEmpty()) throw new Errors.ValidationException(errors);
    return validated;
  }
}
