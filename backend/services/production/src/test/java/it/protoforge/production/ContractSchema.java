package it.protoforge.production;

import java.net.URI;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.regex.Pattern;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Minimal JSON Schema 2020-12 validator for the keywords used by the contracts of TSK-10, so responses are checked
 * against the contract without a new dependency. Its strictness is tested on the dataset counterexamples.
 */
final class ContractSchema {
    static final Path ROOT = Path.of("../../..");
    private final JsonNode document;

    ContractSchema(JsonNode document) { this.document = document; }

    static ContractSchema load(JsonMapper mapper, String path) throws Exception {
        return new ContractSchema(mapper.readTree(ROOT.resolve(path).toFile()));
    }

    JsonNode component(String name) { return document.at("/components/schemas/" + name); }

    /** Response schema of an operation, e.g. ("/api/production/resources", "get", 200, "application/json"). */
    JsonNode response(String path, String method, int status, String media) {
        var node = document.get("paths").get(path).get(method).get("responses").get(String.valueOf(status));
        if (node == null) throw new AssertionError("Esito " + status + " non previsto dal contratto per " + method + " " + path);
        return node.at("/content/" + media.replace("/", "~1") + "/schema");
    }

    List<String> errors(JsonNode value, JsonNode schema) {
        var errors = new ArrayList<String>();
        check(value, schema, "$", errors);
        return errors;
    }

    void validate(JsonNode value, JsonNode schema) {
        var errors = errors(value, schema);
        if (!errors.isEmpty()) throw new AssertionError("Non conforme al contratto: " + errors + " in " + value);
    }

    private void check(JsonNode v, JsonNode s, String at, List<String> e) {
        if (s.has("$ref")) check(v, document.at(s.get("$ref").asString().substring(1)), at, e);
        if (s.has("type")) {
            var types = s.get("type");
            boolean matches = types.isArray() ? types.valueStream().anyMatch(t -> type(v, t.asString())) : type(v, types.asString());
            if (!matches) { e.add(at + " type " + types); return; }
        }
        if (s.has("const") && !equal(v, s.get("const"))) e.add(at + " const");
        if (s.has("enum")) {
            boolean found = false;
            for (var x : s.get("enum")) found |= equal(v, x);
            if (!found) e.add(at + " enum");
        }
        if (v.isString()) {
            String text = v.asString();
            int length = text.codePointCount(0, text.length());
            if (s.has("minLength") && length < s.get("minLength").asInt()) e.add(at + " minLength");
            if (s.has("maxLength") && length > s.get("maxLength").asInt()) e.add(at + " maxLength");
            if (s.has("pattern") && !Pattern.compile(s.get("pattern").asString()).matcher(text).find()) e.add(at + " pattern");
            if (s.has("format") && !format(text, s.get("format").asString())) e.add(at + " format");
        }
        if (v.isNumber()) {
            var n = v.decimalValue();
            if (s.has("minimum") && n.compareTo(s.get("minimum").decimalValue()) < 0) e.add(at + " minimum");
            if (s.has("maximum") && n.compareTo(s.get("maximum").decimalValue()) > 0) e.add(at + " maximum");
        }
        if (v.isObject()) {
            var properties = s.get("properties");
            if (s.has("required")) for (var r : s.get("required")) if (!v.has(r.asString())) e.add(at + " required " + r.asString());
            for (String name : v.propertyNames()) {
                if (properties != null && properties.has(name)) check(v.get(name), properties.get(name), at + "." + name, e);
                else if (s.has("additionalProperties") && !s.get("additionalProperties").asBoolean(true)) e.add(at + " additional " + name);
            }
        }
        if (v.isArray()) {
            if (s.has("minItems") && v.size() < s.get("minItems").asInt()) e.add(at + " minItems");
            if (s.has("maxItems") && v.size() > s.get("maxItems").asInt()) e.add(at + " maxItems");
            if (s.has("uniqueItems") && s.get("uniqueItems").asBoolean() && new HashSet<>(v.valueStream().toList()).size() != v.size()) e.add(at + " uniqueItems");
            if (s.has("items")) for (int i = 0; i < v.size(); i++) check(v.get(i), s.get("items"), at + "[" + i + "]", e);
        }
        if (s.has("allOf")) for (var x : s.get("allOf")) check(v, x, at, e);
        if (s.has("anyOf") && s.get("anyOf").valueStream().noneMatch(x -> errors(v, x).isEmpty())) e.add(at + " anyOf");
        if (s.has("oneOf")) {
            int matches = 0;
            for (var x : s.get("oneOf")) if (errors(v, x).isEmpty()) matches++;
            if (matches != 1) e.add(at + " oneOf " + matches);
        }
        if (s.has("not") && errors(v, s.get("not")).isEmpty()) e.add(at + " not");
        if (s.has("if")) {
            if (errors(v, s.get("if")).isEmpty()) { if (s.has("then")) check(v, s.get("then"), at, e); }
            else if (s.has("else")) check(v, s.get("else"), at, e);
        }
    }

    private static boolean type(JsonNode v, String type) {
        return switch (type) {
            case "object" -> v.isObject();
            case "array" -> v.isArray();
            case "string" -> v.isString();
            case "boolean" -> v.isBoolean();
            case "null" -> v.isNull();
            case "number" -> v.isNumber();
            case "integer" -> v.isNumber() && v.decimalValue().stripTrailingZeros().scale() <= 0;
            default -> throw new IllegalArgumentException(type);
        };
    }

    private static boolean equal(JsonNode a, JsonNode b) {
        if (a.isNumber() && b.isNumber()) return a.decimalValue().compareTo(b.decimalValue()) == 0;
        return a.equals(b);
    }

    private static boolean format(String text, String format) {
        try {
            return switch (format) {
                case "uuid" -> text.matches("[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}");
                case "date-time" -> { OffsetDateTime.parse(text); yield true; }
                case "uri" -> URI.create(text).isAbsolute();
                case "uri-reference" -> { URI.create(text); yield true; }
                default -> true;
            };
        } catch (RuntimeException ex) {
            return false;
        }
    }

}
