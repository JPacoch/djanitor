use std::fmt::Write as _;

pub fn push_escaped(out: &mut String, s: &str) {
    out.push('"');
    for ch in s.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            '\u{08}' => out.push_str("\\b"),
            '\u{0C}' => out.push_str("\\f"),
            c if (c as u32) < 0x20 => {
                let _ = write!(out, "\\u{:04x}", c as u32);
            }
            c => out.push(c),
        }
    }
    out.push('"');
}

pub fn push_kv_str(out: &mut String, key: &str, val: &str, comma: bool) {
    if comma {
        out.push(',');
    }
    push_escaped(out, key);
    out.push(':');
    push_escaped(out, val);
}

pub fn push_kv_u64(out: &mut String, key: &str, val: u64, comma: bool) {
    if comma {
        out.push(',');
    }
    push_escaped(out, key);
    out.push(':');
    let _ = write!(out, "{val}");
}

pub fn push_kv_bool(out: &mut String, key: &str, val: bool, comma: bool) {
    if comma {
        out.push(',');
    }
    push_escaped(out, key);
    out.push(':');
    out.push_str(if val { "true" } else { "false" });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn escapes_quotes_backslashes_and_control_chars() {
        let mut buf = String::new();
        push_escaped(&mut buf, "C:\\Users\\a\"b\nc\t\x01");
        assert_eq!(buf, "\"C:\\\\Users\\\\a\\\"b\\nc\\t\\u0001\"");
    }
}
