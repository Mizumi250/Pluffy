package backend

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"time"
)

func (h *Handler) streamBroadcastMessages(w http.ResponseWriter, r *http.Request, registration Registration, table, path string) {
	channel, matched := matchRoute("/api/"+registration.Name+"/sse/{channelType}", path)
	if !matched || (channel != "public" && channel != "private" && channel != "presence") {
		writeJSON(w, http.StatusNotFound, map[string]string{"message": "Not Found"})
		return
	}
	if table == "" {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"message": "Broadcast table is not configured"})
		return
	}

	var user authUser
	if channel != "public" {
		if !registration.Auth {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"message": "Unauthenticated."})
			return
		}
		var authenticated bool
		var err error
		user, _, authenticated, err = h.resolveAuthUser(r, registration.Name)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"message": "Unable to resolve broadcast user"})
			return
		}
		if !authenticated {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"message": "Unauthenticated."})
			return
		}
	}

	db, err := openModuleDatabase(h.service.storageDir, registration.Name)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"message": "Unable to open broadcast database"})
		return
	}
	defer db.Close()
	columns, primary, err := inspectColumns(db, table)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"message": "Unable to inspect broadcast table"})
		return
	}
	if _, exists := columns["channel_type"]; !exists || primary == "" {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"message": "Broadcast table is missing required columns"})
		return
	}
	if channel == "private" {
		if _, exists := columns["user_id"]; !exists {
			writeJSON(w, http.StatusNotImplemented, map[string]string{"message": "Private broadcast streaming requires a user_id column."})
			return
		}
	}

	cursor := int64(0)
	rawCursor := r.Header.Get("Last-Event-ID")
	if rawCursor == "" {
		rawCursor = r.URL.Query().Get("after_id")
	}
	if parsed, parseErr := strconv.ParseInt(rawCursor, 10, 64); parseErr == nil && parsed > 0 {
		cursor = parsed
	}

	flusher, canFlush := w.(http.Flusher)
	if !canFlush {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"message": "Streaming is not supported"})
		return
	}
	w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("X-Accel-Buffering", "no")
	if _, err := fmt.Fprint(w, ": connected\n\n"); err != nil {
		return
	}
	flusher.Flush()

	userID := int64(0)
	if channel != "public" {
		userID = user.ID
	}
	_, eventName, _ := resolveBroadcastEvent(registration, channel, userID)
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	deadline := time.NewTimer(55 * time.Second)
	defer deadline.Stop()

	for {
		select {
		case <-r.Context().Done():
			return
		case <-deadline.C:
			return
		case <-ticker.C:
			records, err := queryBroadcastRows(db, table, primary, channel, cursor, userID)
			if err != nil {
				log.Printf("broadcast SSE query failed for module %s: %v", registration.Name, err)
				return
			}
			if len(records) == 0 {
				if _, err := fmt.Fprint(w, ": heartbeat\n\n"); err != nil {
					return
				}
				flusher.Flush()
				continue
			}
			for _, record := range records {
				id, ok := broadcastRowID(record[primary])
				if !ok {
					continue
				}
				payload, err := json.Marshal(map[string]any{"event": eventName, "data": record})
				if err != nil {
					log.Printf("broadcast SSE payload encoding failed for module %s: %v", registration.Name, err)
					return
				}
				if _, err := fmt.Fprintf(w, "id: %d\nevent: message\ndata: %s\n\n", id, payload); err != nil {
					return
				}
				if id > cursor {
					cursor = id
				}
			}
			flusher.Flush()
		}
	}
}

func queryBroadcastRows(db *sql.DB, table, primary, channel string, afterID, userID int64) ([]map[string]any, error) {
	channelFilter := quoteIdentifier("channel_type") + " = ?"
	if channel == "public" {
		channelFilter = "(" + quoteIdentifier("channel_type") + " = ? OR " + quoteIdentifier("channel_type") + " IS NULL)"
	}
	query := "SELECT * FROM " + quoteIdentifier(table) +
		" WHERE " + channelFilter + " AND " + quoteIdentifier(primary) + " > ?"
	args := []any{channel, afterID}
	if channel == "private" {
		query += " AND " + quoteIdentifier("user_id") + " = ?"
		args = append(args, userID)
	}
	query += " ORDER BY " + quoteIdentifier(primary) + " LIMIT 50"
	rows, err := db.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanRecords(rows)
}

func broadcastRowID(value any) (int64, bool) {
	switch id := value.(type) {
	case int64:
		return id, true
	case int:
		return int64(id), true
	case float64:
		return int64(id), true
	default:
		parsed, err := strconv.ParseInt(fmt.Sprint(value), 10, 64)
		return parsed, err == nil
	}
}
