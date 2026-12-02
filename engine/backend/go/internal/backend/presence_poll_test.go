package backend

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestPresencePollLeaseExpiryAndModuleScope(t *testing.T) {
	registry := presencePollRegistry{leases: make(map[presencePollKey]presencePollLeaseEntry)}
	base := time.Unix(1_000, 0)
	first := registry.renewAt("one", "7", "device-a", "Ada", base)
	if first["count"] != 1 || first["ids"].([]string)[0] != "7" {
		t.Fatalf("initial snapshot = %#v", first)
	}
	sameUser := registry.renewAt("one", "7", "device-b", "Ada", base.Add(20*time.Second))
	if sameUser["count"] != 1 {
		t.Fatalf("multiple client leases should represent one member: %#v", sameUser)
	}
	secondUser := registry.renewAt("one", "8", "device-c", "Lin", base.Add(29*time.Second))
	if secondUser["count"] != 2 {
		t.Fatalf("live members = %#v", secondUser)
	}
	expired := registry.renewAt("one", "9", "device-d", "Sam", base.Add(50*time.Second))
	if expired["count"] != 2 {
		t.Fatalf("expired leases were retained or live leases expired: %#v", expired)
	}
	otherModule := registry.renewAt("two", "9", "device-d", "Sam", base.Add(50*time.Second))
	if otherModule["count"] != 1 {
		t.Fatalf("module scope leaked members: %#v", otherModule)
	}
}

func TestBroadcastPollPrivateOwnerAndSchemaContract(t *testing.T) {
	storage := testStorageDir(t)
	handler, err := NewHandler(Config{Port: 8000, Secret: "test-secret", StorageDir: storage})
	if err != nil {
		t.Fatal(err)
	}
	build := func(slug string, ownerColumn bool) {
		column := ""
		if ownerColumn {
			column = `,"user_id":{"type":"integer"}`
		}
		payload := fmt.Sprintf(`{"name":%q,"backendVariant":"go","auth":true,
			"authSeed":{"users":[{"name":"Ada","email":"ada@%s.test","password":"password"},{"name":"Lin","email":"lin@%s.test","password":"password"}]},
			"databases":[{"table":"messages","columns":{"content":{"type":"string","nullable":false},"channel_type":{"type":"string"}%s}}],
			"apis":[{"model":"Message","controller":"MessageController","prefix":"/api/%s/messages","endpoints":{"store":{"method":"POST","route":"/","type":"broadcast"}}}],
			"realtimes":["private-message:\n  channel: %s.{id}\n  type: private","presence-message:\n  channel: %s-presence\n  type: presence"]}`,
			slug, slug, slug, column, slug, slug, slug)
		if response := perform(handler, http.MethodPost, "/arkzen/build", payload, "test-secret"); response.Code != http.StatusOK {
			t.Fatalf("build %s status %d: %s", slug, response.Code, response.Body.String())
		}
	}
	login := func(slug, email string) string {
		response := perform(handler, http.MethodPost, "/api/"+slug+"/auth/login",
			fmt.Sprintf(`{"email":%q,"password":"password"}`, email), "")
		var result struct {
			Token string `json:"token"`
		}
		if response.Code != http.StatusOK || json.Unmarshal(response.Body.Bytes(), &result) != nil || result.Token == "" {
			t.Fatalf("login %s status %d: %s", email, response.Code, response.Body.String())
		}
		return result.Token
	}
	request := func(method, path, body, token string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, req)
		return response
	}

	build("poll-owner", true)
	ada := login("poll-owner", "ada@poll-owner.test")
	lin := login("poll-owner", "lin@poll-owner.test")
	for _, message := range []struct{ content, token string }{{"Ada's private", ada}, {"Lin's private", lin}} {
		response := request(http.MethodPost, "/api/poll-owner/messages/", `{"channel_type":"private","content":`+fmt.Sprintf("%q", message.content)+`}`, message.token)
		if response.Code != http.StatusCreated {
			t.Fatalf("private store status %d: %s", response.Code, response.Body.String())
		}
	}
	privatePoll := request(http.MethodGet, "/api/poll-owner/sse-poll/private?after_id=0", "", ada)
	var privateBody struct {
		Messages []struct {
			Data map[string]any `json:"data"`
		} `json:"messages"`
	}
	if privatePoll.Code != http.StatusOK || json.Unmarshal(privatePoll.Body.Bytes(), &privateBody) != nil ||
		len(privateBody.Messages) != 1 || privateBody.Messages[0].Data["content"] != "Ada's private" {
		t.Fatalf("private poll exposed other owners' data: %d %s", privatePoll.Code, privatePoll.Body.String())
	}
	if owner := privateBody.Messages[0].Data["user_id"]; owner != float64(1) {
		t.Fatalf("private message owner_id = %#v, want authenticated sender id 1", owner)
	}

	presencePoll := request(http.MethodGet, "/api/poll-owner/sse-poll/presence?presence_id=ada-device", "", ada)
	var presenceBody map[string]any
	if presencePoll.Code != http.StatusOK || json.Unmarshal(presencePoll.Body.Bytes(), &presenceBody) != nil {
		t.Fatalf("presence poll status %d: %s", presencePoll.Code, presencePoll.Body.String())
	}
	presence := presenceBody["presence"].(map[string]any)
	if presence["count"] != float64(1) || presence["ids"].([]any)[0] != "1" ||
		presence["hash"].(map[string]any)["1"].(map[string]any)["name"] != "Ada" {
		t.Fatalf("presence snapshot = %#v", presence)
	}
	if missing := request(http.MethodGet, "/api/poll-owner/sse-poll/presence", "", ada); missing.Code != http.StatusBadRequest {
		t.Fatalf("missing presence_id status = %d, want 400", missing.Code)
	}

	build("poll-no-owner", false)
	if unauthenticated := request(http.MethodGet, "/api/poll-no-owner/sse-poll/private", "", ""); unauthenticated.Code != http.StatusUnauthorized {
		t.Fatalf("private poll without auth status = %d, want 401", unauthenticated.Code)
	}
	token := login("poll-no-owner", "ada@poll-no-owner.test")
	if unsupported := request(http.MethodGet, "/api/poll-no-owner/sse-poll/private", "", token); unsupported.Code != http.StatusNotImplemented {
		t.Fatalf("private poll without user_id status = %d, want 501: %s", unsupported.Code, unsupported.Body.String())
	}
}
