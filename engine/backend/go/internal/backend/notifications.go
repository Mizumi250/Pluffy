package backend

import (
	"crypto/rand"
	"database/sql"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"
)

func (h *Handler) triggerNotification(w http.ResponseWriter, r *http.Request, db *sql.DB, registration Registration, user authUser) {
	input, ok := readObjectBody(w, r)
	if !ok {
		return
	}
	key, valid := input["notification"].(string)
	if !valid || strings.TrimSpace(key) == "" {
		writeJSON(w, http.StatusUnprocessableEntity, map[string]any{"message": "Validation failed", "errors": []string{"notification is required and must be a string"}})
		return
	}
	var definition *realtimeSection
	for _, section := range parseRealtimeSections(registration.Notifications) {
		if section.name == key {
			selected := section
			definition = &selected
			break
		}
	}
	if definition == nil {
		writeJSON(w, http.StatusUnprocessableEntity, map[string]any{"message": "Validation failed", "errors": []string{"notification must name a declared notification"}})
		return
	}

	channels := notificationChannels(definition.values["channels"])
	if len(channels) == 0 {
		writeJSON(w, http.StatusUnprocessableEntity, map[string]any{"message": "Validation failed", "errors": []string{"notification has no supported delivery channels"}})
		return
	}
	for _, channel := range channels {
		if channel != "database" && channel != "mail" && channel != "broadcast" {
			writeJSON(w, http.StatusNotImplemented, map[string]string{"message": fmt.Sprintf("Notification channel %q is not supported", channel)})
			return
		}
	}
	message := definition.values["message"]
	if inputMessage, ok := input["message"].(string); ok && strings.TrimSpace(inputMessage) != "" {
		message = inputMessage
	}
	if message == "" {
		message = key
	}
	subject := definition.values["subject"]
	if subject == "" {
		subject = key
	}
	data := map[string]any{
		"type":     goClassName(registration.Name) + "\\" + goClassName(key) + "Notification",
		"message":  message,
		"tatemono": registration.Name,
	}
	encodedData, err := json.Marshal(data)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"message": "Unable to encode notification data"})
		return
	}
	now := time.Now().UTC().Format(time.RFC3339Nano)

	for _, channel := range channels {
		switch channel {
		case "database":
			id, err := newNotificationID()
			if err != nil {
				writeJSON(w, http.StatusInternalServerError, map[string]string{"message": "Unable to create notification id"})
				return
			}
			if _, err := db.Exec(`INSERT INTO "notifications" ("id","type","notifiable_type","notifiable_id","data","read_at","created_at","updated_at") VALUES (?, ?, 'user', ?, ?, NULL, ?, ?)`,
				id, data["type"], user.ID, string(encodedData), now, now); err != nil {
				writeJSON(w, http.StatusInternalServerError, map[string]string{"message": "Unable to store database notification"})
				return
			}
		case "mail":
			body, err := notificationMailBody(definition, message)
			if err != nil {
				writeJSON(w, http.StatusInternalServerError, map[string]string{"message": "Unable to render notification email: " + err.Error()})
				return
			}
			if err := sendRenderedMail(user.Email, subject, body); err != nil {
				writeJSON(w, http.StatusBadGateway, map[string]string{"message": "Notification email delivery failed: " + err.Error()})
				return
			}
		case "broadcast":
			// Same naming as Laravel's NotificationBuilder: public -> {slug}.notifications,
			// private/presence -> {type}-{slug}.{userId}; channel_type defaults to private.
			channelType := definition.values["channel_type"]
			if channelType == "" {
				channelType = "private"
			}
			channelName := notificationBroadcastChannel(registration.Name, channelType, user.ID)
			eventData := map[string]any{"message": message, "data": map[string]any{}}
			h.realtime.BroadcastTo(channelName, registration.Name+".notification", eventData)
		}
	}
	writeJSON(w, http.StatusCreated, map[string]string{
		"message": "Notification triggered successfully",
		"type":    key,
	})
}

func notificationMailBody(definition *realtimeSection, message string) (string, error) {
	if definition == nil || definition.values["mail_body_format"] == "" {
		return `<p>` + htmlEscape(message) + `</p>`, nil
	}
	if definition.values["mail_body_format"] != "html" {
		return "", fmt.Errorf("unsupported mail body format %q", definition.values["mail_body_format"])
	}
	encoded := strings.TrimSpace(definition.values["toMail_body"])
	if encoded == "" {
		return "", fmt.Errorf("HTML mail body is missing")
	}
	body, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil {
		return "", fmt.Errorf("decode HTML mail body: %w", err)
	}
	return strings.ReplaceAll(string(body), "{{message}}", htmlEscape(message)), nil
}

func notificationChannels(raw string) []string {
	raw = strings.TrimSpace(strings.Trim(raw, "[]"))
	if raw == "" {
		return nil
	}
	values := strings.Split(raw, ",")
	channels := make([]string, 0, len(values))
	for _, value := range values {
		value = strings.TrimSpace(strings.Trim(value, `"'`))
		if value != "" {
			channels = append(channels, value)
		}
	}
	return channels
}

func newNotificationID() (string, error) {
	var id [16]byte
	if _, err := rand.Read(id[:]); err != nil {
		return "", err
	}
	id[6] = (id[6] & 0x0f) | 0x40
	id[8] = (id[8] & 0x3f) | 0x80
	encoded := hex.EncodeToString(id[:])
	return encoded[:8] + "-" + encoded[8:12] + "-" + encoded[12:16] + "-" + encoded[16:20] + "-" + encoded[20:], nil
}

func htmlEscape(value string) string {
	var escaped strings.Builder
	for _, character := range value {
		switch character {
		case '&':
			escaped.WriteString("&amp;")
		case '<':
			escaped.WriteString("&lt;")
		case '>':
			escaped.WriteString("&gt;")
		case '"':
			escaped.WriteString("&#34;")
		case '\'':
			escaped.WriteString("&#39;")
		default:
			escaped.WriteRune(character)
		}
	}
	return escaped.String()
}

// notificationBroadcastChannel follows Laravel's NotificationBuilder naming:
// public -> {slug}.notifications, private/presence -> {type}-{slug}.{userId}.
func notificationBroadcastChannel(slug, channelType string, userID int64) string {
	if channelType == "private" || channelType == "presence" {
		return channelType + "-" + slug + "." + strconv.FormatInt(userID, 10)
	}
	return slug + ".notifications"
}
