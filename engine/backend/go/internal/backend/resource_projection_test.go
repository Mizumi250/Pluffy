package backend

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestBuildPayloadLoadsResourceFlag(t *testing.T) {
	var payload BuildPayload
	if err := json.Unmarshal([]byte(`{"name":"sample","apis":[{"resource":true}]}`), &payload); err != nil {
		t.Fatal(err)
	}
	if len(payload.APIs) != 1 || !payload.APIs[0].Resource {
		t.Fatalf("resource flag was not loaded from the payload: %#v", payload.APIs)
	}
}

func TestProjectResourceRecordsOmitsDeletedAt(t *testing.T) {
	record := map[string]any{
		"id":         7,
		"name":       "Ada",
		"created_at": "2026-01-01T00:00:00Z",
		"deleted_at": nil,
	}

	projected := projectResourceRecords([]map[string]any{record})
	if len(projected) != 1 {
		t.Fatalf("got %d rows, want 1", len(projected))
	}
	if _, exists := projected[0]["deleted_at"]; exists {
		t.Fatal("resource projection retained deleted_at")
	}
	if projected[0]["id"] != 7 || projected[0]["name"] != "Ada" {
		t.Fatalf("resource projection changed declared fields: %#v", projected[0])
	}
}

func TestGenerateGoModuleCarriesResourceFlag(t *testing.T) {
	module, err := generateGoModule(Registration{
		Name: "resource-test",
		APIs: []APIBlock{{
			Model:      "Note",
			Controller: "NoteController",
			Table:      "notes",
			Resource:   true,
			Endpoints:  map[string]EndpointConfig{"index": {Method: "GET", Route: "/"}},
		}},
	})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(module.Files["module.go"]), "Resource: true") {
		t.Fatalf("generated module did not retain resource projection:\n%s", module.Files["module.go"])
	}
}
