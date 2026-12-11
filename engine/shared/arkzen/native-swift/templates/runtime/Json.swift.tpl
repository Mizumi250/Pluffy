import Foundation

/// A decoded JSON value. Answers of the Api are of this type. Reading never crashes: a missing key or a wrong
/// type gives `.null` or `nil`, so `answer["data"][0]["title"].string` is safe on any answer.
/// Literals work too: `api.post(path, ["title": "Hello", "pinned": true])`.
enum JSONValue: Equatable, CustomStringConvertible {
    case null
    case bool(Bool)
    case number(Double)
    case string(String)
    case array([JSONValue])
    case object([String: JSONValue])

    // MARK: reading

    var isNull: Bool { if case .null = self { return true } else { return false } }
    var string: String? { if case .string(let v) = self { return v } else { return nil } }
    var bool: Bool? { if case .bool(let v) = self { return v } else { return nil } }
    var double: Double? { if case .number(let v) = self { return v } else { return nil } }
    var int: Int? { if case .number(let v) = self, v.isFinite, abs(v) < 9.0e18 { return Int(v) } else { return nil } }
    var array: [JSONValue]? { if case .array(let v) = self { return v } else { return nil } }
    var object: [String: JSONValue]? { if case .object(let v) = self { return v } else { return nil } }

    /// The elements of an array, or an empty list for anything else.
    var items: [JSONValue] { array ?? [] }

    subscript(key: String) -> JSONValue {
        if case .object(let v) = self { return v[key] ?? .null }
        return .null
    }

    subscript(index: Int) -> JSONValue {
        if case .array(let v) = self, index >= 0, index < v.count { return v[index] }
        return .null
    }

    /// Text for display: strings as they are, numbers without a trailing `.0`, the rest as JSON.
    var text: String {
        switch self {
        case .null: return ""
        case .string(let v): return v
        case .bool(let v): return v ? "true" : "false"
        case .number(let v): return v == v.rounded() && abs(v) < 1e15 ? String(Int(v)) : String(v)
        default: return description
        }
    }

    var description: String {
        guard let data = try? JSONSerialization.data(withJSONObject: anyValue, options: [.fragmentsAllowed, .sortedKeys]),
              let text = String(data: data, encoding: .utf8) else { return "null" }
        return text
    }

    // MARK: conversion

    var anyValue: Any {
        switch self {
        case .null: return NSNull()
        case .bool(let v): return v
        case .number(let v): return v
        case .string(let v): return v
        case .array(let v): return v.map { $0.anyValue }
        case .object(let v): return v.mapValues { $0.anyValue }
        }
    }

    init(any value: Any?) {
        guard let value = value, !(value is NSNull) else { self = .null; return }
        if let number = value as? NSNumber {
            if CFGetTypeID(number) == CFBooleanGetTypeID() { self = .bool(number.boolValue) } else { self = .number(number.doubleValue) }
        } else if let text = value as? String {
            self = .string(text)
        } else if let list = value as? [Any] {
            self = .array(list.map { JSONValue(any: $0) })
        } else if let map = value as? [String: Any] {
            self = .object(map.mapValues { JSONValue(any: $0) })
        } else {
            self = .string("\(value)")
        }
    }

    static func parse(_ text: String) throws -> JSONValue {
        let data = Data(text.utf8)
        let any = try JSONSerialization.jsonObject(with: data, options: [.fragmentsAllowed])
        return JSONValue(any: any)
    }

    func encoded() -> Data {
        (try? JSONSerialization.data(withJSONObject: anyValue, options: [.fragmentsAllowed])) ?? Data("null".utf8)
    }
}

extension JSONValue: ExpressibleByBooleanLiteral {
    init(booleanLiteral value: Bool) { self = .bool(value) }
}

extension JSONValue: ExpressibleByIntegerLiteral {
    init(integerLiteral value: Int) { self = .number(Double(value)) }
}

extension JSONValue: ExpressibleByFloatLiteral {
    init(floatLiteral value: Double) { self = .number(value) }
}

extension JSONValue: ExpressibleByStringLiteral {
    init(stringLiteral value: String) { self = .string(value) }
}

extension JSONValue: ExpressibleByArrayLiteral {
    init(arrayLiteral elements: JSONValue...) { self = .array(elements) }
}

extension JSONValue: ExpressibleByDictionaryLiteral {
    init(dictionaryLiteral elements: (String, JSONValue)...) {
        var map: [String: JSONValue] = [:]
        for (key, value) in elements { map[key] = value }
        self = .object(map)
    }
}
