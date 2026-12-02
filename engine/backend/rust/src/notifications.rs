use crate::{
    auth::User,
    db::Connection,
    mail,
    realtime::RealtimeHub,
};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use std::collections::HashMap;

pub(crate) struct NotificationDelivery {
    pub message: String,
    pub subject: String,
    pub mail_class: String,
    pub notification_type: String,
}

pub(crate) fn send_declared_notification(
    module: &Value,
    slug: &str,
    connection: &Connection,
    name: &str,
    requested_message: &str,
    user: &User,
    realtime_hub: Option<&RealtimeHub>,
) -> Result<NotificationDelivery, String> {
    let definition = notification_definition(module, name)
        .ok_or_else(|| "notification must name a declared notification".to_owned())?;
    let channels = definition
        .get("channels")
        .map(|channels| parse_channels(channels))
        .unwrap_or_default();
    if channels.is_empty() {
        return Err("notification has no supported delivery channels".to_owned());
    }
    if let Some(channel) = channels
        .iter()
        .find(|channel| !matches!(channel.as_str(), "database" | "mail" | "broadcast"))
    {
        return Err(format!("Notification channel {channel:?} is not supported"));
    }

    let message = if requested_message.trim().is_empty() {
        definition
            .get("message")
            .filter(|message| !message.is_empty())
            .cloned()
            .unwrap_or_else(|| name.to_owned())
    } else {
        requested_message.to_owned()
    };
    let subject = definition
        .get("subject")
        .filter(|subject| !subject.is_empty())
        .cloned()
        .unwrap_or_else(|| name.to_owned());
    let module_name = module["name"].as_str().unwrap_or(slug);
    let class = class_name_for(name, "Notification");
    let notification_type = format!("{}\\{class}", pascal_case(module_name));
    let data = json!({
        "type": notification_type,
        "message": message,
        "tatemono": module_name
    });
    let now = connection
        .now_iso()
        .map_err(|error| format!("Unable to create notification timestamp: {error}"))?;

    for channel in channels {
        match channel.as_str() {
            "database" => {
                let id = crate::emulations::new_uuid()
                    .map_err(|error| format!("Unable to create notification id: {error}"))?;
                connection
                    .execute(
                        r#"INSERT INTO "notifications"
                            ("id", "type", "notifiable_type", "notifiable_id", "data", "read_at", "created_at", "updated_at")
                            VALUES (?1, ?2, 'user', ?3, ?4, NULL, ?5, ?5)"#,
                        crate::db::params![
                            id,
                            data["type"].as_str().unwrap_or_default(),
                            user.id,
                            data.to_string(),
                            now
                        ],
                    )
                    .map_err(|error| format!("Unable to store database notification: {error}"))?;
            }
            "mail" => {
                let html = notification_mail_body(&definition, &message)
                    .map_err(|error| format!("Unable to render notification email: {error}"))?;
                let mailer = std::env::var("MAIL_MAILER").unwrap_or_else(|_| "log".to_owned());
                mail::deliver(&mailer, &user.email, &subject, &html)
                    .map_err(|error| format!("Notification email delivery failed: {error}"))?;
            }
            "broadcast" => {
                let hub = realtime_hub.ok_or_else(|| {
                    "Realtime service is unavailable for notification broadcast".to_owned()
                })?;
                let channel_type = definition
                    .get("channel_type")
                    .map(String::as_str)
                    .unwrap_or("private");
                let channel = crate::emulations::notification_broadcast_channel(
                    module_name,
                    channel_type,
                    user.id,
                )
                .ok_or_else(|| "notification channel_type is unsupported".to_owned())?;
                hub.broadcast_to(
                    &channel,
                    &format!("{module_name}.notification"),
                    &json!({"message": message, "data": {}}),
                );
            }
            _ => unreachable!("notification channels validated above"),
        }
    }

    Ok(NotificationDelivery {
        message,
        subject,
        mail_class: class,
        notification_type,
    })
}

fn notification_mail_body(
    definition: &HashMap<String, String>,
    message: &str,
) -> Result<String, String> {
    match definition.get("mail_body_format").map(String::as_str) {
        None | Some("") => Ok(format!("<p>{}</p>", escape_html(message))),
        Some("html") => {
            let encoded = definition
                .get("toMail_body")
                .filter(|body| !body.trim().is_empty())
                .ok_or_else(|| "HTML mail body is missing".to_owned())?;
            let decoded = STANDARD
                .decode(encoded.trim())
                .map_err(|error| format!("Could not decode HTML mail body: {error}"))?;
            let template = String::from_utf8(decoded)
                .map_err(|error| format!("HTML mail body is not UTF-8: {error}"))?;
            Ok(template.replace("{{message}}", &escape_html(message)))
        }
        Some(format) => Err(format!("Unsupported notification mail body format {format:?}")),
    }
}

pub(crate) fn notification_definition(
    module: &Value,
    requested_name: &str,
) -> Option<HashMap<String, String>> {
    module["notifications"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .find_map(|raw| {
            let mut name = None;
            let mut values = HashMap::new();
            for line in raw.lines() {
                let trimmed = line.trim();
                let Some((key, value)) = trimmed.split_once(':') else {
                    continue;
                };
                if line.chars().next().is_some_and(char::is_whitespace) {
                    values.insert(
                        key.trim().to_owned(),
                        value
                            .trim()
                            .trim_matches(|character| character == '\'' || character == '"')
                            .to_owned(),
                    );
                } else {
                    name = Some(key.trim().to_owned());
                }
            }
            (name.as_deref() == Some(requested_name)).then_some(values)
        })
}

fn parse_channels(raw: &str) -> Vec<String> {
    raw.trim_matches(|character| matches!(character, '[' | ']'))
        .split(',')
        .map(|channel| channel.trim().trim_matches(['\'', '"']).to_owned())
        .filter(|channel| !channel.is_empty())
        .collect()
}

fn escape_html(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&#34;")
        .replace('\'', "&#39;")
}

fn pascal_case(value: &str) -> String {
    value
        .split(|character: char| !character.is_ascii_alphanumeric())
        .filter(|part| !part.is_empty())
        .map(|part| {
            let mut characters = part.chars();
            characters
                .next()
                .map(|first| first.to_uppercase().collect::<String>() + characters.as_str())
                .unwrap_or_default()
        })
        .collect()
}

fn class_name_for(name: &str, suffix: &str) -> String {
    let base = pascal_case(name);
    if base.len() > suffix.len() && base.ends_with(suffix) {
        base
    } else {
        format!("{base}{suffix}")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn custom_html_body_interpolates_escaped_message() {
        let body = "<p>Hello!</p><p>{{message}}</p>";
        let definition = HashMap::from([
            ("mail_body_format".to_owned(), "html".to_owned()),
            (
                "toMail_body".to_owned(),
                STANDARD.encode(body.as_bytes()),
            ),
        ]);
        assert_eq!(
            notification_mail_body(&definition, "<daily & \"summary\">").unwrap(),
            "<p>Hello!</p><p>&lt;daily &amp; &#34;summary&#34;&gt;</p>"
        );
    }

    #[test]
    fn malformed_custom_html_body_is_an_error() {
        let definition = HashMap::from([
            ("mail_body_format".to_owned(), "html".to_owned()),
            ("toMail_body".to_owned(), "not-base64!".to_owned()),
        ]);
        assert!(notification_mail_body(&definition, "message")
            .unwrap_err()
            .contains("Could not decode HTML mail body"));
    }
}
